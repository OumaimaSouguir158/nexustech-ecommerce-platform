'use strict';
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');

async function getCart(userId) {
  let cart = await Cart.findOne({ user: userId }).populate('items.product', 'name sku price status');
  if (!cart) cart = await Cart.create({ user: userId, items: [] });
  return cart;
}

async function addItem(userId, productId, quantity) {
  const product = await Product.findById(productId);
  if (!product || product.status !== 'active') throw new ApiError(404, 'Product not found');
  if (product.available < quantity) throw new ApiError(409, 'Insufficient stock');

  const cart = await Cart.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { user: userId } },
    { upsert: true, new: true }
  );
  const existing = cart.items.find((i) => i.product.equals(productId));
  const newQty = (existing ? existing.quantity : 0) + quantity;
  if (newQty > 99) throw new ApiError(400, 'Quantity limit is 99 per item');
  if (product.available < newQty) throw new ApiError(409, 'Insufficient stock');

  if (existing) existing.quantity = newQty;
  else cart.items.push({ product: productId, quantity });
  await cart.save();
  return getCart(userId);
}

async function updateQuantity(userId, productId, quantity) {
  const cart = await Cart.findOne({ user: userId });
  if (!cart) throw new ApiError(404, 'Cart is empty');
  const item = cart.items.find((i) => i.product.equals(productId));
  if (!item) throw new ApiError(404, 'Item not in cart');
  if (quantity === 0) {
    cart.items.pull({ _id: item._id });
  } else {
    const product = await Product.findById(productId);
    if (!product || product.available < quantity) throw new ApiError(409, 'Insufficient stock');
    item.quantity = quantity;
  }
  await cart.save();
  return getCart(userId);
}

async function removeItem(userId, productId) {
  return updateQuantity(userId, productId, 0);
}

module.exports = { getCart, addItem, updateQuantity, removeItem };