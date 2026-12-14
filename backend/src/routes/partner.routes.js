import express from 'express';
import Partner from '../models/Partner.js';
import PartnerPayout from '../models/PartnerPayout.js';
import { protect, adminOnly } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { writeAutomationLog } from '../services/logService.js';

const router = express.Router();
router.use(protect, adminOnly);

function parseShare(value) {
  if (value === undefined || value === null || value === '') return 0;
  const share = Number(value);
  if (!Number.isFinite(share) || share < 0 || share > 100) {
    throw new Error('Share percentage must be between 0 and 100');
  }
  return share;
}

function cleanPartnerFields(body) {
  return {
    name: String(body.name || '').trim(),
    phone: String(body.phone || '').trim(),
    email: String(body.email || '').trim().toLowerCase(),
    sharePercentage: parseShare(body.sharePercentage),
    notes: String(body.notes || '').trim(),
  };
}

/** GET /api/partners — profiles plus running payout totals. */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const partners = await Partner.find().sort({ createdAt: 1 }).lean();
    const totals = await PartnerPayout.aggregate([
      {
        $group: {
          _id: '$partner',
          totalPaid: { $sum: '$amount' },
          payouts: { $sum: 1 },
          lastPaidAd: { $max: '$paymentDateAd' },
        },
      },
    ]);
    const totalMap = Object.fromEntries(totals.map((t) => [String(t._id), t]));
    const rows = partners.map((p) => {
      const t = totalMap[String(p._id)];
      return {
        ...p,
        totalPaid: t?.totalPaid || 0,
        payoutCount: t?.payouts || 0,
        lastPaidAd: t?.lastPaidAd || null,
      };
    });
    res.json({
      partners: rows,
      summary: {
        totalPaid: rows.reduce((sum, p) => sum + Number(p.totalPaid), 0),
        partnerCount: rows.length,
        activeCount: rows.filter((p) => p.isActive).length,
      },
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const fields = cleanPartnerFields(req.body);
    if (!fields.name) {
      res.status(400);
      throw new Error('Partner name is required');
    }
    const partner = await Partner.create({ ...fields, createdBy: req.user._id });
    await writeAutomationLog({
      operation: 'Partner Created',
      status: 'success',
      recordsGenerated: 1,
      notes: partner.name,
      user: req.user,
    });
    res.status(201).json(partner);
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const partner = await Partner.findById(req.params.id);
    if (!partner) {
      res.status(404);
      throw new Error('Partner not found');
    }
    const fields = cleanPartnerFields({ ...partner.toObject(), ...req.body });
    if (!fields.name) {
      res.status(400);
      throw new Error('Partner name is required');
    }
    Object.assign(partner, fields);
    if (req.body.isActive !== undefined) partner.isActive = Boolean(req.body.isActive);
    await partner.save();
    await writeAutomationLog({
      operation: 'Partner Updated',
      status: 'success',
      notes: partner.name,
      user: req.user,
    });
    res.json(partner);
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const partner = await Partner.findById(req.params.id);
    if (!partner) {
      res.status(404);
      throw new Error('Partner not found');
    }
    const payoutCount = await PartnerPayout.countDocuments({ partner: partner._id });
    if (payoutCount > 0) {
      res.status(400);
      throw new Error('This partner has payouts. Mark the profile inactive instead of deleting it.');
    }
    await partner.deleteOne();
    await writeAutomationLog({
      operation: 'Partner Deleted',
      status: 'success',
      notes: partner.name,
      user: req.user,
    });
    res.json({ message: 'Partner deleted' });
  })
);

export default router;
