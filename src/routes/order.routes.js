'use strict';
const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const Order = require('../models/Order');
const orderService = require('../services/orderService');
const { placeOrderSchema } = require('../validation/schemas');

router.use(authenticate);

// Object-level authorization: every lookup filters by the caller's user id (prevents IDOR/BOLA).
router.get('/', async (req, res, next) => {
  try {
    res.json(await Order.find({ user: req.user.sub }).sort({ createdAt: -1 }).limit(50));
  } catch (err) { next(err); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, user: req.user.sub });
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json(order);
  } catch (err) { next(err); }
});

router.post('/', validate(placeOrderSchema), async (req, res, next) => {
  try {
    const order = await orderService.placeOrder(req.user.sub, req.body.shippingAddress);
    res.status(201).json(order);
  } catch (err) { next(err); }
});

router.post('/:id/cancel', async (req, res, next) => {
  try {
    const owned = await Order.exists({ _id: req.params.id, user: req.user.sub });
    if (!owned) return res.status(404).json({ error: 'Order not found' });
    res.json(await orderService.cancelOrder(req.params.id));
  } catch (err) { next(err); }
});

module.exports = router; 