'use strict';
const router = require('express').Router();
const { z } = require('zod');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const cartService = require('../services/cartService');

const addSchema = z.object({
  productId: z.string().regex(/^[a-f\d]{24}$/i),
  quantity: z.number().int().min(1).max(99).default(1),
});
const updateSchema = z.object({ quantity: z.number().int().min(0).max(99) });

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try { res.json(await cartService.getCart(req.user.sub)); } catch (err) { next(err); }
});

router.post('/items', validate(addSchema), async (req, res, next) => {
  try {
    res.status(201).json(await cartService.addItem(req.user.sub, req.body.productId, req.body.quantity));
  } catch (err) { next(err); }
});

router.patch('/items/:productId', validate(updateSchema), async (req, res, next) => {
  try {
    res.json(await cartService.updateQuantity(req.user.sub, req.params.productId, req.body.quantity));
  } catch (err) { next(err); }
});

router.delete('/items/:productId', async (req, res, next) => {
  try { res.json(await cartService.removeItem(req.user.sub, req.params.productId)); } catch (err) { next(err); }
});


module.exports = router; 