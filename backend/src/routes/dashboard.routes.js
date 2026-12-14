import express from 'express';
import Property from '../models/Property.js';
import Room from '../models/Room.js';
import Tenant from '../models/Tenant.js';
import RentLedger from '../models/RentLedger.js';
import Payment from '../models/Payment.js';
import AutomationLog from '../models/AutomationLog.js';
import Settings from '../models/Settings.js';
import { protect } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { currentPeriod, periodLabel, shiftPeriod, todayUtc } from '../utils/bsHelpers.js';
import {
  daysOverdue,
  incrementSchedule,
  lastCompletedPeriod,
  previewMonthlyRent,
  statusFor,
  sweepOverdue,
} from '../services/rentEngine.js';

const router = express.Router();
router.use(protect);

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    await sweepOverdue();
    const settings = await Settings.getSingleton();
    // Default view is the last fully ended BS month — the running month is never billed.
    const period = String(req.query.period || lastCompletedPeriod());
    const today = todayUtc();

    const [properties, rooms, tenants, selectedProperty, selectedRoom, selectedTenant] = await Promise.all([
      Property.find().select('name city').lean(),
      Room.find().select('property roomNumber status rentAmount').lean(),
      Tenant.find().populate('property', 'name').populate('room', 'roomNumber').lean(),
      req.query.property ? Property.findById(req.query.property).select('name').lean() : null,
      req.query.room ? Room.findById(req.query.room).select('roomNumber property').lean() : null,
      req.query.tenant ? Tenant.findById(req.query.tenant).select('name tenantCode').lean() : null,
    ]);

    const ledgerFilter = { period };
    if (req.query.property) ledgerFilter.property = req.query.property;
    if (req.query.room) ledgerFilter.room = req.query.room;
    if (req.query.tenant) ledgerFilter.tenant = req.query.tenant;

    const tenantIdFilter = new Set(
      tenants
        .filter((t) => {
          if (req.query.property && String(t.property?._id) !== String(req.query.property)) return false;
          if (req.query.room && String(t.room?._id) !== String(req.query.room)) return false;
          if (req.query.tenant && String(t._id) !== String(req.query.tenant)) return false;
          return true;
        })
        .map((t) => String(t._id))
    );

    const [periodLedgers, openLedgers, recentPayments, recentLogs, monthlyPreview] = await Promise.all([
      RentLedger.find(ledgerFilter).lean(),
      RentLedger.find({ status: { $ne: 'paid' } }).lean(),
      Payment.find({ voided: false }).sort({ paidOnAd: -1, createdAt: -1 }).limit(8).lean(),
      AutomationLog.find().sort({ createdAt: -1 }).limit(8).lean(),
      previewMonthlyRent(period, settings),
    ]);

    const scopedOpen = openLedgers.filter((l) => tenantIdFilter.has(String(l.tenant)));
    const activeTenants = tenants.filter((t) => t.status === 'active' && tenantIdFilter.has(String(t._id)));

    const paid = periodLedgers.filter((l) => statusFor(l, today) === 'paid').length;
    const partial = periodLedgers.filter((l) => statusFor(l, today) === 'partial').length;
    const overdue = periodLedgers.filter((l) => statusFor(l, today) === 'overdue').length;
    const unpaid = periodLedgers.length - paid - partial - overdue;

    const expectedRent = periodLedgers.reduce((s, l) => s + Number(l.rent), 0);
    const expectedWater = periodLedgers.reduce((s, l) => s + Number(l.water), 0);
    const expectedIncome = periodLedgers.reduce((s, l) => s + Number(l.totalDue), 0);
    const collected = periodLedgers.reduce((s, l) => s + Number(l.amountPaid), 0);
    const outstanding = scopedOpen.reduce((s, l) => s + Math.max(0, Number(l.totalDue) - Number(l.amountPaid)), 0);
    const overdueAmount = scopedOpen
      .filter((l) => new Date(l.dueDateAd) < today)
      .reduce((s, l) => s + Math.max(0, Number(l.totalDue) - Number(l.amountPaid)), 0);

    const trendPeriods = [];
    let cursor = period;
    for (let i = 0; i < 6; i++) {
      trendPeriods.unshift(cursor);
      cursor = shiftPeriod(cursor, -1);
    }
    const trendRows = await RentLedger.find({
      period: { $in: trendPeriods },
      ...(req.query.property ? { property: req.query.property } : {}),
      ...(req.query.room ? { room: req.query.room } : {}),
      ...(req.query.tenant ? { tenant: req.query.tenant } : {}),
    }).lean();
    const trend = trendPeriods.map((p) => {
      const rows = trendRows.filter((r) => r.period === p);
      return {
        period: p,
        label: periodLabel(p).en.split(' ')[0].slice(0, 3),
        expected: rows.reduce((s, l) => s + Number(l.totalDue), 0),
        collected: rows.reduce((s, l) => s + Number(l.amountPaid), 0),
        bills: rows.length,
      };
    });

    const propertyIncome = properties.map((property) => {
      const rows = periodLedgers.filter((l) => String(l.property) === String(property._id));
      return {
        propertyId: property._id,
        name: property.name,
        expected: rows.reduce((s, l) => s + Number(l.totalDue), 0),
        collected: rows.reduce((s, l) => s + Number(l.amountPaid), 0),
        tenants: activeTenants.filter((t) => String(t.property?._id) === String(property._id)).length,
      };
    });

    const upcomingDue = scopedOpen
      .filter((l) => new Date(l.dueDateAd) >= today)
      .map((l) => ({
        ...l,
        status: statusFor(l, today),
        daysUntilDue: Math.round((new Date(l.dueDateAd).getTime() - today.getTime()) / 86400000),
        outstanding: Math.max(0, Number(l.totalDue) - Number(l.amountPaid)),
      }))
      .filter((l) => l.daysUntilDue <= 10)
      .sort((a, b) => a.daysUntilDue - b.daysUntilDue)
      .slice(0, 8);

    const tenantOutstanding = {};
    for (const ledger of scopedOpen) {
      const key = String(ledger.tenant);
      const amount = Math.max(0, Number(ledger.totalDue) - Number(ledger.amountPaid));
      if (amount <= 0) continue;
      tenantOutstanding[key] = tenantOutstanding[key] || {
        tenantId: ledger.tenant,
        tenantCode: ledger.tenantCode,
        tenantName: ledger.tenantName,
        balance: 0,
        bills: 0,
        months: [],
      };
      tenantOutstanding[key].balance += amount;
      tenantOutstanding[key].bills += 1;
      tenantOutstanding[key].months.push(ledger.period);
    }
    const debtors = Object.values(tenantOutstanding)
      .sort((a, b) => b.balance - a.balance)
      .slice(0, 6);

    const increments = activeTenants
      .map((t) => {
        const schedule = incrementSchedule(t, settings);
        if (!schedule.next) return null;
        return {
          tenantId: t._id,
          tenantCode: t.tenantCode,
          tenantName: t.name,
          propertyName: t.property?.name || '',
          roomNumber: t.room?.roomNumber || '',
          currentRent: Number(t.monthlyRent),
          nextEffectiveBs: schedule.next.effectiveBs,
          nextEffectiveAd: schedule.next.effectiveAd,
          nextRent: Math.round(Number(t.originalRent) * Math.pow(1 + settings.rentIncrementPercent / 100, schedule.next.incrementNumber)),
          completed: schedule.completed,
        };
      })
      .filter(Boolean)
      .sort((a, b) => String(a.nextEffectiveBs).localeCompare(String(b.nextEffectiveBs)))
      .slice(0, 6);

    const occupied = rooms.filter((r) => r.status === 'occupied').length;
    const vacant = rooms.filter((r) => r.status === 'vacant').length;
    const maintenance = rooms.filter((r) => r.status === 'maintenance').length;

    res.json({
      period,
      label: periodLabel(period),
      filters: {
        property: selectedProperty ? { id: selectedProperty._id, name: selectedProperty.name } : null,
        room: selectedRoom ? { id: selectedRoom._id, roomNumber: selectedRoom.roomNumber } : null,
        tenant: selectedTenant ? { id: selectedTenant._id, name: selectedTenant.name } : null,
      },
      stats: {
        properties: properties.length,
        activeTenants: activeTenants.length,
        rooms: rooms.length,
        occupiedRooms: occupied,
        vacantRooms: vacant,
        maintenanceRooms: maintenance,
        expectedRent,
        expectedWater,
        expectedIncome,
        collected,
        outstanding,
        overdueAmount,
        overdueBills: overdue,
        collectionRate: expectedIncome > 0 ? Math.round((collected / expectedIncome) * 100) : 0,
        occupancyRate: rooms.length > 0 ? Math.round((occupied / rooms.length) * 100) : 0,
      },
      counts: { paid, partial, unpaid, overdue, total: periodLedgers.length },
      trend,
      propertyIncome,
      upcomingDue,
      debtors,
      increments,
      recentPayments,
      recentLogs,
      pendingGeneration: { count: monthlyPreview.count, totals: monthlyPreview.totals },
    });
  })
);

/** Options for dashboard filter dropdowns. */
router.get(
  '/filter-options',
  asyncHandler(async (req, res) => {
    const [properties, rooms, tenants] = await Promise.all([
      Property.find().select('name').sort({ name: 1 }).lean(),
      Room.find().select('roomNumber property').sort({ roomNumber: 1 }).lean(),
      Tenant.find({ status: 'active' }).select('name tenantCode property room').sort({ name: 1 }).lean(),
    ]);
    res.json({ properties, rooms, tenants });
  })
);

router.get(
  '/overdue',
  asyncHandler(async (req, res) => {
    const today = todayUtc();
    const rows = await RentLedger.find({ status: { $in: ['unpaid', 'partial', 'overdue'] } }).lean();
    res.json(
      rows
        .filter((l) => Number(l.amountPaid) < Number(l.totalDue))
        .map((l) => ({ ...l, daysOverdue: daysOverdue(l, today) }))
        .sort((a, b) => b.daysOverdue - a.daysOverdue)
    );
  })
);

export default router;
