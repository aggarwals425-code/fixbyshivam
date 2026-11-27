import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'shop_settings', unique: true },
    shopName: { type: String, required: true, default: 'Shivam Mobile Solutions' },
    tagline: { type: String, default: 'Mobile Accessories & Repair Studio' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    address: { type: String, default: '' },
    gstin: { type: String, default: '' },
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
