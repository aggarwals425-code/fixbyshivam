import express from 'express';
import Repair, { REPAIR_STATUSES } from '../models/Repair.js';
import Invoice from '../models/Invoice.js';
import Payment from '../models/Payment.js';
import { getNextCode } from '../models/Counter.js';
import { protect } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { findOrCreateCustomer } from './customerRoutes.js';
import { computeTotals, computePaymentState, round2 } from '../utils/billing.js';
import { buildTokenSearchFilter } from '../utils/search.js';

const router = express.Router();

function buildRepairInvoiceItems(repair) {
  const details = [
    repair.serviceDetails || repair.problemDescription,
    repair.partsUsed ? `Parts Used: ${repair.partsUsed}` : '',
    repair.imeiNumber ? `IMEI: ${repair.imeiNumber}` : '',
  ]
    .filter(Boolean)
    .join(' • ');

  return [
    {
      title: `${repair.mobileBrand} ${repair.mobileModel} — Mobile Repair Service`,
      description: details,
      quantity: 1,
      unitPrice: repair.subtotal,
      totalPrice: repair.subtotal,
      warranty: repair.warranty,
      warrantyDuration: repair.warrantyDuration,
    },
  ];
}

router.get(
  '/meta/statuses',
  protect,
  asyncHandler(async (_req, res) => {
    res.json(REPAIR_STATUSES);
  })
);

router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const { search = '', status = '', paymentStatus = '' } = req.query;
    const filter = {};

    const searchFilter = buildTokenSearchFilter(search, [
      'repairId',
      'invoiceNumber',
      'customerName',
      'customerPhone',
      'mobileBrand',
      'mobileModel',
      'imeiNumber',
      'problemDescription',
      'partsUsed',
    ]);
    if (searchFilter) {
      Object.assign(filter, searchFilter);
    }

    if (status && status !== 'All') {
      filter.status = status;
    }

    if (paymentStatus && paymentStatus !== 'All') {
      filter.paymentStatus = paymentStatus;
    }

    const repairs = await Repair.find(filter).sort({ repairDate: -1, createdAt: -1 }).lean();
    res.json(repairs);
  })
);

router.get(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const repair = await Repair.findById(req.params.id).populate('invoice').lean();
    if (!repair) {
      throw new AppError('Repair order not found', 404);
    }
    const payments = repair.invoice
      ? await Payment.find({ invoice: repair.invoice._id }).sort({ paymentDate: -1 }).lean()
      : [];
    res.json({ repair, payments });
  })
);

router.post(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const {
      customerId,
      newCustomer,
      repairDate,
      mobileBrand,
      mobileModel,
      imeiNumber = '',
      problemDescription,
      serviceDetails = '',
      partsUsed = '',
      repairCharges = 0,
      partsCost = 0,
      discount = 0,
      gstRate = 0,
      advancePayment = 0,
      paymentMethod = 'Cash',
      expectedDeliveryDate,
      status = 'Received',
      warranty = false,
      warrantyDuration = '',
    } = req.body;

    if (!mobileBrand || !mobileModel || !problemDescription) {
      throw new AppError('Mobile brand, model, and problem description are required', 400);
    }

    const customer = await findOrCreateCustomer({ customerId, newCustomer });
    const singleAmount = req.body.repairAmount !== undefined ? Number(req.body.repairAmount) : undefined;
    const safeCharges = round2(
      Math.max(0, singleAmount !== undefined ? singleAmount : Number(repairCharges || 0))
    );
    const safePartsCost = singleAmount !== undefined ? 0 : round2(Math.max(0, Number(partsCost || 0)));
    const subtotal = round2(safeCharges + safePartsCost);
    const totals = computeTotals({ subtotal, discount, gstRate });

    const safeAdvance = round2(Math.max(0, Number(advancePayment || 0)));
    const payState = computePaymentState(totals.totalAmount, safeAdvance);

    const repairId = await getNextCode('repair', 'REP', { startAt: 1000, pad: 4 });
    const year = new Date().getFullYear();
    const invoiceNumber = await getNextCode('invoice', `INV-${year}`, { startAt: 0, pad: 4 });
    const finalDate = repairDate ? new Date(repairDate) : new Date();

    const repair = await Repair.create({
      repairId,
      customer: customer._id,
      customerCode: customer.customerId,
      customerName: customer.name,
      customerPhone: customer.phone,
      repairDate: finalDate,
      mobileBrand: String(mobileBrand).trim(),
      mobileModel: String(mobileModel).trim(),
      imeiNumber: String(imeiNumber || '').trim(),
      problemDescription: String(problemDescription).trim(),
      serviceDetails: String(serviceDetails || '').trim(),
      partsUsed: String(partsUsed || '').trim(),
      repairCharges: safeCharges,
      partsCost: safePartsCost,
      subtotal: totals.subtotal,
      discount: totals.discount,
      gstRate: totals.gstRate,
      gstAmount: totals.gstAmount,
      totalAmount: totals.totalAmount,
      advancePayment: payState.paidAmount,
      paidAmount: payState.paidAmount,
      remainingPayment: payState.remainingAmount,
      paymentStatus: payState.paymentStatus,
      paymentMethod,
      expectedDeliveryDate: expectedDeliveryDate ? new Date(expectedDeliveryDate) : undefined,
      status: REPAIR_STATUSES.includes(status) ? status : 'Received',
      warranty: Boolean(warranty),
      warrantyDuration: warranty ? String(warrantyDuration || '').trim() : '',
      invoiceNumber,
    });

    const invoice = await Invoice.create({
      invoiceNumber,
      invoiceType: 'Mobile Repair',
      referenceModel: 'Repair',
      referenceId: repair._id,
      referenceCode: repairId,
      invoiceDate: finalDate,
      customer: customer._id,
      customerCode: customer.customerId,
      customerName: customer.name,
      customerPhone: customer.phone,
      customerEmail: customer.email || '',
      customerAddress: customer.address || '',
      items: buildRepairInvoiceItems(repair),
      subtotal: totals.subtotal,
      discount: totals.discount,
      gstRate: totals.gstRate,
      gstAmount: totals.gstAmount,
      grandTotal: totals.totalAmount,
      paidAmount: payState.paidAmount,
      remainingBalance: payState.remainingAmount,
      paymentStatus: payState.paymentStatus,
      notes: `Device: ${repair.mobileBrand} ${repair.mobileModel}${repair.imeiNumber ? ` (IMEI: ${repair.imeiNumber})` : ''}`,
    });

    repair.invoice = invoice._id;
    await repair.save();

    if (payState.paidAmount > 0) {
      const paymentId = await getNextCode('payment', 'PAY', { startAt: 1000, pad: 4 });
      await Payment.create({
        paymentId,
        invoice: invoice._id,
        invoiceNumber,
        invoiceType: 'Mobile Repair',
        referenceCode: repairId,
        customer: customer._id,
        customerName: customer.name,
        customerPhone: customer.phone,
        amount: payState.paidAmount,
        paymentMethod,
        paymentDate: finalDate,
        notes: 'Repair advance payment',
      });
    }

    res.status(201).json({ repair, invoice });
  })
);

router.put(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const repair = await Repair.findById(req.params.id);
    if (!repair) {
      throw new AppError('Repair order not found', 404);
    }

    const {
      mobileBrand,
      mobileModel,
      imeiNumber,
      problemDescription,
      serviceDetails,
      partsUsed,
      repairCharges,
      partsCost,
      discount,
      gstRate,
      expectedDeliveryDate,
      status,
      warranty,
      warrantyDuration,
    } = req.body;

    if (mobileBrand !== undefined) repair.mobileBrand = String(mobileBrand).trim();
    if (mobileModel !== undefined) repair.mobileModel = String(mobileModel).trim();
    if (imeiNumber !== undefined) repair.imeiNumber = String(imeiNumber).trim();
    if (problemDescription !== undefined) repair.problemDescription = String(problemDescription).trim();
    if (serviceDetails !== undefined) repair.serviceDetails = String(serviceDetails).trim();
    if (partsUsed !== undefined) repair.partsUsed = String(partsUsed).trim();
    if (req.body.repairAmount !== undefined) {
      repair.repairCharges = round2(Math.max(0, Number(req.body.repairAmount)));
      repair.partsCost = 0;
    } else {
      if (repairCharges !== undefined) repair.repairCharges = round2(Math.max(0, Number(repairCharges)));
      if (partsCost !== undefined) repair.partsCost = round2(Math.max(0, Number(partsCost)));
    }
    if (expectedDeliveryDate !== undefined) {
      repair.expectedDeliveryDate = expectedDeliveryDate ? new Date(expectedDeliveryDate) : undefined;
    }
    if (status && REPAIR_STATUSES.includes(status)) repair.status = status;
    if (warranty !== undefined) {
      repair.warranty = Boolean(warranty);
      if (!repair.warranty) repair.warrantyDuration = '';
    }
    if (warrantyDuration !== undefined && repair.warranty) {
      repair.warrantyDuration = String(warrantyDuration).trim();
    }

    const subtotal = round2(repair.repairCharges + repair.partsCost);
    const totals = computeTotals({
      subtotal,
      discount: discount !== undefined ? discount : repair.discount,
      gstRate: gstRate !== undefined ? gstRate : repair.gstRate,
    });

    if (totals.totalAmount + 0.01 < repair.paidAmount) {
      throw new AppError(
        `Updated total (₹${totals.totalAmount}) cannot be less than already paid amount (₹${repair.paidAmount})`,
        400
      );
    }

    const payState = computePaymentState(totals.totalAmount, repair.paidAmount);
    repair.subtotal = totals.subtotal;
    repair.discount = totals.discount;
    repair.gstRate = totals.gstRate;
    repair.gstAmount = totals.gstAmount;
    repair.totalAmount = totals.totalAmount;
    repair.remainingPayment = payState.remainingAmount;
    repair.paymentStatus = payState.paymentStatus;

    await repair.save();

    if (repair.invoice) {
      await Invoice.findByIdAndUpdate(repair.invoice, {
        $set: {
          items: buildRepairInvoiceItems(repair),
          subtotal: totals.subtotal,
          discount: totals.discount,
          gstRate: totals.gstRate,
          gstAmount: totals.gstAmount,
          grandTotal: totals.totalAmount,
          paidAmount: payState.paidAmount,
          remainingBalance: payState.remainingAmount,
          paymentStatus: payState.paymentStatus,
          notes: `Device: ${repair.mobileBrand} ${repair.mobileModel}${repair.imeiNumber ? ` (IMEI: ${repair.imeiNumber})` : ''}`,
        },
      });
    }

    res.json(repair);
  })
);

router.patch(
  '/:id/status',
  protect,
  asyncHandler(async (req, res) => {
    const { status } = req.body;
    if (!REPAIR_STATUSES.includes(status)) {
      throw new AppError('Invalid repair status', 400);
    }
    const repair = await Repair.findByIdAndUpdate(
      req.params.id,
      { $set: { status } },
      { new: true }
    );
    if (!repair) {
      throw new AppError('Repair order not found', 404);
    }
    res.json(repair);
  })
);

export default router;
