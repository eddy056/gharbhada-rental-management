import express from 'express';
import Tenant from '../models/Tenant.js';
import Room from '../models/Room.js';
import Property from '../models/Property.js';
import RentLedger from '../models/RentLedger.js';
import RentHistory from '../models/RentHistory.js';
import Payment from '../models/Payment.js';
import Settings from '../models/Settings.js';
import { protect } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { writeAutomationLog } from '../services/logService.js';
import { nextTenantCode } from '../services/sequence.js';
import { getTenantStatement } from '../services/ledgerService.js';
import { runInTransaction } from '../services/transaction.js';
import {
  billableInPeriod,
  daysOverdue,
  generateHistoricalLedgers,
  incrementSchedule,
  previewHistoricalRent,
  rentForPeriod,
  statusFor,
  sweepOverdue,
} from '../services/rentEngine.js';
import {
  bsToUtcDate,
  currentPeriod,
  isValidBsString,
  periodOf,
  todayBs,
  todayUtc,
} from '../utils/bsHelpers.js';

const router = express.Router();
router.use(protect);

const PHONE_RX = /^[0-9+\-\s]{7,16}$/;

function normalisePhone(phone) {
  return String(phone || '').replace(/[^\d+]/g, '');
}

function validateCore(body) {
  const errors = [];
  if (!body.name || String(body.name).trim().length < 2) errors.push('Tenant name is required');
  if (!body.phone || !PHONE_RX.test(String(body.phone).trim())) errors.push('A valid phone number is required');
  if (!body.property) errors.push('Property is required');
  if (!body.room) errors.push('Room is required');
  if (body.originalRent === undefined || Number(body.originalRent) <= 0) errors.push('Original monthly rent must be greater than zero');
  if (!isValidBsString(body.leaseStartBs)) errors.push('A valid BS lease start date is required');
  if (body.leaseEndBs && !isValidBsString(body.leaseEndBs)) errors.push('Lease end date is invalid');
  if (body.leaseEndBs && body.leaseStartBs && body.leaseEndBs < body.leaseStartBs) {
    errors.push('Lease end date cannot be before the lease start date');
  }
  if (body.dueDay !== undefined && (Number(body.dueDay) < 1 || Number(body.dueDay) > 32)) {
    errors.push('Rent due day must be between 1 and 32');
  }
  return errors;
}

async function resolveRoomAndProperty(body) {
  const [room, property] = await Promise.all([Room.findById(body.room), Property.findById(body.property)]);
  if (!room) throw Object.assign(new Error('Room not found'), { status: 404 });
  if (!property) throw Object.assign(new Error('Property not found'), { status: 404 });
  if (String(room.property) !== String(property._id)) {
    throw Object.assign(new Error('Selected room does not belong to that property'), { status: 400 });
  }
  return { room, property };
}

function engineInput(body) {
  return {
    name: body.name,
    leaseStartBs: body.leaseStartBs,
    leaseEndBs: body.leaseEndBs || '',
    originalRent: Number(body.originalRent),
    waterEnabled: body.waterEnabled !== false,
    waterCharge: Number(body.waterCharge ?? 0),
    dueDay: Number(body.dueDay ?? 5),
  };
}

async function decorateTenant(tenant, ledgers, settings) {
  const outstanding = ledgers.reduce(
    (sum, l) => sum + Math.max(0, Number(l.totalDue) - Number(l.amountPaid)),
    0
  );
  const current = rentForPeriod(tenant, currentPeriod(), settings);
  const schedule = incrementSchedule(tenant, settings);
  return {
    ...tenant,
    currentRent: current.rent,
    currentWater: current.water,
    outstanding,
    ledgerCount: ledgers.length,
    overdueCount: ledgers.filter((l) => l.status === 'overdue').length,
    incrementsCompleted: schedule.completed,
    nextIncrement: schedule.next,
    isOverdue: ledgers.some((l) => l.status === 'overdue'),
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
    if (req.query.property) filter.property = req.query.property;
    if (req.query.room) filter.room = req.query.room;
    if (req.query.search) {
      const rx = new RegExp(String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { phone: rx }, { tenantCode: rx }];
    }
    const settings = await Settings.getSingleton();
    const tenants = await Tenant.find(filter)
      .populate('property', 'name')
      .populate('room', 'roomNumber type')
      .sort({ status: 1, createdAt: -1 })
      .lean();

    const ledgers = await RentLedger.find({ tenant: { $in: tenants.map((t) => t._id) } }).lean();
    const grouped = {};
    for (const l of ledgers) {
      const key = String(l.tenant);
      (grouped[key] = grouped[key] || []).push(l);
    }
    const rows = await Promise.all(
      tenants.map(async (t) => {
        const decorated = await decorateTenant(t, grouped[String(t._id)] || [], settings);
        return {
          ...decorated,
          propertyName: t.property?.name || '',
          roomNumber: t.room?.roomNumber || '',
        };
      })
    );
    res.json(rows);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const settings = await Settings.getSingleton();
    const tenant = await Tenant.findById(req.params.id)
      .populate('property', 'name address city')
      .populate('room', 'roomNumber type floor rentAmount');
    if (!tenant) {
      res.status(404);
      throw new Error('Tenant not found');
    }
    const today = todayUtc();
    const ledgers = await RentLedger.find({ tenant: tenant._id }).sort({ period: -1 }).lean();
    const history = await RentHistory.find({ tenant: tenant._id }).sort({ incrementNumber: 1 }).lean();
    const schedule = incrementSchedule(tenant, settings);
    const decorated = await decorateTenant(tenant.toObject(), ledgers, settings);
    res.json({
      ...decorated,
      ledgers: ledgers.map((l) => ({
        ...l,
        status: statusFor(l, today),
        daysOverdue: daysOverdue(l, today),
      })),
      history,
      incrementSchedule: schedule.rows,
      nextIncrement: schedule.next,
    });
  })
);

/** Live registration preview — writes nothing. */
router.post(
  '/preview',
  asyncHandler(async (req, res) => {
    const errors = validateCore(req.body);
    if (errors.length) {
      res.status(400);
      throw new Error(errors.join(' · '));
    }
    const settings = await Settings.getSingleton();
    const { room, property } = await resolveRoomAndProperty(req.body);
    const phone = normalisePhone(req.body.phone);
    const duplicate = await Tenant.findOne({ phone, status: 'active' });

    const input = engineInput(req.body);
    input.prorateFirstMonth = Boolean(req.body.prorateFirstMonth);
    const preview = await previewHistoricalRent(input, settings);

    const phoneConflict = Boolean(duplicate);
    const roomConflict = room.status === 'occupied';

    res.json({
      preview,
      warnings: {
        phoneConflict,
        phoneConflictWith: duplicate ? { tenantCode: duplicate.tenantCode, name: duplicate.name } : null,
        roomConflict,
        roomStatus: room.status,
      },
      room: { id: room._id, roomNumber: room.roomNumber, status: room.status, rent: room.rentAmount },
      property: { id: property._id, name: property.name },
    });
  })
);

/** Confirm registration: atomic tenant + room + history + historical ledgers. */
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const errors = validateCore(req.body);
    if (errors.length) {
      res.status(400);
      throw new Error(errors.join(' · '));
    }
    const settings = await Settings.getSingleton();
    const { room, property } = await resolveRoomAndProperty(req.body);
    if (room.status === 'occupied') {
      res.status(409);
      throw new Error('That room is already occupied by another tenant');
    }
    const phone = normalisePhone(req.body.phone);
    const existing = await Tenant.findOne({ phone, status: 'active' });
    if (existing) {
      res.status(409);
      throw new Error(`Phone ${phone} is already registered to ${existing.tenantCode} (${existing.name})`);
    }

    const input = engineInput(req.body);
    input.waterCharge = Number(req.body.waterCharge ?? settings.defaultWaterCharge);
    input.waterEnabled = req.body.waterEnabled !== false;
    const preview = await previewHistoricalRent(input, settings);
    const tenantCode = await nextTenantCode();
    const currentRent = rentForPeriod(input, currentPeriod(), settings).rent;

    const created = { tenantId: null, ledgerCodes: [], historyIds: [] };
    let summaryTransactional = false;

    const execute = async (session) => {
      const tenantDocs = await Tenant.create(
        [
          {
            tenantCode,
            name: String(req.body.name).trim(),
            phone,
            email: req.body.email || '',
            idType: req.body.idType || 'citizenship',
            idNumber: req.body.idNumber || '',
            permanentAddress: req.body.permanentAddress || '',
            emergencyContactName: req.body.emergencyContactName || '',
            emergencyContactPhone: req.body.emergencyContactPhone || '',
            property: property._id,
            room: room._id,
            originalRent: input.originalRent,
            monthlyRent: currentRent,
            waterEnabled: input.waterEnabled,
            waterCharge: input.waterCharge,
            dueDay: input.dueDay,
            leaseStartBs: input.leaseStartBs,
            leaseStartAd: bsToUtcDate(input.leaseStartBs),
            leaseEndBs: input.leaseEndBs,
            leaseEndAd: input.leaseEndBs ? bsToUtcDate(input.leaseEndBs) : null,
            status: 'active',
            notes: req.body.notes || '',
            createdBy: req.user?._id,
          },
        ],
        session ? { session } : undefined
      );
      const tenant = tenantDocs[0];
      created.tenantId = tenant._id;

      const hydrated = {
        ...tenant.toObject(),
        property: { _id: property._id },
        room: { _id: room._id },
        propertyName: property.name,
        roomNumber: room.roomNumber,
      };

      // Increment history for cycles that have already taken effect.
      const schedule = incrementSchedule(hydrated, settings, currentPeriod());
      for (const row of schedule.rows) {
        const [doc] = await RentHistory.create(
          [
            {
              tenant: tenant._id,
              tenantCode: tenant.tenantCode,
              tenantName: tenant.name,
              originalRent: tenant.originalRent,
              incrementNumber: row.incrementNumber,
              effectiveBs: row.effectiveBs,
              effectiveAd: row.effectiveAd,
              previousRent: row.previousRent,
              increasePercent: row.increasePercent,
              newRent: row.newRent,
              notes: `${row.increasePercent}% compounding increment after ${settings.incrementCycleMonths} months`,
            },
          ],
          session ? { session } : undefined
        );
        created.historyIds.push(doc._id);
      }

      const result = await generateHistoricalLedgers(tenant, settings, {
        prorateFirstMonth: Boolean(req.body.prorateFirstMonth),
        propertyName: property.name,
        roomNumber: room.roomNumber,
        session,
      });
      created.ledgerCodes = result.codes;

      await Room.updateOne({ _id: room._id }, { status: 'occupied' }, session ? { session } : undefined);
      return tenant;
    };

    try {
      const { result: tenant, transactional } = await runInTransaction(execute);
      summaryTransactional = transactional;

      await writeAutomationLog({
        operation: 'Tenant Registration',
        status: 'success',
        recordsProcessed: preview.count,
        recordsGenerated: created.ledgerCodes.length,
        notes: `${tenant.tenantCode} ${tenant.name} registered in ${property.name} room ${room.roomNumber} — ${created.ledgerCodes.length} historical bills${transactional ? '' : ' (standalone mode)'}`,
        user: req.user,
      });
      await writeAutomationLog({
        operation: 'Historical Rent Generation',
        status: 'success',
        recordsProcessed: preview.count,
        recordsGenerated: created.ledgerCodes.length,
        amount: preview.totals.total,
        notes: `${tenant.tenantCode}: ${preview.firstMonth || '—'} → ${preview.lastMonth || '—'}, total ${preview.totals.total}`,
        user: req.user,
      });

      res.status(201).json({
        tenant,
        summary: {
          tenantCode: tenant.tenantCode,
          monthsGenerated: created.ledgerCodes.length,
          totalHistoricalRent: preview.totals.rent,
          totalHistoricalWater: preview.totals.water,
          totalDue: preview.totals.total,
          incrementsApplied: created.historyIds.length,
          firstMonth: preview.firstMonth,
          lastMonth: preview.lastMonth,
          transactional: summaryTransactional,
        },
      });
    } catch (err) {
      // Compensating rollback for standalone MongoDB without transactions.
      if (created.tenantId) {
        await RentLedger.deleteMany({ tenant: created.tenantId });
        await RentHistory.deleteMany({ tenant: created.tenantId });
        await Tenant.deleteOne({ _id: created.tenantId });
        await Room.updateOne({ _id: room._id }, { status: 'vacant' });
      }
      await writeAutomationLog({
        operation: 'Tenant Registration',
        status: 'failed',
        errorDetails: err.message,
        notes: 'Registration rolled back — no partial records kept',
        user: req.user,
      });
      if (!res.statusCode || res.statusCode === 200) res.status(400);
      throw err;
    }
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const tenant = await Tenant.findById(req.params.id);
    if (!tenant) {
      res.status(404);
      throw new Error('Tenant not found');
    }
    const settings = await Settings.getSingleton();
    const changes = [];

    ['name', 'email', 'idType', 'idNumber', 'permanentAddress', 'emergencyContactName', 'emergencyContactPhone', 'notes'].forEach(
      (field) => {
        if (req.body[field] !== undefined) tenant[field] = req.body[field];
      }
    );

    if (req.body.phone !== undefined) {
      const phone = normalisePhone(req.body.phone);
      if (!PHONE_RX.test(phone)) {
        res.status(400);
        throw new Error('Invalid phone number');
      }
      if (phone !== tenant.phone) {
        const dup = await Tenant.findOne({ phone, status: 'active', _id: { $ne: tenant._id } });
        if (dup) {
          res.status(409);
          throw new Error(`Phone ${phone} already belongs to ${dup.tenantCode}`);
        }
        tenant.phone = phone;
        changes.push('phone');
      }
    }

    if (req.body.waterEnabled !== undefined) {
      tenant.waterEnabled = Boolean(req.body.waterEnabled);
      changes.push('water');
    }
    if (req.body.waterCharge !== undefined) {
      tenant.waterCharge = Number(req.body.waterCharge);
      changes.push('water charge');
    }
    if (req.body.dueDay !== undefined) {
      const day = Number(req.body.dueDay);
      if (day < 1 || day > 32) {
        res.status(400);
        throw new Error('Due day must be between 1 and 32');
      }
      tenant.dueDay = day;
      changes.push('due day');
    }
    if (req.body.leaseEndBs !== undefined) {
      if (req.body.leaseEndBs && !isValidBsString(req.body.leaseEndBs)) {
        res.status(400);
        throw new Error('Invalid lease end date');
      }
      if (req.body.leaseEndBs && req.body.leaseEndBs < tenant.leaseStartBs) {
        res.status(400);
        throw new Error('Lease end cannot be before the lease start');
      }
      tenant.leaseEndBs = req.body.leaseEndBs || '';
      tenant.leaseEndAd = req.body.leaseEndBs ? bsToUtcDate(req.body.leaseEndBs) : null;
      changes.push('lease end');
    }

    if (req.body.room && String(req.body.room) !== String(tenant.room)) {
      const newRoom = await Room.findById(req.body.room);
      if (!newRoom) {
        res.status(404);
        throw new Error('New room not found');
      }
      if (newRoom.status === 'occupied') {
        res.status(409);
        throw new Error('Selected room is already occupied');
      }
      const oldRoom = await Room.findById(tenant.room);
      if (oldRoom) await Room.updateOne({ _id: oldRoom._id }, { status: 'vacant' });
      newRoom.status = 'occupied';
      await newRoom.save();
      tenant.room = newRoom._id;
      tenant.property = newRoom.property;
      changes.push('room');
    }

    if (req.body.status && req.body.status !== tenant.status) {
      if (req.body.status === 'moved-out') {
        const movedOutBs = req.body.movedOutBs || todayBs();
        if (!isValidBsString(movedOutBs)) {
          res.status(400);
          throw new Error('Invalid move-out date');
        }
        tenant.status = 'moved-out';
        tenant.movedOutBs = movedOutBs;
        tenant.movedOutAd = bsToUtcDate(movedOutBs);
        tenant.movedOutReason = req.body.movedOutReason || '';
        await Room.updateOne({ _id: tenant.room }, { status: 'vacant' });
        changes.push('moved out');
      } else if (req.body.status === 'active') {
        const room = await Room.findById(tenant.room);
        if (!room || room.status === 'occupied') {
          res.status(409);
          throw new Error('Cannot reactivate: the room is not available');
        }
        tenant.status = 'active';
        tenant.movedOutBs = '';
        tenant.movedOutAd = null;
        await Room.updateOne({ _id: tenant.room }, { status: 'occupied' });
        changes.push('reactivated');
      } else {
        tenant.status = req.body.status;
        changes.push('status');
      }
    }

    // Keep the cached current rent in step with the compounding engine.
    tenant.monthlyRent = rentForPeriod(tenant, currentPeriod(), settings).rent;
    await tenant.save();
    await sweepOverdue();

    if (changes.length) {
      await writeAutomationLog({
        operation: 'Tenant Update',
        status: 'success',
        notes: `${tenant.tenantCode} ${tenant.name}: ${changes.join(', ')}`,
        user: req.user,
      });
    }
    res.json(tenant);
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const tenant = await Tenant.findById(req.params.id);
    if (!tenant) {
      res.status(404);
      throw new Error('Tenant not found');
    }
    const [ledgerCount, paymentCount] = await Promise.all([
      RentLedger.countDocuments({ tenant: tenant._id }),
      Payment.countDocuments({ tenant: tenant._id }),
    ]);
    if (ledgerCount > 0 || paymentCount > 0) {
      res.status(400);
      throw new Error('Financial history exists. Mark the tenant as moved out instead of deleting.');
    }
    await Room.updateOne({ _id: tenant.room }, { status: 'vacant' });
    await RentHistory.deleteMany({ tenant: tenant._id });
    await tenant.deleteOne();
    await writeAutomationLog({
      operation: 'Tenant Removal',
      status: 'success',
      notes: `${tenant.tenantCode} ${tenant.name} removed (no financial records existed)`,
      user: req.user,
    });
    res.json({ message: 'Tenant removed' });
  })
);

/** GET /api/tenants/:id/ledger-summary — B/F, billed, verified paid, pending, C/F. */
router.get(
  '/:id/ledger-summary',
  asyncHandler(async (req, res) => {
    const Tenant = (await import('../models/Tenant.js')).default;
    const exists = await Tenant.findById(req.params.id).lean();
    if (!exists) {
      res.status(404);
      throw new Error('Tenant not found');
    }
    const statement = await getTenantStatement(req.params.id, {
      fromPeriod: req.query.from || undefined,
      toPeriod: req.query.to || undefined,
    });
    res.json(statement);
  })
);

export default router;
