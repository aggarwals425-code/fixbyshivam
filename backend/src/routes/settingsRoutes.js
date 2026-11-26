import express from 'express';
import Settings from '../models/Settings.js';
import { protect } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = express.Router();

export async function getOrCreateSettings() {
  let settings = await Settings.findOne({ key: 'shop_settings' });
  if (!settings) {
    settings = await Settings.create({ key: 'shop_settings' });
  }
  return settings;
}

router.get(
  '/',
  protect,
  asyncHandler(async (_req, res) => {
    const settings = await getOrCreateSettings();
    res.json(settings);
  })
);

router.put(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const allowed = [
      'shopName',
      'tagline',
      'phone',
      'email',
      'address',
      'gstin',
      'defaultGstRate',
      'lowStockThreshold',
      'currencySymbol',
      'logoDataUrl',
      'invoiceTerms',
    ];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    const settings = await Settings.findOneAndUpdate(
      { key: 'shop_settings' },
      { $set: updates },
      { new: true, upsert: true, runValidators: true }
    );
    res.json(settings);
  })
);

export default router;
