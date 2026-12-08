'use strict';
const router = require('express').Router();
const { z } = require('zod');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const ApiError = require('../utils/ApiError');
const wishlistService = require('../services/wishlistService');
const { objectId } = require('../validation/schemas');

const addSchema = z.object({ productId: objectId });

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try { res.json(await wishlistService.getWishlist(req.user.sub)); } catch (err) { next(err); }
});

router.post('/items', validate(addSchema), async (req, res, next) => {
  try {
    res.status(201).json(await wishlistService.addItem(req.user.sub, req.body.productId));
  } catch (err) { next(err); }
});

router.delete('/items/:productId', async (req, res, next) => {
  try {
    if (!/^[a-f\d]{24}$/i.test(req.params.productId)) throw new ApiError(400, 'Invalid id');
    res.json(await wishlistService.removeItem(req.user.sub, req.params.productId));
  } catch (err) { next(err); }
});

module.exports = router;


