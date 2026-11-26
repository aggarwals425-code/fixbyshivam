import express from 'express';
import Invoice from '../models/Invoice.js';
import Payment from '../models/Payment.js';
import Sale from '../models/Sale.js';
import Repair from '../models/Repair.js';
import { getNextCode } from '../models/Counter.js';
import { protect } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { computePaymentState, round2 } from '../utils/billing.js';

const router = express.Router();

router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const { search = '', paymentMethod = '', invoiceType = '' } = req.query;
    const filter = {};

    if (search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { paymentId: regex },
        { invoiceNumber: regex },
        { referenceCode: regex },
        { customerName: regex },
        { customerPhone: regex },
        { referenceNo: regex },
      ];
    }

    if (paymentMethod && paymentMethod !== 'All') {
      filter.paymentMethod = paymentMethod;
    }

    if (invoiceType && invoiceType !== 'All') {
      filter.invoiceType = invoiceType;
    }

    const payments = await Payment.find(filter).sort({ paymentDate: -1, createdAt: -1 }).lean();
    res.json(payments);
  })
);

router.post(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const {
      invoiceId,
      amount,
      paymentMethod = 'Cash',
      paymentDate,
      referenceNo = '',
      idempotencyKey,
      notes = '',
    } = req.body;

    if (!invoiceId || amount === undefined) {
      throw new AppError('Invoice and payment amount are required', 400);
    }

    const payAmount = round2(Number(amount));
    if (Number.isNaN(payAmount) || payAmount <= 0) {
      throw new AppError('Payment amount must be greater than zero', 400);
    }

    if (idempotencyKey) {
      const existingPayment = await Payment.findOne({ idempotencyKey }).lean();
      if (existingPayment) {
        throw new AppError('Duplicate payment submission prevented', 409);
      }
    }

    const invoice = await Invoice.findById(invoiceId);
    if (!invoice) {
      throw new AppError('Invoice not found', 404);
    }

    if (invoice.remainingBalance <= 0.01) {
      throw new AppError('This invoice is already fully paid', 400);
    }

    if (payAmount > invoice.remainingBalance + 0.01) {
      throw new AppError(
        `Payment amount (₹${payAmount}) exceeds remaining balance (₹${invoice.remainingBalance})`,
        400
      );
    }

    const newPaid = round2(invoice.paidAmount + payAmount);
    const payState = computePaymentState(invoice.grandTotal, newPaid);
    const paymentId = await getNextCode('payment', 'PAY', { startAt: 1000, pad: 4 });

    const payment = await Payment.create({
      paymentId,
      invoice: invoice._id,
      invoiceNumber: invoice.invoiceNumber,
      invoiceType: invoice.invoiceType,
      referenceCode: invoice.referenceCode,
      customer: invoice.customer,
      customerName: invoice.customerName,
      customerPhone: invoice.customerPhone,
      amount: payAmount,
      paymentMethod,
      paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
      referenceNo: String(referenceNo || '').trim(),
      ...(idempotencyKey ? { idempotencyKey: String(idempotencyKey) } : {}),
      notes: String(notes || '').trim(),
    });

    invoice.paidAmount = payState.paidAmount;
    invoice.remainingBalance = payState.remainingAmount;
    invoice.paymentStatus = payState.paymentStatus;
    await invoice.save();

    if (invoice.referenceModel === 'Sale') {
      await Sale.findByIdAndUpdate(invoice.referenceId, {
        $set: {
          paidAmount: payState.paidAmount,
          remainingAmount: payState.remainingAmount,
          paymentStatus: payState.paymentStatus,
        },
      });
    } else if (invoice.referenceModel === 'Repair') {
      await Repair.findByIdAndUpdate(invoice.referenceId, {
        $set: {
          paidAmount: payState.paidAmount,
          remainingPayment: payState.remainingAmount,
          paymentStatus: payState.paymentStatus,
        },
      });
    }

    res.status(201).json({ payment, invoice });
  })
);

export default router;
