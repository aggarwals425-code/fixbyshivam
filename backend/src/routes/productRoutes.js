import express from 'express';
import Product, { PRODUCT_CATEGORIES } from '../models/Product.js';
import { getNextCode } from '../models/Counter.js';
import { protect } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { buildTokenSearchFilter } from '../utils/search.js';

const router = express.Router();

router.get(
  '/meta/categories',
  protect,
  asyncHandler(async (_req, res) => {
    res.json(PRODUCT_CATEGORIES);
  })
);

router.get(
  '/low-stock',
  protect,
  asyncHandler(async (_req, res) => {
    const products = await Product.find({
      $expr: { $lte: ['$stockQuantity', '$lowStockThreshold'] },
    })
      .sort({ stockQuantity: 1 })
      .lean();
    res.json(products);
  })
);

router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const { search = '', category = '', lowStock = '', sortBy = 'createdAt', order = 'desc' } = req.query;
    const filter = {};

    const searchFilter = buildTokenSearchFilter(search, [
      'name',
      'model',
      'brand',
      'category',
      'productId',
      'description',
    ]);
    if (searchFilter) {
      Object.assign(filter, searchFilter);
    }

    if (category && category !== 'All') {
      filter.category = category;
    }

    if (lowStock === 'true') {
      filter.$expr = { $lte: ['$stockQuantity', '$lowStockThreshold'] };
    }

    const sortField = ['name', 'sellingPrice', 'stockQuantity', 'createdAt', 'productId'].includes(sortBy)
      ? sortBy
      : 'createdAt';
    const sortDir = order === 'asc' ? 1 : -1;

    const products = await Product.find(filter).sort({ [sortField]: sortDir }).lean();
    res.json(products);
  })
);

router.post(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const {
      productId,
      name,
      category,
      brand,
      model = '',
      purchasePrice,
      sellingPrice,
      stockQuantity,
      lowStockThreshold = 5,
      description = '',
    } = req.body;

    if (!name || !brand || purchasePrice === undefined || sellingPrice === undefined || stockQuantity === undefined) {
      throw new AppError('Name, brand, purchase price, selling price, and stock quantity are required', 400);
    }

    if (Number(purchasePrice) < 0 || Number(sellingPrice) < 0 || Number(stockQuantity) < 0) {
      throw new AppError('Prices and stock quantity cannot be negative', 400);
    }

    const finalCode =
      productId && String(productId).trim()
        ? String(productId).trim().toUpperCase()
        : await getNextCode('product', 'PROD', { startAt: 1000, pad: 4 });

    const product = await Product.create({
      productId: finalCode,
      name: String(name).trim(),
      category: category || 'Other',
      brand: String(brand).trim(),
      model: String(model).trim(),
      purchasePrice: Number(purchasePrice),
      sellingPrice: Number(sellingPrice),
      stockQuantity: Math.floor(Number(stockQuantity)),
      lowStockThreshold: Math.max(0, Math.floor(Number(lowStockThreshold ?? 5))),
      description: String(description).trim(),
    });

    res.status(201).json(product);
  })
);

router.put(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) {
      throw new AppError('Product not found', 404);
    }

    const {
      name,
      category,
      brand,
      model,
      purchasePrice,
      sellingPrice,
      stockQuantity,
      lowStockThreshold,
      description,
    } = req.body;

    if (purchasePrice !== undefined && Number(purchasePrice) < 0) {
      throw new AppError('Purchase price cannot be negative', 400);
    }
    if (sellingPrice !== undefined && Number(sellingPrice) < 0) {
      throw new AppError('Selling price cannot be negative', 400);
    }
    if (stockQuantity !== undefined && Number(stockQuantity) < 0) {
      throw new AppError('Stock quantity cannot become negative', 400);
    }

    if (name !== undefined) product.name = String(name).trim();
    if (category !== undefined) product.category = category;
    if (brand !== undefined) product.brand = String(brand).trim();
    if (model !== undefined) product.model = String(model).trim();
    if (purchasePrice !== undefined) product.purchasePrice = Number(purchasePrice);
    if (sellingPrice !== undefined) product.sellingPrice = Number(sellingPrice);
    if (stockQuantity !== undefined) product.stockQuantity = Math.floor(Number(stockQuantity));
    if (lowStockThreshold !== undefined) product.lowStockThreshold = Math.max(0, Math.floor(Number(lowStockThreshold)));
    if (description !== undefined) product.description = String(description).trim();

    await product.save();
    res.json(product);
  })
);

router.delete(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) {
      throw new AppError('Product not found', 404);
    }
    await product.deleteOne();
    res.json({ message: 'Product deleted successfully' });
  })
);

export default router;
