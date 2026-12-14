import express from 'express';
import RentLedger from '../models/RentLedger.js';
import Tenant from '../models/Tenant.js';
import Settings from '../models/Settings.js';
import { protect } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { writeAutomationLog } from '../services/logService.js';
import {
  daysOverdue,
  generateMonthlyRent,
  isBillablePeriod,
  lastCompletedPeriod,
  previewMonthlyRent,
  statusFor,
  sweepOverdue,
} from '../services/rentEngine.js';
import {
  currentPeriod,
  parsePeriod,
  periodLabel,
  shiftPeriod,
  todayUtc,
} from '../utils/bsHelpers.js';

const router = express.Router();
router.use(protect);

function decorate(ledger, today = todayUtc()) {
  return {
    ...ledger,
    status: statusFor(ledger, today),
    daysOverdue: daysOverdue(ledger, today),
    outstanding: Math.max(0, Number(ledger.totalDue) - Number(ledger.amountPaid)),
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const period = String(req.query.period || lastCompletedPeriod());
    if (!parsePeriod(period)) {
      res.status(400);
      throw new Error('Invalid BS month, expected YYYY-MM');
    }
    const filter = { period };
    if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
    if (req.query.property) filter.property = req.query.property;
    if (req.query.tenant) filter.tenant = req.query.tenant;
    if (req.query.search) {
      const rx = new RegExp(String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ tenantName: rx }, { tenantCode: rx }, { roomNumber: rx }, { ledgerCode: rx }];
    }

    const today = todayUtc();
    const rows = (await RentLedger.find(filter).sort({ status: 1, tenantName: 1 }).lean()).map((l) =>
      decorate(l, today)
    );
    const totals = rows.reduce(
      (acc, l) => {
        acc.rent += Number(l.rent);
        acc.water += Number(l.water);
        acc.totalDue += Number(l.totalDue);
        acc.collected += Number(l.amountPaid);
        acc.outstanding += l.outstanding;
        return acc;
      },
      { rent: 0, water: 0, totalDue: 0, collected: 0, outstanding: 0 }
    );
    const counts = rows.reduce(
      (acc, l) => {
        acc[l.status] = (acc[l.status] || 0) + 1;
        return acc;
      },
      { paid: 0, partial: 0, unpaid: 0, overdue: 0 }
    );

    res.json({
      period,
      label: periodLabel(period),
      prevPeriod: shiftPeriod(period, -1),
      nextPeriod: shiftPeriod(period, 1),
      currentPeriod: currentPeriod(),
      billableThrough: lastCompletedPeriod(),
      totals,
      counts,
      total: rows.length,
      ledgers: rows,
    });
  })
);

router.get(
  '/preview',
  asyncHandler(async (req, res) => {
    const period = String(req.query.period || lastCompletedPeriod());
    if (!parsePeriod(period)) {
      res.status(400);
      throw new Error('Invalid BS month, expected YYYY-MM');
    }
    if (!isBillablePeriod(period)) {
      res.status(400);
      throw new Error('The current BS month is still running. Bill it only after the month ends.');
    }
    const preview = await previewMonthlyRent(period);
    res.json(preview);
  })
);

router.post(
  '/generate',
  asyncHandler(async (req, res) => {
    const period = String(req.body.period || lastCompletedPeriod());
    if (!parsePeriod(period)) {
      res.status(400);
      throw new Error('Invalid BS month, expected YYYY-MM');
    }
    if (!isBillablePeriod(period)) {
      res.status(400);
      throw new Error('The current BS month is still running. Bill it only after the month ends.');
    }
    const settings = await Settings.getSingleton();
    try {
      const result = await generateMonthlyRent(period, settings);
      await sweepOverdue();
      await writeAutomationLog({
        operation: 'Monthly Rent Generation',
        status: 'success',
        recordsProcessed: result.processed,
        recordsGenerated: result.generated,
        notes: `${periodLabel(period).en}: ${result.generated} bills generated, ${result.skipped} skipped (duplicates / not billable)`,
        user: req.user,
      });
      res.json(result);
    } catch (err) {
      await writeAutomationLog({
        operation: 'Monthly Rent Generation',
        status: 'failed',
        errorDetails: err.message,
        notes: `Failed while generating ${period}`,
        user: req.user,
      });
      throw err;
    }
  })
);

router.post(
  '/overdue-check',
  asyncHandler(async (req, res) => {
    const result = await sweepOverdue();
    res.json(result);
  })
);

router.patch(
  '/:id/notes',
  asyncHandler(async (req, res) => {
    const ledger = await RentLedger.findById(req.params.id);
    if (!ledger) {
      res.status(404);
      throw new Error('Rent bill not found');
    }
    ledger.notes = req.body.notes || '';
    await ledger.save();
    res.json(ledger);
  })
);

router.get(
  '/tenant/:tenantId',
  asyncHandler(async (req, res) => {
    const tenant = await Tenant.findById(req.params.tenantId);
    if (!tenant) {
      res.status(404);
      throw new Error('Tenant not found');
    }
    const today = todayUtc();
    const ledgers = await RentLedger.find({ tenant: tenant._id }).sort({ period: -1 }).lean();
    res.json(ledgers.map((l) => decorate(l, today)));
  })
);

/** POST /api/ledger/meter — record an electricity meter snapshot as a LedgerEntry. */
router.post(
  '/meter',
  asyncHandler(async (req, res) => {
    const { tenantId, propertyId, roomId, billingCycle, previousReading, currentReading, ratePerUnit } = req.body || {};
    if (!tenantId || previousReading === undefined || currentReading === undefined || ratePerUnit === undefined) {
      res.status(400);
      throw new Error('tenantId, previousReading, currentReading and ratePerUnit are required');
    }
    const tenant = await Tenant.findById(tenantId).lean();
    if (!tenant) {
      res.status(404);
      throw new Error('Tenant not found');
    }
    const { postElectricityEntry } = await import('../services/postingService.js');
    const entry = await postElectricityEntry({
      property: propertyId || tenant.property,
      unit: roomId || tenant.room,
      tenant: tenant._id,
      billingCycle: billingCycle || '',
      previousReading,
      currentReading,
      ratePerUnit,
      recordedBy: req.user?.name || '',
    });
    res.status(201).json(entry);
  })
);

export default router;
