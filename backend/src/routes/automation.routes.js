import express from 'express';
import AutomationLog from '../models/AutomationLog.js';
import { protect } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = express.Router();
router.use(protect);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const page = Math.max(Number(req.query.page) || 1, 1);
    const filter = {};
    if (req.query.operation && req.query.operation !== 'all') filter.operation = req.query.operation;
    if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
    if (req.query.search) {
      const rx = new RegExp(String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ notes: rx }, { logId: rx }, { userName: rx }];
    }
    const [logs, total, operations] = await Promise.all([
      AutomationLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      AutomationLog.countDocuments(filter),
      AutomationLog.distinct('operation'),
    ]);
    res.json({ logs, total, page, pages: Math.ceil(total / limit) || 1, operations: operations.sort() });
  })
);

export default router;
