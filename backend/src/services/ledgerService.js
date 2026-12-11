import RentLedger from '../models/RentLedger.js';
import Payment from '../models/Payment.js';
import Tenant from '../models/Tenant.js';
import { npr } from '../utils/format.js';

const toNum = (v) => Number(v || 0);

/** Verified (non-voided) payments for a tenant, optionally within a BS period range. */
async function paymentsFor(tenantId, fromPeriod, toPeriod) {
  const filter = { tenant: tenantId, voided: false };
  const all = await Payment.find(filter).sort({ paidOnAd: 1 }).lean();
  if (!fromPeriod && !toPeriod) return all;
  return all.filter((p) => {
    // A payment touches periods in its allocations; fall back to paidOnBs period.
    const periods = (p.allocations || []).map((a) => a.period).filter(Boolean);
    const key = periods.length ? periods[0] : String(p.paidOnBs || '').slice(0, 7);
    if (fromPeriod && key < fromPeriod) return false;
    if (toPeriod && key > toPeriod) return false;
    return true;
  });
}

/** Charges (rent ledgers) for a tenant, optionally within a BS period range. */
async function chargesFor(tenantId, fromPeriod, toPeriod) {
  const filter = { tenant: tenantId };
  if (fromPeriod || toPeriod) {
    filter.period = {};
    if (fromPeriod) filter.period.$gte = fromPeriod;
    if (toPeriod) filter.period.$lte = toPeriod;
  }
  return RentLedger.find(filter).sort({ period: 1 }).lean();
}

/**
 * Compute a tenant's ledger statement with B/F, billed, verified paid, pending, C/F.
 * pendingPaid is reserved for a future pending-verification payment status (currently 0).
 */
export async function getTenantStatement(tenantId, { fromPeriod, toPeriod } = {}) {
  const tenant = await Tenant.findById(tenantId).lean();
  if (!tenant) throw new Error('Tenant not found');

  const [allCharges, rangeCharges, rangePayments, allPayments] = await Promise.all([
    RentLedger.find({ tenant: tenantId }).sort({ period: 1 }).lean(),
    chargesFor(tenantId, fromPeriod, toPeriod),
    paymentsFor(tenantId, fromPeriod, toPeriod),
    Payment.find({ tenant: tenantId, voided: false }).lean(),
  ]);

  // Opening balance = net of everything before the range.
  let opening = 0;
  if (fromPeriod) {
    const beforeCharges = allCharges.filter((c) => c.period < fromPeriod);
    const beforePayments = allPayments.filter((p) => {
      const periods = (p.allocations || []).map((a) => a.period).filter(Boolean);
      const key = periods.length ? periods[0] : String(p.paidOnBs || '').slice(0, 7);
      return key < fromPeriod;
    });
    const billedBefore = beforeCharges.reduce((s, c) => s + toNum(c.totalDue), 0);
    const paidBefore = beforePayments.reduce((s, p) => s + toNum(p.amount), 0);
    opening = billedBefore - paidBefore;
  }

  const totalBilled = rangeCharges.reduce((s, c) => s + toNum(c.totalDue), 0);
  const verifiedPaid = rangePayments.reduce((s, p) => s + toNum(p.amount), 0);
  const pendingPaid = 0; // reserved for pending-verification payments
  const closing = opening + totalBilled - verifiedPaid - pendingPaid;

  return {
    tenant: {
      id: tenant._id,
      name: tenant.name,
      tenantCode: tenant.tenantCode,
      phone: tenant.phone,
    },
    range: { from: fromPeriod || null, to: toPeriod || null },
    openingBalance: opening, // B/F (positive = receivable, negative = advance credit)
    totalBilled,
    verifiedPaid,
    pendingPaid,
    closingBalance: closing, // C/F
    charges: rangeCharges.map((c) => ({
      period: c.period,
      periodLabelEn: c.periodLabelEn,
      periodLabelNp: c.periodLabelNp,
      rent: toNum(c.rent),
      water: toNum(c.water),
      totalDue: toNum(c.totalDue),
      amountPaid: toNum(c.amountPaid),
      status: c.status,
      dueDateBs: c.dueDateBs,
    })),
    payments: rangePayments.map((p) => ({
      id: p._id,
      paymentCode: p.paymentCode,
      amount: toNum(p.amount),
      method: p.method,
      reference: p.reference,
      notes: p.notes || '',
      receiptUrl: p.receiptUrl || '',
      paidOnBs: p.paidOnBs,
      paidOnAd: p.paidOnAd || null,
      recordedBy: p.recordedBy || '',
      allocations: p.allocations || [],
      voided: p.voided,
    })),
    summaryText: `B/F ${npr(opening)} · Billed ${npr(totalBilled)} · Paid ${npr(verifiedPaid)} · C/F ${npr(closing)}`,
  };
}
