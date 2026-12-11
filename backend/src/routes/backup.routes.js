import express from 'express';
import Property from '../models/Property.js';
import Room from '../models/Room.js';
import Tenant from '../models/Tenant.js';
import RentLedger from '../models/RentLedger.js';
import Payment from '../models/Payment.js';
import RentHistory from '../models/RentHistory.js';
import Document from '../models/Document.js';
import Reminder from '../models/Reminder.js';
import AutomationLog from '../models/AutomationLog.js';
import Settings from '../models/Settings.js';
import { protect } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { writeAutomationLog } from '../services/logService.js';
import { npr, toCsv } from '../utils/format.js';

const router = express.Router();
router.use(protect);

router.get(
  '/json',
  asyncHandler(async (req, res) => {
    const [properties, rooms, tenants, ledgers, payments, rentHistory, documents, reminders, automationLogs, settings] =
      await Promise.all([
        Property.find().lean(),
        Room.find().lean(),
        Tenant.find().lean(),
        RentLedger.find().lean(),
        Payment.find().lean(),
        RentHistory.find().lean(),
        Document.find().lean(),
        Reminder.find().lean(),
        AutomationLog.find().lean(),
        Settings.find().lean(),
      ]);

    const backup = {
      meta: {
        exportedAt: new Date().toISOString(),
        exportedBy: req.user?.name,
        system: 'GharBhada Rental OS',
        version: '1.0.0',
        counts: {
          properties: properties.length,
          rooms: rooms.length,
          tenants: tenants.length,
          ledgers: ledgers.length,
          payments: payments.length,
          rentHistory: rentHistory.length,
          documents: documents.length,
          reminders: reminders.length,
          automationLogs: automationLogs.length,
        },
      },
      data: { properties, rooms, tenants, ledgers, payments, rentHistory, documents, reminders, automationLogs, settings },
    };

    await writeAutomationLog({
      operation: 'Backup Export',
      status: 'success',
      recordsProcessed: ledgers.length + payments.length + tenants.length,
      notes: 'Full JSON backup downloaded',
      user: req.user,
    });

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="gharbhada-backup-${Date.now()}.json"`);
    res.send(JSON.stringify(backup, null, 2));
  })
);

const EXPORTS = {
  tenants: {
    headers: ['Tenant ID', 'Name', 'Phone', 'Email', 'Property', 'Room', 'Original Rent', 'Current Rent', 'Water', 'Due Day', 'Lease Start (BS)', 'Lease End (BS)', 'Status'],
    rows: async () => {
      const tenants = await Tenant.find().populate('property', 'name').populate('room', 'roomNumber').lean();
      return tenants.map((t) => [
        t.tenantCode,
        t.name,
        t.phone,
        t.email,
        t.property?.name || '',
        t.room?.roomNumber || '',
        t.originalRent,
        t.monthlyRent,
        t.waterEnabled ? t.waterCharge : 0,
        t.dueDay,
        t.leaseStartBs,
        t.leaseEndBs,
        t.status,
      ]);
    },
  },
  ledgers: {
    headers: ['Ledger ID', 'Tenant ID', 'Tenant', 'Property', 'Room', 'Month (BS)', 'Rent', 'Water', 'Total Due', 'Paid', 'Outstanding', 'Due Date (BS)', 'Status'],
    rows: async () => {
      const rows = await RentLedger.find().sort({ period: -1 }).lean();
      return rows.map((l) => [
        l.ledgerCode,
        l.tenantCode,
        l.tenantName,
        l.propertyName,
        l.roomNumber,
        l.period,
        l.rent,
        l.water,
        l.totalDue,
        l.amountPaid,
        Math.max(0, l.totalDue - l.amountPaid),
        l.dueDateBs,
        l.status,
      ]);
    },
  },
  payments: {
    headers: ['Payment ID', 'Tenant ID', 'Tenant', 'Paid On (BS)', 'Amount', 'Method', 'Reference', 'Months Applied', 'Voided', 'Void Reason'],
    rows: async () => {
      const rows = await Payment.find().sort({ paidOnAd: -1 }).lean();
      return rows.map((p) => [
        p.paymentCode,
        p.tenantCode,
        p.tenantName,
        p.paidOnBs,
        p.amount,
        p.method,
        p.reference,
        p.allocations.map((a) => a.period).join(' | '),
        p.voided ? 'Yes' : 'No',
        p.voidReason,
      ]);
    },
  },
  'rent-history': {
    headers: ['Tenant ID', 'Tenant', 'Increment #', 'Effective (BS)', 'Previous Rent', 'Increase %', 'New Rent'],
    rows: async () => {
      const rows = await RentHistory.find().sort({ effectiveBs: 1 }).lean();
      return rows.map((h) => [
        h.tenantCode,
        h.tenantName,
        h.incrementNumber,
        h.effectiveBs,
        h.previousRent,
        h.increasePercent,
        h.newRent,
      ]);
    },
  },
};

router.get(
  '/csv/:type',
  asyncHandler(async (req, res) => {
    const config = EXPORTS[req.params.type];
    if (!config) {
      res.status(400);
      throw new Error('Unknown export type. Use tenants, ledgers, payments or rent-history.');
    }
    const rows = await config.rows();
    const csv = toCsv(config.headers, rows);
    await writeAutomationLog({
      operation: 'Backup Export',
      status: 'success',
      recordsProcessed: rows.length,
      notes: `CSV export: ${req.params.type}`,
      user: req.user,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="gharbhada-${req.params.type}-${Date.now()}.csv"`);
    res.send(csv);
  })
);

/** Receipt data for printing / PDF save. */
router.get(
  '/receipt/:paymentId',
  asyncHandler(async (req, res) => {
    const payment = await Payment.findById(req.params.paymentId).lean();
    if (!payment) {
      res.status(404);
      throw new Error('Payment not found');
    }
    const settings = await Settings.getSingleton();
    res.json({
      org: {
        name: settings.orgName,
        address: settings.orgAddress,
        phone: settings.orgPhone,
        currency: settings.currency,
      },
      payment,
      formattedAmount: npr(payment.amount),
    });
  })
);

export default router;
