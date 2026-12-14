import express from 'express';
import Property from '../models/Property.js';
import Room from '../models/Room.js';
import Settings from '../models/Settings.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = express.Router();

/**
 * Public landing-page data. No tenant names, payments or rent amounts are
 * exposed — only what a visitor may see.
 * GET /api/public/site
 */
router.get(
  '/site',
  asyncHandler(async (req, res) => {
    const [settings, properties, roomStats] = await Promise.all([
      Settings.getSingleton(),
      Property.find({ status: 'active' })
        .select('name address city type description amenities imageUrl floors')
        .sort({ createdAt: 1 })
        .lean(),
      Room.aggregate([
        {
          $group: {
            _id: '$property',
            totalRooms: { $sum: 1 },
            availableRooms: { $sum: { $cond: [{ $eq: ['$status', 'vacant'] }, 1, 0] } },
            facilities: { $push: '$facilities' },
          },
        },
      ]),
    ]);

    const statsMap = Object.fromEntries(roomStats.map((r) => [String(r._id), r]));
    const listings = properties.map((property) => {
      const stats = statsMap[String(property._id)];
      const roomFacilities = (stats?.facilities || []).flat().filter(Boolean);
      const amenities = [...new Set([...(property.amenities || []), ...roomFacilities])].slice(0, 12);
      return {
        id: property._id,
        name: property.name,
        address: property.address,
        city: property.city,
        type: property.type,
        description: property.description || '',
        imageUrl: property.imageUrl || '',
        amenities,
        totalRooms: stats?.totalRooms || 0,
        availableRooms: stats?.availableRooms || 0,
      };
    });

    res.json({
      owner: {
        name: settings.orgName,
        phone: settings.orgPhone,
        email: settings.orgEmail,
        whatsapp: settings.whatsappNumber,
        viber: settings.viberNumber,
        address: settings.orgAddress,
        tagline: settings.siteTagline,
      },
      properties: listings,
      generatedAt: new Date().toISOString(),
    });
  })
);

export default router;
