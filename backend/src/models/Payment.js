import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    paymentId: { type: String, required: true, unique: true, index: true },
    invoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
    invoiceNumber: { type: String, required: true, index: true },
    invoiceType: { type: String, enum: ['Product Sale', 'Mobile Repair'], required: true },
    referenceCode: { type: String, required: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    customerName: { type: String, required: true },
    customerPhone: { type: String, required: true },
    amount: { type: Number, required: true, min: 0.01 },
    paymentMethod: { type: String, enum: ['Cash', 'UPI', 'Card'], required: true },
    paymentDate: { type: Date, required: true, default: Date.now },
    referenceNo: { type: String, trim: true, default: '' },
    idempotencyKey: { type: String, unique: true, sparse: true },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('Payment', paymentSchema);
