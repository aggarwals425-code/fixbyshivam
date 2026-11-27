import express from 'express';
import Customer from '../models/Customer.js';
import Sale from '../models/Sale.js';
import Repair from '../models/Repair.js';
import Payment from '../models/Payment.js';
import Invoice from '../models/Invoice.js';
import { getNextCode } from '../models/Counter.js';
import { protect } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { buildTokenSearchFilter } from '../utils/search.js';

const router = express.Router();

export async function findOrCreateCustomer({ customerId, newCustomer }) {
  if (customerId) {
    const existing = await Customer.findById(customerId);
    if (!existing) {
      throw new AppError('Selected customer was not found', 404);
    }
    return existing;
  }

  if (!newCustomer || !newCustomer.name || !newCustomer.phone) {
    throw new AppError('Please select an existing customer or provide name and mobile number', 400);
  }

  const cleanPhone = String(newCustomer.phone).replace(/\s+/g, '').trim();
  if (!/^\+?[0-9]{10,15}$/.test(cleanPhone)) {
    throw new AppError('Please enter a valid 10 to 15 digit mobile number', 400);
  }

  const existingByPhone = await Customer.findOne({ phone: cleanPhone });
  if (existingByPhone) {
    return existingByPhone;
  }

  const code = await getNextCode('customer', 'CUST', { startAt: 1000, pad: 4 });
  return Customer.create({
    customerId: code,
    name: String(newCustomer.name).trim(),
    phone: cleanPhone,
    email: newCustomer.email ? String(newCustomer.email).trim() : '',
    address: newCustomer.address ? String(newCustomer.address).trim() : '',
    dateAdded: new Date(),
  });
}

router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const { search = '', sortBy = 'dateAdded', order = 'desc' } = req.query;
    const filter = {};

    const searchFilter = buildTokenSearchFilter(search, ['name', 'phone', 'customerId', 'email']);
    if (searchFilter) {
      Object.assign(filter, searchFilter);
    }

    const sortField = ['name', 'dateAdded', 'customerId', 'createdAt'].includes(sortBy)
      ? sortBy
      : 'dateAdded';
    const sortDir = order === 'asc' ? 1 : -1;

    const customers = await Customer.find(filter).sort({ [sortField]: sortDir }).lean();

    const invoiceStats = await Invoice.aggregate([
      {
        $group: {
          _id: '$customer',
          totalSpent: { $sum: '$grandTotal' },
          totalPaid: { $sum: '$paidAmount' },
          pendingBalance: { $sum: '$remainingBalance' },
          invoiceCount: { $sum: 1 },
        },
      },
    ]);

    const statMap = new Map(invoiceStats.map((s) => [String(s._id), s]));
    const enriched = customers.map((c) => {
      const stats = statMap.get(String(c._id)) || {
        totalSpent: 0,
        totalPaid: 0,
        pendingBalance: 0,
        invoiceCount: 0,
      };
      return { ...c, ...stats };
    });

    res.json(enriched);
  })
);

router.get(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const customer = await Customer.findById(req.params.id).lean();
    if (!customer) {
      throw new AppError('Customer not found', 404);
    }

    const [sales, repairs, invoices, payments] = await Promise.all([
      Sale.find({ customer: customer._id }).sort({ saleDate: -1 }).lean(),
      Repair.find({ customer: customer._id }).sort({ repairDate: -1 }).lean(),
      Invoice.find({ customer: customer._id }).sort({ invoiceDate: -1 }).lean(),
      Payment.find({ customer: customer._id }).sort({ paymentDate: -1 }).lean(),
    ]);

    const summary = invoices.reduce(
      (acc, inv) => {
        acc.totalBilled += inv.grandTotal || 0;
        acc.totalPaid += inv.paidAmount || 0;
        acc.pendingBalance += inv.remainingBalance || 0;
        return acc;
      },
      { totalBilled: 0, totalPaid: 0, pendingBalance: 0, totalSales: sales.length, totalRepairs: repairs.length }
    );

    res.json({ customer, summary, sales, repairs, invoices, payments });
  })
);

router.post(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const { name, phone, email = '', address = '', dateAdded } = req.body;
    if (!name || !phone) {
      throw new AppError('Customer name and mobile number are required', 400);
    }
    const cleanPhone = String(phone).replace(/\s+/g, '').trim();
    if (!/^\+?[0-9]{10,15}$/.test(cleanPhone)) {
      throw new AppError('Please enter a valid 10 to 15 digit mobile number', 400);
    }

    const dup = await Customer.findOne({ phone: cleanPhone });
    if (dup) {
      throw new AppError(`A customer with phone ${cleanPhone} already exists (${dup.customerId})`, 409);
    }

    const customerId = await getNextCode('customer', 'CUST', { startAt: 1000, pad: 4 });
    const customer = await Customer.create({
      customerId,
      name: String(name).trim(),
      phone: cleanPhone,
      email: String(email).trim(),
      address: String(address).trim(),
      dateAdded: dateAdded ? new Date(dateAdded) : new Date(),
    });

    res.status(201).json(customer);
  })
);

router.put(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const { name, phone, email, address } = req.body;
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      throw new AppError('Customer not found', 404);
    }

    if (phone) {
      const cleanPhone = String(phone).replace(/\s+/g, '').trim();
      if (!/^\+?[0-9]{10,15}$/.test(cleanPhone)) {
        throw new AppError('Please enter a valid 10 to 15 digit mobile number', 400);
      }
      const dup = await Customer.findOne({ phone: cleanPhone, _id: { $ne: customer._id } });
      if (dup) {
        throw new AppError(`Phone number ${cleanPhone} is already used by ${dup.name}`, 409);
      }
      customer.phone = cleanPhone;
    }

    if (name !== undefined) customer.name = String(name).trim();
    if (email !== undefined) customer.email = String(email).trim();
    if (address !== undefined) customer.address = String(address).trim();

    await customer.save();
    res.json(customer);
  })
);

router.delete(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      throw new AppError('Customer not found', 404);
    }
    await customer.deleteOne();
    res.json({ message: 'Customer deleted successfully (transaction history preserved)' });
  })
);

export default router;
