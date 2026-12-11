import express from 'express';
import RentHistory from '../models/RentHistory.js';
import Tenant from '../models/Tenant.js';
import Settings from '../models/Settings.js';
import { protect } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { incrementSchedule } from '../services/rentEngine.js';

const router = express.Router();
router.use(protect);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const settings = await Settings.getSingleton();
    const filter = {};
    if (req.query.tenant) filter.tenant = req.query.tenant;
    if (req.query.search) {
      const rx = new RegExp(String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ tenantName: rx }, { tenantCode: rx }];
    }
    const history = await RentHistory.find(filter)
      .populate('tenant', 'name phone status monthlyRent')
      .sort({ effectiveBs: -1 })
      .lean();

    const activeTenants = await Tenant.find({ status: 'active' })
      .populate('property', 'name')
      .populate('room', 'roomNumber')
      .lean();
    const upcoming = activeTenants
      .map((tenant) => {
        const schedule = incrementSchedule(tenant, settings);
        if (!schedule.next) return null;
        return {
          tenantId: tenant._id,
          tenantCode: tenant.tenantCode,
          tenantName: tenant.name,
          propertyName: tenant.property?.name || '',
          roomNumber: tenant.room?.roomNumber || '',
          monthlyRent: tenant.monthlyRent,
          effectiveBs: schedule.next.effectiveBs,
          effectiveAd: schedule.next.effectiveAd,
          nextRent: Math.round(
            Number(tenant.originalRent) *
              Math.pow(1 + settings.rentIncrementPercent / 100, schedule.next.incrementNumber)
          ),
          completed: schedule.completed,
        };
      })
      .filter(Boolean)
      .sort((a, b) => String(a.effectiveBs).localeCompare(String(b.effectiveBs)));

    res.json({
      history,
      upcoming,
      count: history.length,
      settings: {
        percent: settings.rentIncrementPercent,
        cycleMonths: settings.incrementCycleMonths,
      },
    });
  })
);

export default router;
