import express from 'express';
import Partner from '../models/Partner.js';
import PartnerPayout from '../models/PartnerPayout.js';
import { protect, adminOnly } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { writeAutomationLog } from '../services/logService.js';
import { isValidBsString, bsToUtcDate, todayBs } from '../utils/bsHelpers.js';

const router = express.Router();
router.use(protect, adminOnly);

const PAYMENT_METHODS = ['cash', 'esewa', 'khalti', 'bank', 'other'];

/** GET /api/partner-payouts?partnerId=&from=YYYY-MM-DD&to=YYYY-MM-DD */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.partnerId) filter.partner = req.query.partnerId;
    if (req.query.from || req.query.to) {
      filter.paymentDateBs = {};
      if (req.query.from) filter.paymentDateBs.$gte = String(req.query.from);
      if (req.query.to) filter.paymentDateBs.$lte = String(req.query.to);
    }
    const payouts = await PartnerPayout.find(filter)
      .populate('partner', 'name phone isActive')
      .sort({ paymentDateBs: -1, createdAt: -1 })
      .lean();
    const rows = payouts.map((p) => ({
      ...p,
      partnerName: p.partner?.name || 'Removed partner',
      partnerPhone: p.partner?.phone || '',
    }));
    res.json({
      payouts: rows,
      total: rows.reduce((sum, p) => sum + Number(p.amount), 0),
      count: rows.length,
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { partnerId, amount, paymentDateBs, paymentMethod, referenceNote, forMonthYear } = req.body || {};
    const partner = await Partner.findById(partnerId);
    if (!partner) {
      res.status(404);
      throw new Error('Select a valid partner');
    }
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      res.status(400);
      throw new Error('Payout amount must be greater than zero');
    }
    const dateBs = paymentDateBs || todayBs();
    if (!isValidBsString(dateBs)) {
      res.status(400);
      throw new Error('Payment date must be a valid Bikram Sambat date');
    }
    if (paymentMethod && !PAYMENT_METHODS.includes(paymentMethod)) {
      res.status(400);
      throw new Error('Invalid payment method');
    }
    const payout = await PartnerPayout.create({
      partner: partner._id,
      amount: Math.round(value),
      paymentDateBs: dateBs,
      paymentDateAd: bsToUtcDate(dateBs),
      paymentMethod: paymentMethod || 'cash',
      referenceNote: String(referenceNote || '').trim(),
      forMonthYear: String(forMonthYear || '').trim(),
      recordedBy: req.user.name || '',
    });
    await writeAutomationLog({
      operation: 'Partner Payout',
      status: 'success',
      recordsGenerated: 1,
      notes: `${partner.name} — NPR ${payout.amount}`,
      user: req.user,
    });
    res.status(201).json({ ...payout.toObject(), partnerName: partner.name });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const payout = await PartnerPayout.findById(req.params.id);
    if (!payout) {
      res.status(404);
      throw new Error('Payout not found');
    }
    if (req.body.partnerId && String(req.body.partnerId) !== String(payout.partner)) {
      const partner = await Partner.findById(req.body.partnerId);
      if (!partner) {
        res.status(404);
        throw new Error('Select a valid partner');
      }
      payout.partner = partner._id;
    }
    if (req.body.amount !== undefined) {
      const value = Number(req.body.amount);
      if (!Number.isFinite(value) || value <= 0) {
        res.status(400);
        throw new Error('Payout amount must be greater than zero');
      }
      payout.amount = Math.round(value);
    }
    if (req.body.paymentDateBs !== undefined) {
      if (!isValidBsString(req.body.paymentDateBs)) {
        res.status(400);
        throw new Error('Payment date must be a valid Bikram Sambat date');
      }
      payout.paymentDateBs = req.body.paymentDateBs;
      payout.paymentDateAd = bsToUtcDate(req.body.paymentDateBs);
    }
    if (req.body.paymentMethod !== undefined) {
      if (!PAYMENT_METHODS.includes(req.body.paymentMethod)) {
        res.status(400);
        throw new Error('Invalid payment method');
      }
      payout.paymentMethod = req.body.paymentMethod;
    }
    if (req.body.referenceNote !== undefined) payout.referenceNote = String(req.body.referenceNote).trim();
    if (req.body.forMonthYear !== undefined) payout.forMonthYear = String(req.body.forMonthYear).trim();
    await payout.save();
    const partner = await Partner.findById(payout.partner).lean();
    res.json({ ...payout.toObject(), partnerName: partner?.name || '' });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const payout = await PartnerPayout.findById(req.params.id);
    if (!payout) {
      res.status(404);
      throw new Error('Payout not found');
    }
    await payout.deleteOne();
    await writeAutomationLog({
      operation: 'Partner Payout Deleted',
      status: 'success',
      notes: `NPR ${payout.amount} payout removed`,
      user: req.user,
    });
    res.json({ message: 'Payout deleted' });
  })
);

export default router;
