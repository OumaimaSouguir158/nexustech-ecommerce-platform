'use strict';
const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const Product = require('../models/Product');
const Order = require('../models/Order');
const orderService = require('../services/orderService');
const { productCreateSchema, productPatchSchema } = require('../validation/schemas');

router.use(authenticate, requireRole('admin'));

router.post('/products', validate(productCreateSchema), async (req, res, next) => {
  try { res.status(201).json(await Product.create(req.body)); } catch (err) { next(err); }
});

router.patch('/products/:id', validate(productPatchSchema), async (req, res, next) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (err) { next(err); }
});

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