import express from 'express';
import Invoice from '../models/Invoice.js';
import Payment from '../models/Payment.js';
import Sale from '../models/Sale.js';
import Repair from '../models/Repair.js';
import { protect } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { getOrCreateSettings } from './settingsRoutes.js';
import { computeTotals, computePaymentState } from '../utils/billing.js';
import { buildTokenSearchFilter } from '../utils/search.js';

const router = express.Router();

router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const { search = '', invoiceType = '', paymentStatus = '' } = req.query;
    const filter = {};

    const searchFilter = buildTokenSearchFilter(search, [
      'invoiceNumber',
      'customerPhone',
      'customerName',
      'referenceCode',
      'items.title',
      'items.description',
      'notes',
    ]);
    if (searchFilter) {
      Object.assign(filter, searchFilter);
    }

    if (invoiceType && invoiceType !== 'All') {
      filter.invoiceType = invoiceType;
    }

    if (paymentStatus && paymentStatus !== 'All') {
      filter.paymentStatus = paymentStatus;
    }

    const invoices = await Invoice.find(filter).sort({ invoiceDate: -1, createdAt: -1 }).lean();
    res.json(invoices);
  })
);

router.get(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const invoice = await Invoice.findById(req.params.id).lean();
    if (!invoice) {
      throw new AppError('Invoice not found', 404);
    }

    const [payments, settings] = await Promise.all([
      Payment.find({ invoice: invoice._id }).sort({ paymentDate: -1, createdAt: -1 }).lean(),
      getOrCreateSettings(),
    ]);

    res.json({ invoice, payments, settings });
  })
);

router.put(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      throw new AppError('Invoice not found', 404);
    }

    const { discount, gstRate, notes } = req.body;
    const totals = computeTotals({
      subtotal: invoice.subtotal,
      discount: discount !== undefined ? discount : invoice.discount,
      gstRate: gstRate !== undefined ? gstRate : invoice.gstRate,
    });

    if (totals.totalAmount + 0.01 < invoice.paidAmount) {
      throw new AppError('Grand total cannot be less than already paid amount', 400);
    }

    const payState = computePaymentState(totals.totalAmount, invoice.paidAmount);
    invoice.discount = totals.discount;
    invoice.gstRate = totals.gstRate;
    invoice.gstAmount = totals.gstAmount;
    invoice.grandTotal = totals.totalAmount;
    invoice.remainingBalance = payState.remainingAmount;
    invoice.paymentStatus = payState.paymentStatus;
    if (notes !== undefined) invoice.notes = String(notes).trim();
    await invoice.save();

    if (invoice.referenceModel === 'Sale') {
      await Sale.findByIdAndUpdate(invoice.referenceId, {
        $set: {
          discount: totals.discount,
          gstRate: totals.gstRate,
          gstAmount: totals.gstAmount,
          totalAmount: totals.totalAmount,
          remainingAmount: payState.remainingAmount,
          paymentStatus: payState.paymentStatus,
        },
      });
    } else if (invoice.referenceModel === 'Repair') {
      await Repair.findByIdAndUpdate(invoice.referenceId, {
        $set: {
          discount: totals.discount,
          gstRate: totals.gstRate,
          gstAmount: totals.gstAmount,
          totalAmount: totals.totalAmount,
          remainingPayment: payState.remainingAmount,
          paymentStatus: payState.paymentStatus,
        },
      });
    }

    res.json(invoice);
  })
);

export default router;
