import mongoose from 'mongoose';

export const PRODUCT_CATEGORIES = [
  'Cases & Covers',
  'Chargers & Cables',
  'Earphones & Audio',
  'Screen Protectors',
  'Power Banks',
  'Batteries & Spare Parts',
  'Smartwatches & Wearables',
  'Storage & Adapters',
  'Other',
];

const productSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true, index: true },
    category: {
      type: String,
      required: true,
      enum: PRODUCT_CATEGORIES,
      default: 'Other',
    },
    brand: { type: String, required: true, trim: true },
    model: { type: String, trim: true, default: '' },
    purchasePrice: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    stockQuantity: { type: Number, required: true, min: 0, default: 0 },
    lowStockThreshold: { type: Number, min: 0, default: 5 },
    description: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('Product', productSchema);
