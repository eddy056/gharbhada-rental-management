import express from 'express';
import Payment from '../models/Payment.js';
import RentLedger from '../models/RentLedger.js';
import Tenant from '../models/Tenant.js';
import { protect } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { writeAutomationLog } from '../services/logService.js';
import { nextPaymentCode } from '../services/sequence.js';
import { refreshLedgerPaymentState, statusFor, daysOverdue } from '../services/rentEngine.js';
import { buildPaymentReceipt } from '../services/receiptService.js';
import { bsToUtcDate, currentPeriod, isValidBsString, todayBs, todayUtc } from '../utils/bsHelpers.js';

const router = express.Router();
router.use(protect);

const METHODS = ['cash', 'bank', 'digital', 'other'];

function outstandingOf(ledger) {
  return Math.max(0, Number(ledger.totalDue) - Number(ledger.amountPaid));
}

async function unpaidLedgers(tenantId) {
  const rows = await RentLedger.find({ tenant: tenantId, status: { $ne: 'paid' } }).sort({ period: 1 });
  return rows.filter((l) => outstandingOf(l) > 0.5);
}

/** Greedy oldest-first allocation across outstanding months. */
function allocate(ledgers, amount) {
  let remaining = Math.round(Number(amount) * 100) / 100;
  const allocations = [];
  for (const ledger of ledgers) {
    if (remaining <= 0) break;
    const outstanding = outstandingOf(ledger);
    if (outstanding <= 0) continue;
    const take = Math.min(remaining, outstanding);
    allocations.push({ ledger: ledger._id, period: ledger.period, amount: take });
    remaining = Math.round((remaining - take) * 100) / 100;
  }
  return { allocations, unallocated: remaining };
}

function validatePayment(body) {
  const errors = [];
  if (!body.tenantId) errors.push('Tenant is required');
  if (!body.amount || Number(body.amount) <= 0) errors.push('Payment amount must be greater than zero');
  if (body.method && !METHODS.includes(body.method)) errors.push('Invalid payment method');
  if (body.paidOnBs && !isValidBsString(body.paidOnBs)) errors.push('Invalid BS payment date');
  if (body.mode === 'specific' && !body.ledgerId) errors.push('Select the rent month being paid');
  return errors;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.includeVoided !== 'true') filter.voided = false;
    if (req.query.period) filter['allocations.period'] = req.query.period;
    if (req.query.tenant) filter.tenant = req.query.tenant;
    if (req.query.method && req.query.method !== 'all') filter.method = req.query.method;
    if (req.query.search) {
      const rx = new RegExp(String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ paymentCode: rx }, { tenantName: rx }, { reference: rx }];
    }
    const limit = Math.min(Number(req.query.limit) || 200, 500);
    const payments = await Payment.find(filter).sort({ paidOnAd: -1, createdAt: -1 }).limit(limit).lean();
    const summary = payments.reduce(
      (acc, p) => {
        if (p.voided) return acc;
        acc.total += p.amount;
        acc.byMethod[p.method] = (acc.byMethod[p.method] || 0) + p.amount;
        return acc;
      },
      { total: 0, byMethod: {} }
    );
    summary.count = payments.filter((p) => !p.voided).length;
    res.json({ payments, summary });
  })
);

router.get(
  '/preview',
  asyncHandler(async (req, res) => {
    const { tenantId, amount, mode = 'auto', ledgerId } = req.query;
    if (!tenantId) {
      res.status(400);
      throw new Error('Tenant is required');
    }
    const tenant = await Tenant.findById(tenantId);
    if (!tenant) {
      res.status(404);
      throw new Error('Tenant not found');
    }
    const value = Number(amount) || 0;
    let ledgers = await unpaidLedgers(tenantId);

    if (mode === 'specific') {
      const ledger = await RentLedger.findById(ledgerId);
      if (!ledger) {
        res.status(404);
        throw new Error('Rent bill not found');
      }
      ledgers = [ledger];
    }
    const { allocations, unallocated } = allocate(ledgers, value);
    res.json({
      mode,
      tenant: { id: tenant._id, name: tenant.name, tenantCode: tenant.tenantCode },
      amount: value,
      allocations: allocations.map((a) => {
        const ledger = ledgers.find((l) => String(l._id) === String(a.ledger));
        return {
          ...a,
          label: ledger?.periodLabelEn || a.period,
          totalDue: ledger?.totalDue,
          alreadyPaid: ledger?.amountPaid,
        };
      }),
      unallocated,
      monthsCovered: allocations.length,
      totalOutstanding: ledgers.reduce((s, l) => s + outstandingOf(l), 0),
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const errors = validatePayment(req.body);
    if (errors.length) {
      res.status(400);
      throw new Error(errors.join(' · '));
    }
    if (req.body.idempotencyKey) {
      const duplicate = await Payment.findOne({ idempotencyKey: req.body.idempotencyKey });
      if (duplicate) {
        res.status(200).json({ payment: duplicate, duplicate: true });
        return;
      }
    }

    const tenant = await Tenant.findById(req.body.tenantId).populate('property', 'name').populate('room', 'roomNumber');
    if (!tenant) {
      res.status(404);
      throw new Error('Tenant not found');
    }
    const amount = Math.round(Number(req.body.amount) * 100) / 100;
    const mode = req.body.mode === 'specific' ? 'specific' : 'auto';

    let ledgers = await unpaidLedgers(tenant._id);
    if (!ledgers.length) {
      res.status(400);
      throw new Error('This tenant has no outstanding bills');
    }

    if (mode === 'specific') {
      const ledger = await RentLedger.findById(req.body.ledgerId);
      if (!ledger) {
        res.status(404);
        throw new Error('Rent bill not found');
      }
      if (String(ledger.tenant) !== String(tenant._id)) {
        res.status(400);
        throw new Error('That bill does not belong to this tenant');
      }
      if (outstandingOf(ledger) < amount - 0.5) {
        res.status(400);
        throw new Error(
          `Amount exceeds the outstanding balance of ${outstandingOf(ledger)} for ${ledger.periodLabelEn}`
        );
      }
      ledgers = [ledger];
    }

    const { allocations, unallocated } = allocate(ledgers, amount);
    if (!allocations.length) {
      res.status(400);
      throw new Error('Nothing could be allocated — check the amount and outstanding bills');
    }
    if (unallocated > 0.5) {
      res.status(400);
      throw new Error(
        `Amount exceeds the tenant's total outstanding balance by ${unallocated}. Reduce the amount or use a specific month.`
      );
    }

    const paymentCode = await nextPaymentCode();
    const payBs = req.body.paidOnBs && isValidBsString(req.body.paidOnBs) ? req.body.paidOnBs : todayBs();

    const payment = await Payment.create({
      paymentCode,
      tenant: tenant._id,
      tenantCode: tenant.tenantCode,
      tenantName: tenant.name,
      propertyName: tenant.property?.name || '',
      roomNumber: tenant.room?.roomNumber || '',
      amount: allocations.reduce((s, a) => s + a.amount, 0),
      allocations,
      method: req.body.method || 'cash',
      reference: req.body.reference || '',
      receiptUrl: req.body.receiptUrl || '',
      notes: req.body.notes || '',
      paidOnBs: payBs,
      paidOnAd: bsToUtcDate(payBs),
      recordedBy: req.user?.name || '',
      idempotencyKey: req.body.idempotencyKey || null,
    });

    for (const allocation of allocations) {
      await refreshLedgerPaymentState(allocation.ledger);
    }

    const { postPaymentEntries } = await import('../services/postingService.js');
    await postPaymentEntries(payment, req.user?.name || '');

    await writeAutomationLog({
      operation: 'Payment Entry',
      status: 'success',
      recordsProcessed: allocations.length,
      recordsGenerated: 1,
      amount: payment.amount,
      notes: `${payment.paymentCode}: ${tenant.tenantCode} ${tenant.name} paid ${payment.amount} (${payment.method}) via ${mode === 'auto' ? 'oldest-first allocation' : 'specific month'}`,
      user: req.user,
    });

    res.status(201).json({ payment, allocations });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const payment = await Payment.findById(req.params.id).lean();
    if (!payment) {
      res.status(404);
      throw new Error('Payment not found');
    }
    res.json(payment);
  })
);

/** Formal void — never a silent delete. Recalculates every affected ledger. */
router.post(
  '/:id/void',
  asyncHandler(async (req, res) => {
    const payment = await Payment.findById(req.params.id);
    if (!payment) {
      res.status(404);
      throw new Error('Payment not found');
    }
    if (payment.voided) {
      res.status(400);
      throw new Error('This payment is already voided');
    }
    if (!req.body.reason || String(req.body.reason).trim().length < 3) {
      res.status(400);
      throw new Error('A correction reason is required');
    }
    payment.voided = true;
    payment.voidedAt = new Date();
    payment.voidedBy = req.user?.name || '';
    payment.voidReason = String(req.body.reason).trim();
    await payment.save();

    for (const allocation of payment.allocations) {
      await refreshLedgerPaymentState(allocation.ledger);
    }

    const { voidPaymentEntries } = await import('../services/postingService.js');
    await voidPaymentEntries(payment.paymentCode, req.user?.name || '', payment.voidReason);

    await writeAutomationLog({
      operation: 'Payment Correction',
      status: 'success',
      recordsProcessed: payment.allocations.length,
      amount: payment.amount,
      notes: `${payment.paymentCode} voided by ${req.user?.name || 'user'}: ${payment.voidReason}`,
      user: req.user,
    });

    res.json({ message: 'Payment voided and balances recalculated', payment });
  })
);

router.get(
  '/summary/:period',
  asyncHandler(async (req, res) => {
    const period = req.params.period || currentPeriod();
    const payments = await Payment.find({ voided: false, 'allocations.period': period }).lean();
    const total = payments.reduce((sum, p) => {
      const matched = p.allocations.filter((a) => a.period === period);
      return sum + matched.reduce((s, a) => s + a.amount, 0);
    }, 0);
    res.json({ period, total, count: payments.length });
  })
);

/** GET /api/payments/:id/receipt — CA-style PDF rent receipt. */
router.get(
  '/:id/receipt',
  asyncHandler(async (req, res) => {
    const Payment = (await import('../models/Payment.js')).default;
    const exists = await Payment.findById(req.params.id).lean();
    if (!exists) {
      res.status(404);
      throw new Error('Payment not found');
    }
    const buffer = await buildPaymentReceipt(req.params.id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="receipt-${req.params.id}.pdf"`);
    res.send(buffer);
  })
);

export default router;
