import mongoose from 'mongoose';

const invoiceItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, default: '' },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    totalPrice: { type: Number, required: true, min: 0 },
    warranty: { type: Boolean, default: false },
    warrantyDuration: { type: String, default: '' },
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, index: true },
    invoiceType: { type: String, enum: ['Product Sale', 'Mobile Repair'], required: true },
    referenceModel: { type: String, enum: ['Sale', 'Repair'], required: true },
    referenceId: { type: mongoose.Schema.Types.ObjectId, required: true, refPath: 'referenceModel' },
    referenceCode: { type: String, required: true },
    invoiceDate: { type: Date, required: true, default: Date.now },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    customerCode: { type: String, required: true },
    customerName: { type: String, required: true },
    customerPhone: { type: String, required: true, index: true },
    customerEmail: { type: String, default: '' },
    customerAddress: { type: String, default: '' },
    items: [invoiceItemSchema],
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    gstRate: { type: Number, default: 0, min: 0 },
    gstAmount: { type: Number, default: 0, min: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    remainingBalance: { type: Number, default: 0, min: 0 },
    paymentStatus: { type: String, enum: ['Paid', 'Partial', 'Unpaid'], required: true },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('Invoice', invoiceSchema);
