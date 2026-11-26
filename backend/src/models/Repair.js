import mongoose from 'mongoose';

export const REPAIR_STATUSES = [
  'Received',
  'Diagnosing',
  'In Progress',
  'Waiting for Parts',
  'Completed',
  'Delivered',
];

const repairSchema = new mongoose.Schema(
  {
    repairId: { type: String, required: true, unique: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    customerCode: { type: String, required: true },
    customerName: { type: String, required: true },
    customerPhone: { type: String, required: true },
    repairDate: { type: Date, required: true, default: Date.now },
    mobileBrand: { type: String, required: true, trim: true },
    mobileModel: { type: String, required: true, trim: true },
    imeiNumber: { type: String, trim: true, default: '' },
    problemDescription: { type: String, required: true, trim: true },
    serviceDetails: { type: String, trim: true, default: '' },
    partsUsed: { type: String, trim: true, default: '' },
    repairCharges: { type: Number, required: true, min: 0, default: 0 },
    partsCost: { type: Number, required: true, min: 0, default: 0 },
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    gstRate: { type: Number, default: 0, min: 0 },
    gstAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    advancePayment: { type: Number, default: 0, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    remainingPayment: { type: Number, default: 0, min: 0 },
    paymentStatus: { type: String, enum: ['Paid', 'Partial', 'Unpaid'], default: 'Unpaid' },
    paymentMethod: { type: String, enum: ['Cash', 'UPI', 'Card'], default: 'Cash' },
    expectedDeliveryDate: { type: Date },
    status: { type: String, enum: REPAIR_STATUSES, default: 'Received' },
    warranty: { type: Boolean, default: false },
    warrantyDuration: { type: String, trim: true, default: '' },
    invoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice' },
    invoiceNumber: { type: String, unique: true, sparse: true },
  },
  { timestamps: true }
);

export default mongoose.model('Repair', repairSchema);
