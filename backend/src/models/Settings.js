import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'shop_settings', unique: true },
    shopName: { type: String, required: true, default: 'Shivam Mobile & Repair Hub' },
    tagline: { type: String, default: 'Genuine Accessories & Expert Smartphone Care' },
    phone: { type: String, default: '+91 98765 43210' },
    email: { type: String, default: 'billing@shivammobile.in' },
    address: { type: String, default: 'Shop 14, Tech Plaza, MG Road, Pune - 411001' },
    gstin: { type: String, default: '27AABCS1429B1Z5' },
    defaultGstRate: { type: Number, default: 18, min: 0, max: 28 },
    lowStockThreshold: { type: Number, default: 5, min: 1 },
    currencySymbol: { type: String, default: '₹' },
    logoDataUrl: { type: String, default: '' },
    invoiceTerms: {
      type: String,
      default:
        '1. Goods once sold will not be taken back unless defective.\n2. Warranty covers manufacturing defects only; physical or liquid damage is excluded.\n3. Repair warranty applies strictly to the replaced component.',
    },
  },
  { timestamps: true }
);

export default mongoose.model('Settings', settingsSchema);
