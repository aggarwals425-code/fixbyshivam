import mongoose from 'mongoose';

const saleItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: false },
    isCustom: { type: Boolean, default: false },
    productId: { type: String, required: true },
    productName: { type: String, required: true, trim: true },
    brand: { type: String, trim: true, default: '' },
    model: { type: String, trim: true, default: '' },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    purchasePrice: { type: Number, default: 0, min: 0 },
    totalPrice: { type: Number, required: true, min: 0 },
    warranty: { type: Boolean, default: false },
    warrantyDuration: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const saleSchema = new mongoose.Schema(
  {
    saleId: { type: String, required: true, unique: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    customerCode: { type: String, required: true },
    customerName: { type: String, required: true },
    customerPhone: { type: String, required: true },
    saleDate: { type: Date, required: true, default: Date.now },
    items: {
      type: [saleItemSchema],
      validate: [(arr) => Array.isArray(arr) && arr.length > 0, 'At least one product item is required'],
    },
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    gstRate: { type: Number, default: 0, min: 0 },
    gstAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    remainingAmount: { type: Number, default: 0, min: 0 },
    paymentStatus: { type: String, enum: ['Paid', 'Partial', 'Unpaid'], required: true },
    paymentMethod: { type: String, enum: ['Cash', 'UPI', 'Card'], required: true, default: 'Cash' },
    invoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice' },
    invoiceNumber: { type: String, unique: true, sparse: true },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('Sale', saleSchema);
