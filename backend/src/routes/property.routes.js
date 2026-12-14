import express from 'express';
import Property from '../models/Property.js';
import Room from '../models/Room.js';
import Tenant from '../models/Tenant.js';
import { protect } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { writeAutomationLog } from '../services/logService.js';
import { nextPropertyCode } from '../services/sequence.js';

const router = express.Router();
router.use(protect);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const properties = await Property.find().sort({ createdAt: -1 }).lean();
    const roomStats = await Room.aggregate([
      {
        $group: {
          _id: '$property',
          rooms: { $sum: 1 },
          occupied: { $sum: { $cond: [{ $eq: ['$status', 'occupied'] }, 1, 0] } },
          vacant: { $sum: { $cond: [{ $eq: ['$status', 'vacant'] }, 1, 0] } },
          monthlyRent: { $sum: { $cond: [{ $eq: ['$status', 'occupied'] }, '$rentAmount', 0] } },
        },
      },
    ]);
    const tenantStats = await Tenant.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: '$property', tenants: { $sum: 1 } } },
    ]);
    const roomMap = Object.fromEntries(roomStats.map((r) => [String(r._id), r]));
    const tenantMap = Object.fromEntries(tenantStats.map((t) => [String(t._id), t.tenants]));
    res.json(
      properties.map((p) => ({
        ...p,
        rooms: roomMap[p._id]?.rooms || 0,
        occupied: roomMap[p._id]?.occupied || 0,
        vacant: roomMap[p._id]?.vacant || 0,
        monthlyRent: roomMap[p._id]?.monthlyRent || 0,
        tenants: tenantMap[p._id] || 0,
      }))
    );
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const property = await Property.findById(req.params.id);
    if (!property) {
      res.status(404);
      throw new Error('Property not found');
    }
    const rooms = await Room.find({ property: property._id }).sort({ floor: 1, roomNumber: 1 });
    res.json({ ...property.toObject(), rooms });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { name, address, city, type, floors, ownerName, ownerPhone, description, amenities, imageUrl, notes } = req.body;
    if (!name || !address) {
      res.status(400);
      throw new Error('Property name and address are required');
    }
    const property = await Property.create({
      propertyCode: await nextPropertyCode(),
      name: name.trim(),
      address,
      city,
      type,
      floors,
      ownerName,
      ownerPhone,
      description,
      amenities: Array.isArray(amenities) ? amenities : [],
      imageUrl,
      notes,
      createdBy: req.user._id,
    });
    await writeAutomationLog({
      operation: 'Property Created',
      status: 'success',
      recordsGenerated: 1,
      notes: `${property.name}, ${property.city}`,
      user: req.user,
    });
    res.status(201).json(property);
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const property = await Property.findById(req.params.id);
    if (!property) {
      res.status(404);
      throw new Error('Property not found');
    }
    ['name', 'address', 'city', 'type', 'floors', 'ownerName', 'ownerPhone', 'description', 'amenities', 'imageUrl', 'notes', 'status'].forEach((field) => {
      if (req.body[field] !== undefined) property[field] = req.body[field];
    });
    await property.save();
    await writeAutomationLog({
      operation: 'Property Updated',
      status: 'success',
      notes: property.name,
      user: req.user,
    });
    res.json(property);
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const property = await Property.findById(req.params.id);
    if (!property) {
      res.status(404);
      throw new Error('Property not found');
    }
    const [rooms, tenants] = await Promise.all([
      Room.countDocuments({ property: property._id }),
      Tenant.countDocuments({ property: property._id, status: 'active' }),
    ]);
    if (rooms > 0 || tenants > 0) {
      res.status(400);
      throw new Error('Remove the rooms and active tenants of this property first');
    }
    await property.deleteOne();
    await writeAutomationLog({
      operation: 'Property Deleted',
      status: 'success',
      notes: property.name,
      user: req.user,
    });
    res.json({ message: 'Property deleted' });
  })
);

export default router;
