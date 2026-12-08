'use strict';
const router = require('express').Router();
const Product = require('../models/Product');

// Filters: category, brand, minPrice, maxPrice, inStock, q (text search). Paginated.
router.get('/', async (req, res, next) => {
  try {
    const filter = { status: 'active' };
    if (req.query.category) filter.category = req.query.category;
    if (req.query.brand) filter.brand = req.query.brand;
    if (req.query.minPrice || req.query.maxPrice) {
      filter.price = {};
      if (req.query.minPrice) filter.price.$gte = Number(req.query.minPrice);
      if (req.query.maxPrice) filter.price.$lte = Number(req.query.maxPrice);
    }
    if (req.query.q) filter.$text = { $search: String(req.query.q).slice(0, 100) };
    if (req.query.inStock === 'true') filter.$expr = { $gt: [{ $subtract: ['$stock', '$reserved'] }, 0] };

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Number(req.query.limit) || 20);
    const [items, total] = await Promise.all([
      Product.find(filter).sort({ price: 1 }).skip((page - 1) * limit).limit(limit),
      Product.countDocuments(filter),
    ]);
    res.json({ items, page, limit, total });
  } catch (err) { next(err); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, status: 'active' });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (err) { next(err); }
});

module.exports = router;