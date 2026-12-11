import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { getRateHistory, getTodayRates } from '../services/ratesService.js';

const router = Router();
router.use(protect);

/** GET /api/rates/today — cached gold (per tola) and EUR→NPR rates. */
router.get('/today', async (req, res) => {
  res.json(await getTodayRates());
});

/** GET /api/rates/history?days=30 — daily snapshots for the topbar trend. */
router.get('/history', async (req, res) => {
  const requested = Number(req.query.days);
  const days = Number.isFinite(requested) ? Math.min(Math.max(Math.round(requested), 2), 120) : 30;
  const points = await getRateHistory(days);
  res.json({ days, points });
});

export default router;
