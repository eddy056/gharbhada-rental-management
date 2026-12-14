import express from 'express';
import mongoose from 'mongoose';
import Settings from '../models/Settings.js';
import User from '../models/User.js';
import Tenant from '../models/Tenant.js';
import Room from '../models/Room.js';
import RentLedger from '../models/RentLedger.js';
import Payment from '../models/Payment.js';
import AutomationLog from '../models/AutomationLog.js';
import { protect } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { writeAutomationLog } from '../services/logService.js';
import {
  MIN_BS_YEAR,
  MAX_BS_YEAR,
  bsToAd,
  adToBs,
  getBsMonthLength,
} from '../../../shared/bsDateEngine.js';
import { transactionsSupported } from '../services/transaction.js';

const router = express.Router();
router.use(protect);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const settings = await Settings.getSingleton();
    const users = await User.find().sort({ createdAt: 1 });
    res.json({ settings, users: users.map((u) => u.toSafeJSON()) });
  })
);

router.put(
  '/',
  asyncHandler(async (req, res) => {
    if (req.user.role !== 'admin') {
      res.status(403);
      throw new Error('Only an admin can change settings');
    }
    const settings = await Settings.getSingleton();
    const numeric = {
      defaultWaterCharge: [0, 100000],
      rentIncrementPercent: [0, 100],
      incrementCycleMonths: [1, 60],
      defaultDueDay: [1, 32],
      gracePeriodDays: [0, 60],
      reminderDaysBefore: [0, 30],
    };
    Object.entries(numeric).forEach(([field, [min, max]]) => {
      if (req.body[field] === undefined) return;
      const value = Number(req.body[field]);
      if (!Number.isFinite(value) || value < min || value > max) {
        res.status(400);
        throw new Error(`${field} must be between ${min} and ${max}`);
      }
      settings[field] = value;
    });
    [
      'orgName',
      'orgPhone',
      'orgEmail',
      'whatsappNumber',
      'viberNumber',
      'siteTagline',
      'orgAddress',
      'currency',
    ].forEach((field) => {
      if (req.body[field] !== undefined) settings[field] = req.body[field];
    });
    if (req.body.waterEnabledByDefault !== undefined) settings.waterEnabledByDefault = Boolean(req.body.waterEnabledByDefault);
    if (req.body.autoGenerate !== undefined) settings.autoGenerate = Boolean(req.body.autoGenerate);

    await settings.save();
    await writeAutomationLog({
      operation: 'Settings Updated',
      status: 'success',
      notes: 'System settings saved',
      user: req.user,
    });
    res.json(settings);
  })
);

router.get(
  '/self-test',
  asyncHandler(async (req, res) => {
    const checks = [];
    const add = (name, ok, detail) => checks.push({ name, ok, detail });

    const anchor = bsToAd('2000-01-01');
    add(
      'BS anchor 2000-01-01 = AD 1943-04-14',
      anchor.getFullYear() === 1943 && anchor.getMonth() === 3 && anchor.getDate() === 14,
      anchor.toISOString().slice(0, 10)
    );

    let roundTripFailures = 0;
    for (let i = 0; i < 240; i++) {
      const year = 2000 + ((i * 37) % 101);
      const month = (i % 12) + 1;
      const day = ((i * 11) % getBsMonthLength(year, month)) + 1;
      const bs = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      if (adToBs(bsToAd(bs)) !== bs) roundTripFailures++;
    }
    add('240 BS ⇄ AD round trips across 2000–2100', roundTripFailures === 0, `${roundTripFailures} mismatches`);

    const year = new Date().getFullYear();
    const lengths = Array.from({ length: 12 }, (_, i) => getBsMonthLength(2083, i + 1));
    add(
      'BS 2083 month lengths valid (29–32)',
      lengths.every((len) => len >= 29 && len <= 32) && lengths.length === 12,
      lengths.join(', ')
    );
    add('Server clock readable', !Number.isNaN(year), new Date().toISOString());

    const duplicateGroups = await RentLedger.aggregate([
      { $group: { _id: { tenant: '$tenant', period: '$period' }, count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
    ]);
    add('No duplicate tenant/month bills', duplicateGroups.length === 0, `${duplicateGroups.length} duplicates`);

    const badPaid = await RentLedger.countDocuments({ $expr: { $gt: ['$amountPaid', '$totalDue'] } });
    add('No ledger paid above its total due', badPaid === 0, `${badPaid} overpaid rows`);

    const voidedWithoutReason = await Payment.countDocuments({ voided: true, voidReason: '' });
    add('Every void has a correction reason', voidedWithoutReason === 0, `${voidedWithoutReason} missing`);

    add(
      'Database connection',
      mongoose.connection.readyState === 1,
      mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
    );

    const failed = checks.filter((c) => !c.ok).length;
    await writeAutomationLog({
      operation: 'Self Test',
      status: failed === 0 ? 'success' : 'failed',
      recordsProcessed: checks.length,
      notes: failed === 0 ? 'All system self-tests passed' : `${failed} self-test(s) failed`,
      user: req.user,
    });

    res.json({ passed: checks.length - failed, failed, total: checks.length, checks, at: new Date().toISOString() });
  })
);

router.get(
  '/health',
  asyncHandler(async (req, res) => {
    const [tenants, rooms, ledgers, payments, logs] = await Promise.all([
      Tenant.countDocuments(),
      Room.countDocuments(),
      RentLedger.countDocuments(),
      Payment.countDocuments(),
      AutomationLog.countDocuments(),
    ]);
    const lastLog = await AutomationLog.findOne().sort({ createdAt: -1 }).lean();
    const dbState = mongoose.connection.readyState;
    res.json({
      status: dbState === 1 ? 'healthy' : 'degraded',
      database: ['disconnected', 'connected', 'connecting', 'disconnecting'][dbState] || 'unknown',
      transactions: await transactionsSupported(),
      node: process.version,
      uptimeSeconds: Math.round(process.uptime()),
      bsEngine: { minYear: MIN_BS_YEAR, maxYear: MAX_BS_YEAR, offline: true },
      counts: { tenants, rooms, ledgers, payments, logs },
      lastActivity: lastLog
        ? { operation: lastLog.operation, dateBs: lastLog.dateBs, status: lastLog.status, at: lastLog.createdAt }
        : null,
      serverTime: new Date().toISOString(),
    });
  })
);

export default router;
