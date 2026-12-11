import express from 'express';
import Room from '../models/Room.js';
import Property from '../models/Property.js';
import Tenant from '../models/Tenant.js';
import RentLedger from '../models/RentLedger.js';
import { protect } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { writeAutomationLog } from '../services/logService.js';
import { nextRoomCode } from '../services/sequence.js';

const router = express.Router();
router.use(protect);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.property) filter.property = req.query.property;
    if (req.query.status) filter.status = req.query.status;
    const rooms = await Room.find(filter).populate('property', 'name city').sort({ createdAt: -1 }).lean();
    const tenants = await Tenant.find({ status: 'active', room: { $in: rooms.map((r) => r._id) } })
      .select('name phone room monthlyRent tenantCode')
      .lean();
    const byRoom = Object.fromEntries(tenants.map((t) => [String(t.room), t]));
    res.json(
      rooms.map((r) => ({
        ...r,
        propertyName: r.property?.name || '',
        tenant: byRoom[r._id] || null,
      }))
    );
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { property, roomNumber, floor, type, rentAmount, deposit, facilities, notes } = req.body;
    if (!property || !roomNumber || rentAmount === undefined) {
      res.status(400);
      throw new Error('Property, room number and rent amount are required');
    }
    const parent = await Property.findById(property);
    if (!parent) {
      res.status(404);
      throw new Error('Property not found');
    }
    const room = await Room.create({
      roomCode: await nextRoomCode(),
      property,
      roomNumber: String(roomNumber).trim(),
      floor: floor || 0,
      type,
      rentAmount,
      deposit: deposit || 0,
      facilities: facilities || [],
      notes,
    });
    await writeAutomationLog({
      operation: 'Room Created',
      status: 'success',
      recordsGenerated: 1,
      notes: `${parent.name} · room ${room.roomNumber}`,
      user: req.user,
    });
    res.status(201).json(room);
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const room = await Room.findById(req.params.id);
    if (!room) {
      res.status(404);
      throw new Error('Room not found');
    }
    if (req.body.status && req.body.status !== 'occupied' && room.status === 'occupied') {
      const activeTenant = await Tenant.findOne({ room: room._id, status: 'active' });
      if (activeTenant) {
        res.status(400);
        throw new Error('Room is occupied — move the tenant out first');
      }
    }
    ['roomNumber', 'floor', 'type', 'rentAmount', 'deposit', 'status', 'facilities', 'notes'].forEach((field) => {
      if (req.body[field] !== undefined) room[field] = req.body[field];
    });
    await room.save();
    await writeAutomationLog({
      operation: 'Room Updated',
      status: 'success',
      notes: `Room ${room.roomNumber}`,
      user: req.user,
    });
    res.json(room);
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const room = await Room.findById(req.params.id);
    if (!room) {
      res.status(404);
      throw new Error('Room not found');
    }
    const [active, ledgerCount] = await Promise.all([
      Tenant.countDocuments({ room: room._id, status: 'active' }),
      RentLedger.countDocuments({ room: room._id }),
    ]);
    if (active || ledgerCount) {
      res.status(400);
      throw new Error('This room has tenant or billing history and cannot be deleted');
    }
    await room.deleteOne();
    await writeAutomationLog({
      operation: 'Room Deleted',
      status: 'success',
      notes: `Room ${room.roomNumber}`,
      user: req.user,
    });
    res.json({ message: 'Room deleted' });
  })
);

export default router;
