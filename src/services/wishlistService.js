'use strict';
const Wishlist = require('../models/Wishlist');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');

const MAX_ITEMS = 100;

async function getWishlist(userId) {
  const wishlist = await Wishlist.findOne({ user: userId }).populate({
    path: 'products',
    match: { status: 'active' }, // archived or draft products are hidden
    select: 'name sku brand category price imageUrl stock reserved',
  });
  return { products: (wishlist ? wishlist.products : []).filter(Boolean) };
}

async function addItem(userId, productId) {
  const exists = await Product.exists({ _id: productId, status: 'active' });
  if (!exists) throw new ApiError(404, 'Product not found');

  // Upsert creates the wishlist on first use. $addToSet makes repeated adds idempotent.
  const wishlist = await Wishlist.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { user: userId, products: [] } },
    { upsert: true, new: true }
  );
  const already = wishlist.products.some((p) => p.equals(productId));
  if (!already && wishlist.products.length >= MAX_ITEMS) {
    throw new ApiError(409, `Wishlist is limited to ${MAX_ITEMS} items`);
  }
  await Wishlist.updateOne({ user: userId }, { $addToSet: { products: productId } });
  return getWishlist(userId);
}

async function removeItem(userId, productId) {
  await Wishlist.updateOne({ user: userId }, { $pull: { products: productId } });
  return getWishlist(userId);
}

module.exports = { getWishlist, addItem, removeItem };