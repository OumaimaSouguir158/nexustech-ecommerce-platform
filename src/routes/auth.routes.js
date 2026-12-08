'use strict';
const router = require('express').Router();
const { z } = require('zod');
const { authenticate, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const Product = require('../models/Product');
const Order = require('../models/Order');
const orderService = require('../services/orderService');

router.use(authenticate, requireRole('admin'));

const productSchema = z.object({
  sku: z.string().min(1).max(50),
  name: z.string().min(1).max(200),
  brand: z.string().min(1).max(100),
  category: z.enum(['cpu', 'gpu', 'ram', 'storage', 'motherboard', 'psu', 'case']),
  description: z.string().max(5000).optional(),
  price: z.number().min(0),
  imageUrl: z.string().url().optional(),
  stock: z.number().int().min(0),
  status: z.enum(['draft', 'active', 'archived']).default('active'),
});

// Mass assignment is blocked: only whitelisted fields reach the model.
router.post('/products', validate(productSchema), async (req, res, next) => {
  try { res.status(201).json(await Product.create(req.body)); } catch (err) { next(err); }
});

router.patch('/products/:id', validate(productSchema.partial()), async (req, res, next) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (err) { next(err); }
});

// Low-stock report, computed from the database (not fabricated).
router.get('/inventory/low-stock', async (req, res, next) => {
  try {
    const threshold = Math.max(0, Number(req.query.threshold) || 5);
    const items = await Product.find({ $expr: { $lte: [{ $subtract: ['$stock', '$reserved'] }, threshold] } })
      .select('sku name stock reserved');
    res.json(items);
  } catch (err) { next(err); }
});

router.get('/orders', async (req, res, next) => {
  try { res.json(await Order.find().sort({ createdAt: -1 }).limit(100)); } catch (err) { next(err); }
});

router.post('/orders/:id/confirm', async (req, res, next) => {
  try { res.json(await orderService.confirmOrder(req.params.id, req.user.sub)); } catch (err) { next(err); }
});

// Revenue summary computed by aggregation over confirmed orders.
router.get('/analytics/revenue', async (req, res, next) => {
  try {
    const rows = await Order.aggregate([
      { $match: { status: 'confirmed' } },
      { $group: { _id: null, revenue: { $sum: '$total' }, orders: { $sum: 1 } } },
    ]);
    res.json(rows[0] || { revenue: 0, orders: 0 });
  } catch (err) { next(err); }
});

module.exports = router;