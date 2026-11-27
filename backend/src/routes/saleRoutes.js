import express from 'express';
import Product from '../models/Product.js';
import Sale from '../models/Sale.js';
import Invoice from '../models/Invoice.js';
import Payment from '../models/Payment.js';
import { getNextCode } from '../models/Counter.js';
import { protect } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { findOrCreateCustomer } from './customerRoutes.js';
import { computeTotals, computePaymentState, round2 } from '../utils/billing.js';
import { buildTokenSearchFilter } from '../utils/search.js';

const router = express.Router();

router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const { search = '', paymentStatus = '', startDate = '', endDate = '' } = req.query;
    const filter = {};

    const searchFilter = buildTokenSearchFilter(search, [
      'saleId',
      'invoiceNumber',
      'customerName',
      'customerPhone',
      'items.productName',
      'items.model',
      'items.brand',
      'items.productId',
      'notes',
    ]);
    if (searchFilter) {
      Object.assign(filter, searchFilter);
    }

    if (paymentStatus && paymentStatus !== 'All') {
      filter.paymentStatus = paymentStatus;
    }

    if (startDate || endDate) {
      filter.saleDate = {};
      if (startDate) filter.saleDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.saleDate.$lte = end;
      }
    }

    const sales = await Sale.find(filter).sort({ saleDate: -1, createdAt: -1 }).lean();
    res.json(sales);
  })
);

router.get(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const sale = await Sale.findById(req.params.id).populate('invoice').lean();
    if (!sale) {
      throw new AppError('Sale record not found', 404);
    }
    const payments = sale.invoice
      ? await Payment.find({ invoice: sale.invoice._id }).sort({ paymentDate: -1 }).lean()
      : [];
    res.json({ sale, payments });
  })
);

router.post(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const {
      customerId,
      newCustomer,
      saleDate,
      items,
      discount = 0,
      gstRate = 0,
      paymentStatus: requestedStatus,
      paidAmount: requestedPaid,
      paymentMethod = 'Cash',
      referenceNo = '',
      notes = '',
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      throw new AppError('Please add at least one product to the sale', 400);
    }

    const customer = await findOrCreateCustomer({ customerId, newCustomer });

    // Separate inventory items from manual/custom items
    const qtyByProduct = new Map();
    for (const raw of items) {
      const qty = Math.floor(Number(raw.quantity || 0));
      if (qty < 1) {
        throw new AppError('Quantity must be at least 1 for every item', 400);
      }
      const isCustom = Boolean(raw.isCustom) || !raw.productId;
      if (isCustom) {
        if (!raw.productName || !String(raw.productName).trim()) {
          throw new AppError('Please enter a product name for custom items', 400);
        }
        if (raw.unitPrice === undefined || Number(raw.unitPrice) < 0) {
          throw new AppError(`Valid unit price is required for "${raw.productName}"`, 400);
        }
      } else {
        qtyByProduct.set(raw.productId, (qtyByProduct.get(raw.productId) || 0) + qty);
      }
    }

    const productDocs = new Map();
    for (const [prodId, neededQty] of qtyByProduct.entries()) {
      const prod = await Product.findById(prodId);
      if (!prod) {
        throw new AppError('One of the selected products does not exist', 404);
      }
      if (prod.stockQuantity < neededQty) {
        throw new AppError(
          `Insufficient stock for "${prod.name}". Available: ${prod.stockQuantity}, Requested: ${neededQty}`,
          400
        );
      }
      productDocs.set(prodId, prod);
    }

    // Atomically decrement stock for inventory items with rollback safety
    const decremented = [];
    try {
      for (const [prodId, neededQty] of qtyByProduct.entries()) {
        const updated = await Product.findOneAndUpdate(
          { _id: prodId, stockQuantity: { $gte: neededQty } },
          { $inc: { stockQuantity: -neededQty } },
          { new: true }
        );
        if (!updated) {
          const prod = productDocs.get(prodId);
          throw new AppError(`Insufficient stock for "${prod?.name || prodId}"`, 400);
        }
        decremented.push({ prodId, qty: neededQty });
      }
    } catch (err) {
      for (const d of decremented) {
        await Product.findByIdAndUpdate(d.prodId, { $inc: { stockQuantity: d.qty } });
      }
      throw err;
    }

    try {
      const normalizedItems = [];
      for (const raw of items) {
        const qty = Math.floor(Number(raw.quantity));
        const isCustom = Boolean(raw.isCustom) || !raw.productId;

        if (isCustom) {
          const unitPrice = round2(Math.max(0, Number(raw.unitPrice || 0)));
          const purchasePrice = round2(Math.max(0, Number(raw.purchasePrice || 0)));
          const cleanName = String(raw.productName).trim();
          const cleanBrand = String(raw.brand || '').trim();
          const cleanModel = String(raw.model || '').trim();

          let linkedProduct = null;
          let itemCode = 'CUSTOM';

          // Optionally save custom item into Product catalog if owner checked saveToInventory
          if (raw.saveToInventory) {
            const newProdCode = await getNextCode('product', 'PROD', { startAt: 1000, pad: 4 });
            const extraStock = Math.max(0, Math.floor(Number(raw.remainingStock || 0)));
            linkedProduct = await Product.create({
              productId: newProdCode,
              name: cleanName,
              category: raw.category || 'Other',
              brand: cleanBrand || 'Generic',
              model: cleanModel,
              purchasePrice,
              sellingPrice: unitPrice,
              stockQuantity: extraStock,
              lowStockThreshold: 5,
            });
            itemCode = linkedProduct.productId;
          }

          normalizedItems.push({
            ...(linkedProduct ? { product: linkedProduct._id } : {}),
            isCustom: true,
            productId: itemCode,
            productName: cleanName,
            brand: cleanBrand,
            model: cleanModel,
            quantity: qty,
            unitPrice,
            purchasePrice,
            totalPrice: round2(unitPrice * qty),
            warranty: Boolean(raw.warranty),
            warrantyDuration: raw.warranty ? String(raw.warrantyDuration || '').trim() : '',
          });
        } else {
          const prod = productDocs.get(raw.productId);
          const unitPrice = raw.unitPrice !== undefined ? round2(Number(raw.unitPrice)) : prod.sellingPrice;
          if (unitPrice < 0) {
            throw new AppError(`Unit price cannot be negative for ${prod.name}`, 400);
          }
          normalizedItems.push({
            product: prod._id,
            isCustom: false,
            productId: prod.productId,
            productName: prod.name,
            brand: prod.brand || '',
            model: prod.model || '',
            quantity: qty,
            unitPrice,
            purchasePrice: prod.purchasePrice,
            totalPrice: round2(unitPrice * qty),
            warranty: Boolean(raw.warranty),
            warrantyDuration: raw.warranty ? String(raw.warrantyDuration || '').trim() : '',
          });
        }
      }

      const subtotal = round2(normalizedItems.reduce((sum, i) => sum + i.totalPrice, 0));
      const totals = computeTotals({ subtotal, discount, gstRate });

      let initialPaid = 0;
      if (requestedPaid !== undefined && requestedPaid !== '') {
        initialPaid = Number(requestedPaid);
      } else if (requestedStatus === 'Paid') {
        initialPaid = totals.totalAmount;
      } else if (requestedStatus === 'Unpaid') {
        initialPaid = 0;
      }

      if (requestedStatus === 'Partial' && (initialPaid <= 0 || initialPaid >= totals.totalAmount)) {
        throw new AppError('For partial payment, paid amount must be greater than 0 and less than total', 400);
      }

      const payState = computePaymentState(totals.totalAmount, initialPaid);
      const saleId = await getNextCode('sale', 'SALE', { startAt: 1000, pad: 4 });
      const year = new Date().getFullYear();
      const invoiceNumber = await getNextCode('invoice', `INV-${year}`, { startAt: 0, pad: 4 });
      const finalDate = saleDate ? new Date(saleDate) : new Date();

      const sale = await Sale.create({
        saleId,
        customer: customer._id,
        customerCode: customer.customerId,
        customerName: customer.name,
        customerPhone: customer.phone,
        saleDate: finalDate,
        items: normalizedItems,
        subtotal: totals.subtotal,
        discount: totals.discount,
        gstRate: totals.gstRate,
        gstAmount: totals.gstAmount,
        totalAmount: totals.totalAmount,
        paidAmount: payState.paidAmount,
        remainingAmount: payState.remainingAmount,
        paymentStatus: payState.paymentStatus,
        paymentMethod,
        invoiceNumber,
        notes: String(notes || '').trim(),
      });

      const invoice = await Invoice.create({
        invoiceNumber,
        invoiceType: 'Product Sale',
        referenceModel: 'Sale',
        referenceId: sale._id,
        referenceCode: saleId,
        invoiceDate: finalDate,
        customer: customer._id,
        customerCode: customer.customerId,
        customerName: customer.name,
        customerPhone: customer.phone,
        customerEmail: customer.email || '',
        customerAddress: customer.address || '',
        items: normalizedItems.map((i) => ({
          title: i.productName,
          description: [i.brand, i.model, i.productId !== 'CUSTOM' ? i.productId : ''].filter(Boolean).join(' • '),
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          totalPrice: i.totalPrice,
          warranty: i.warranty,
          warrantyDuration: i.warrantyDuration,
        })),
        subtotal: totals.subtotal,
        discount: totals.discount,
        gstRate: totals.gstRate,
        gstAmount: totals.gstAmount,
        grandTotal: totals.totalAmount,
        paidAmount: payState.paidAmount,
        remainingBalance: payState.remainingAmount,
        paymentStatus: payState.paymentStatus,
        notes: String(notes || '').trim(),
      });

      sale.invoice = invoice._id;
      await sale.save();

      if (payState.paidAmount > 0) {
        const paymentId = await getNextCode('payment', 'PAY', { startAt: 1000, pad: 4 });
        await Payment.create({
          paymentId,
          invoice: invoice._id,
          invoiceNumber,
          invoiceType: 'Product Sale',
          referenceCode: saleId,
          customer: customer._id,
          customerName: customer.name,
          customerPhone: customer.phone,
          amount: payState.paidAmount,
          paymentMethod,
          paymentDate: finalDate,
          referenceNo: String(referenceNo || '').trim(),
          notes: 'Sale invoice payment',
        });
      }

      res.status(201).json({ sale, invoice });
    } catch (err) {
      for (const d of decremented) {
        await Product.findByIdAndUpdate(d.prodId, { $inc: { stockQuantity: d.qty } });
      }
      throw err;
    }
  })
);

export default router;
