import express from 'express';
import crypto from 'crypto';
import Settings from '../models/Settings.js';
import { writeAutomationLog } from '../services/logService.js';
import { generateMonthlyRent, isBillablePeriod, lastCompletedPeriod, sweepOverdue } from '../services/rentEngine.js';
import { periodLabel, parsePeriod } from '../utils/bsHelpers.js';

const router = express.Router();

function safeEquals(a, b) {
  const left = Buffer.from(String(a || ''));
  const right = Buffer.from(String(b || ''));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

/**
 * Free cron services (cron-job.org / GitHub Actions) call this monthly:
 *   POST /api/cron/generate-monthly
 *   Header: x-cron-secret: <CRON_SECRET>
 */
router.post(
  '/generate-monthly',
  asyncHandler(async (req, res) => {
    const secret = process.env.CRON_SECRET;
    if (!secret) {
      res.status(503);
      throw new Error('CRON_SECRET is not configured on the server');
    }
    const provided = req.headers['x-cron-secret'] || req.headers['X-Cron-Secret'];
    if (!safeEquals(provided, secret)) {
      res.status(401);
      throw new Error('Invalid cron secret');
    }
    const period = String(req.body?.period || req.query.period || lastCompletedPeriod());
    if (!parsePeriod(period)) {
      res.status(400);
      throw new Error('Invalid BS month, expected YYYY-MM');
    }
    if (!isBillablePeriod(period)) {
      res.status(400);
      throw new Error('Only a fully ended BS month can be billed. The current month is still running.');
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
        notes: `Cron run for ${periodLabel(period).en}: ${result.generated} generated, ${result.skipped} skipped`,
        userName: 'Cron',
      });
      res.json(result);
    } catch (err) {
      await writeAutomationLog({
        operation: 'Monthly Rent Generation',
        status: 'failed',
        errorDetails: err.message,
        notes: `Cron run failed for ${period}`,
        userName: 'Cron',
      });
      throw err;
    }
  })
);

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export default router;
