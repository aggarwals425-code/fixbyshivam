import express from 'express';
import Customer from '../models/Customer.js';
import Product from '../models/Product.js';
import Sale from '../models/Sale.js';
import Repair from '../models/Repair.js';
import Invoice from '../models/Invoice.js';
import Payment from '../models/Payment.js';
import { protect } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { round2 } from '../utils/billing.js';

const router = express.Router();

router.get(
  '/dashboard',
  protect,
  asyncHandler(async (_req, res) => {
    const [
      totalCustomers,
      totalRepairOrders,
      salesAgg,
      repairsAgg,
      invoicePendingAgg,
      lowStockProducts,
      recentTransactions,
      recentRepairs,
    ] = await Promise.all([
      Customer.countDocuments(),
      Repair.countDocuments(),
      Sale.aggregate([
        { $unwind: '$items' },
        {
          $group: {
            _id: null,
            totalProductsSold: { $sum: '$items.quantity' },
          },
        },
      ]),
      Invoice.aggregate([
        {
          $group: {
            _id: '$invoiceType',
            revenue: { $sum: '$grandTotal' },
            collected: { $sum: '$paidAmount' },
          },
        },
      ]),
      Invoice.aggregate([
        { $match: { remainingBalance: { $gt: 0 } } },
        {
          $group: {
            _id: null,
            pendingPayments: { $sum: '$remainingBalance' },
            pendingCount: { $sum: 1 },
          },
        },
      ]),
      Product.find({ $expr: { $lte: ['$stockQuantity', '$lowStockThreshold'] } })
        .sort({ stockQuantity: 1 })
        .limit(8)
        .lean(),
      Invoice.find().sort({ invoiceDate: -1, createdAt: -1 }).limit(8).lean(),
      Repair.find().sort({ repairDate: -1, createdAt: -1 }).limit(8).lean(),
    ]);

    const totalProductsSold = salesAgg[0]?.totalProductsSold || 0;
    const productRevenue = repairsAgg.find((r) => r._id === 'Product Sale')?.revenue || 0;
    const repairRevenue = repairsAgg.find((r) => r._id === 'Mobile Repair')?.revenue || 0;
    const totalRevenue = round2(productRevenue + repairRevenue);
    const pendingPayments = round2(invoicePendingAgg[0]?.pendingPayments || 0);
    const pendingInvoicesCount = invoicePendingAgg[0]?.pendingCount || 0;

    res.json({
      kpis: {
        totalCustomers,
        totalProductsSold,
        totalRepairOrders,
        totalRevenue,
        productRevenue: round2(productRevenue),
        repairRevenue: round2(repairRevenue),
        pendingPayments,
        pendingInvoicesCount,
        lowStockCount: lowStockProducts.length,
      },
      lowStockProducts,
      recentTransactions,
      recentRepairs,
    });
  })
);

router.get(
  '/analytics',
  protect,
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(startOfToday);
    startOfWeek.setDate(startOfToday.getDate() - 6);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [allInvoices, allSales, allRepairs, allPayments] = await Promise.all([
      Invoice.find().lean(),
      Sale.find().lean(),
      Repair.find().lean(),
      Payment.find().lean(),
    ]);

    const sumInvoicesSince = (date) =>
      round2(
        allInvoices
          .filter((inv) => new Date(inv.invoiceDate) >= date)
          .reduce((sum, inv) => sum + inv.grandTotal, 0)
      );

    const dailySales = sumInvoicesSince(startOfToday);
    const weeklySales = sumInvoicesSince(startOfWeek);
    const monthlySales = sumInvoicesSince(startOfMonth);

    const productSalesRevenue = round2(allSales.reduce((sum, s) => sum + s.totalAmount, 0));
    const repairRevenue = round2(allRepairs.reduce((sum, r) => sum + r.totalAmount, 0));
    const totalOutstanding = round2(
      allInvoices.reduce((sum, inv) => sum + inv.remainingBalance, 0)
    );
    const totalCollected = round2(
      allPayments.reduce((sum, p) => sum + p.amount, 0)
    );

    // Best-selling products & profit calculation
    const productMap = new Map();
    let totalProductCost = 0;
    let totalProductPreTaxRevenue = 0;

    for (const sale of allSales) {
      for (const item of sale.items) {
        const key = item.productId || item.productName;
        const existing = productMap.get(key) || {
          productId: item.productId,
          productName: item.productName,
          unitsSold: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
        };
        const itemCost = round2((item.purchasePrice || 0) * item.quantity);
        const itemRev = round2(item.totalPrice);
        existing.unitsSold += item.quantity;
        existing.revenue = round2(existing.revenue + itemRev);
        existing.cost = round2(existing.cost + itemCost);
        existing.profit = round2(existing.revenue - existing.cost);
        productMap.set(key, existing);

        totalProductCost = round2(totalProductCost + itemCost);
        totalProductPreTaxRevenue = round2(totalProductPreTaxRevenue + itemRev);
      }
    }

    const bestSellingProducts = Array.from(productMap.values())
      .sort((a, b) => b.unitsSold - a.unitsSold)
      .slice(0, 10);

    const totalSaleDiscounts = round2(allSales.reduce((s, x) => s + (x.discount || 0), 0));
    const productGrossProfit = round2(totalProductPreTaxRevenue - totalSaleDiscounts - totalProductCost);

    const repairLaborTotal = round2(allRepairs.reduce((s, r) => s + (r.repairCharges || 0), 0));
    const repairPartsTotal = round2(allRepairs.reduce((s, r) => s + (r.partsCost || 0), 0));
    const repairDiscounts = round2(allRepairs.reduce((s, r) => s + (r.discount || 0), 0));
    const repairNetProfit = round2(repairLaborTotal - repairDiscounts);

    // 7-day daily trend
    const dailyTrend = [];
    for (let i = 6; i >= 0; i--) {
      const dayStart = new Date(startOfToday);
      dayStart.setDate(startOfToday.getDate() - i);
      const dayEnd = new Date(dayStart);
      dayEnd.setHours(23, 59, 59, 999);

      const daySales = round2(
        allSales
          .filter((s) => {
            const d = new Date(s.saleDate);
            return d >= dayStart && d <= dayEnd;
          })
          .reduce((sum, s) => sum + s.totalAmount, 0)
      );

      const dayRepairs = round2(
        allRepairs
          .filter((r) => {
            const d = new Date(r.repairDate);
            return d >= dayStart && d <= dayEnd;
          })
          .reduce((sum, r) => sum + r.totalAmount, 0)
      );

      dailyTrend.push({
        label: dayStart.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        sales: daySales,
        repairs: dayRepairs,
        total: round2(daySales + dayRepairs),
      });
    }

    // Payment method breakdown
    const methodBreakdown = ['Cash', 'UPI', 'Card'].map((method) => ({
      method,
      amount: round2(
        allPayments
          .filter((p) => p.paymentMethod === method)
          .reduce((sum, p) => sum + p.amount, 0)
      ),
    }));

    res.json({
      periods: { dailySales, weeklySales, monthlySales },
      revenueSplit: {
        productSalesRevenue,
        repairRevenue,
        totalRevenue: round2(productSalesRevenue + repairRevenue),
        totalCollected,
        totalOutstanding,
      },
      profitSummary: {
        totalProductPreTaxRevenue,
        totalProductCost,
        productGrossProfit,
        repairLaborTotal,
        repairPartsTotal,
        repairNetProfit,
        combinedEstimatedProfit: round2(productGrossProfit + repairNetProfit),
      },
      bestSellingProducts,
      dailyTrend,
      methodBreakdown,
    });
  })
);

export default router;
