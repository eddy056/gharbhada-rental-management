import express from 'express';
import Document from '../models/Document.js';
import { protect } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { writeAutomationLog } from '../services/logService.js';

const router = express.Router();
router.use(protect);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.category && req.query.category !== 'all') filter.category = req.query.category;
    if (req.query.property) filter.property = req.query.property;
    if (req.query.tenant) filter.tenant = req.query.tenant;
    if (req.query.bsYear && req.query.bsYear !== 'all') filter.bsYear = req.query.bsYear;
    const documents = await Document.find(filter)
      .populate('property', 'name')
      .populate('tenant', 'name tenantCode')
      .sort({ createdAt: -1 })
      .lean();
    res.json(
      documents.map((d) => ({
        ...d,
        propertyName: d.property?.name || '',
        tenantName: d.tenant?.name || '',
      }))
    );
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { title, category, property, tenant, bsYear, url, notes } = req.body;
    if (!title || !url) {
      res.status(400);
      throw new Error('Document title and URL are required');
    }
    if (!/^https?:\/\//i.test(String(url))) {
      res.status(400);
      throw new Error('Document URL must start with http:// or https://');
    }
    const doc = await Document.create({
      title,
      category: category || 'other',
      property: property || null,
      tenant: tenant || null,
      bsYear: bsYear || '',
      url,
      notes: notes || '',
      uploadedBy: req.user?.name || '',
    });
    await writeAutomationLog({
      operation: 'Document Added',
      status: 'success',
      notes: `${doc.title} (${doc.category}) linked for ${bsYear || 'all years'}`,
      user: req.user,
    });
    res.status(201).json(doc);
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const doc = await Document.findById(req.params.id);
    if (!doc) {
      res.status(404);
      throw new Error('Document not found');
    }
    ['title', 'category', 'property', 'tenant', 'bsYear', 'url', 'notes'].forEach((field) => {
      if (req.body[field] !== undefined) doc[field] = req.body[field] || null;
    });
    await doc.save();
    res.json(doc);
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const doc = await Document.findById(req.params.id);
    if (!doc) {
      res.status(404);
      throw new Error('Document not found');
    }
    await doc.deleteOne();
    await writeAutomationLog({
      operation: 'Document Removed',
      status: 'success',
      notes: `${doc.title} link removed`,
      user: req.user,
    });
    res.json({ message: 'Document link removed' });
  })
);

export default router;
