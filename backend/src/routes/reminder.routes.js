import express from 'express';
import RentLedger from '../models/RentLedger.js';
import Tenant from '../models/Tenant.js';
import Reminder from '../models/Reminder.js';
import Settings from '../models/Settings.js';
import { protect } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { writeAutomationLog } from '../services/logService.js';
import { daysOverdue, statusFor } from '../services/rentEngine.js';
import { formatBsDate, npr } from '../utils/format.js';
import { todayUtc, parsePeriod, currentPeriod } from '../utils/bsHelpers.js';

const router = express.Router();
router.use(protect);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const today = todayUtc();
    const settings = await Settings.getSingleton();
    const filter = { status: { $ne: 'paid' } };
    if (req.query.property) filter.property = req.query.property;
    if (req.query.period && parsePeriod(req.query.period)) filter.period = req.query.period;
    if (req.query.status === 'overdue') filter.status = 'overdue';
    if (req.query.status === 'open') filter.status = { $in: ['unpaid', 'partial'] };

    const ledgers = await RentLedger.find(filter).sort({ dueDateAd: 1 }).lean();
    const tenants = await Tenant.find({ _id: { $in: ledgers.map((l) => l.tenant) } })
      .select('name phone tenantCode status')
      .lean();
    const byId = Object.fromEntries(tenants.map((t) => [String(t._id), t]));

    const cp = currentPeriod();
    const totalDueByTenant = {};
    const allUnpaid = await RentLedger.find({
      tenant: { $in: ledgers.map((l) => l.tenant) },
      status: { $ne: 'paid' },
      period: { $lte: cp },
      ...(req.query.property ? { property: req.query.property } : {}),
    }).lean();
    for (const l of allUnpaid) {
      const key = String(l.tenant);
      const outstanding = Math.max(0, Number(l.totalDue) - Number(l.amountPaid));
      totalDueByTenant[key] = (totalDueByTenant[key] || 0) + outstanding;
    }

    const rows = ledgers
      .filter((l) => Number(l.totalDue) - Number(l.amountPaid) > 0.5)
      .map((l) => {
        const tenant = byId[String(l.tenant)] || {};
        const outstanding = Math.max(0, Number(l.totalDue) - Number(l.amountPaid));
        const currentMonthRemaining = outstanding;
        const totalOutstandingDue = Math.max(0, totalDueByTenant[String(l.tenant)] || outstanding);
        const fmt = (v) => `रु. ${Math.max(0, Number(v || 0)).toLocaleString('ne-NP', { maximumFractionDigits: 2 })}`;
        const cleanName = String(l.tenantName || '').replace(/`/g, '').trim();
        const message = `नमस्ते ${cleanName} ज्यू, GharBhada तर्फबाट विनम्र अनुरोध छ। यो महिनाको बाँकी भाडा ${fmt(currentMonthRemaining)} र हालसम्मको जम्मा बक्यौता रकम ${fmt(totalOutstandingDue)} रहेको जानकारी गराउन चाहन्छौँ। कृपया आफ्नो अनुकूलता अनुसार छिटोभन्दा छिटो भुक्तानी गरिदिनुहुन हार्दिक अनुरोध छ। साथ र सहयोगका लागि धेरै-धेरै धन्यवाद!`;

        const phone = String(tenant.phone || '').replace(/\D/g, '');
        const waPhone = phone.startsWith('977') ? phone : `977${phone}`;

        return {
          ...l,
          phone: tenant.phone || '',
          tenantStatus: tenant.status || 'active',
          outstanding,
          status: statusFor(l, today),
          daysOverdue: daysOverdue(l, today),
          message,
          whatsappUrl: phone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(message)}` : '',
        };
      });

    const totals = rows.reduce(
      (acc, r) => {
        acc.due += Number(r.totalDue);
        acc.paid += Number(r.amountPaid);
        acc.outstanding += r.outstanding;
        return acc;
      },
      { due: 0, paid: 0, outstanding: 0 }
    );

    res.json({
      rows,
      totals,
      counts: {
        total: rows.length,
        overdue: rows.filter((r) => r.daysOverdue > 0).length,
        open: rows.filter((r) => r.daysOverdue === 0).length,
      },
    });
  })
);

router.post(
  '/:ledgerId/prepared',
  asyncHandler(async (req, res) => {
    const ledger = await RentLedger.findById(req.params.ledgerId);
    if (!ledger) {
      res.status(404);
      throw new Error('Rent bill not found');
    }
    const tenant = await Tenant.findById(ledger.tenant).lean();
    const reminder = await Reminder.create({
      ledger: ledger._id,
      tenant: ledger.tenant,
      tenantName: ledger.tenantName,
      phone: tenant?.phone || '',
      channel: req.body.channel === 'call' ? 'call' : 'whatsapp',
      message: req.body.message || '',
      preparedBy: req.user?.name || '',
    });
    ledger.reminderStatus = 'prepared';
    await ledger.save();
    await writeAutomationLog({
      operation: 'Reminder Prepared',
      status: 'success',
      recordsProcessed: 1,
      amount: Math.max(0, Number(ledger.totalDue) - Number(ledger.amountPaid)),
      notes: `WhatsApp reminder prepared for ${ledger.tenantName} (${ledger.periodLabelEn})`,
      user: req.user,
    });
    res.status(201).json(reminder);
  })
);

export default router;
