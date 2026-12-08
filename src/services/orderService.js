'use strict';
const mongoose = require('mongoose');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const Product = require('../models/Product');
const InventoryMovement = require('../models/InventoryMovement');
const ApiError = require('../utils/ApiError');
const { sendOrderConfirmation } = require('./emailService');

// Checkout reserves stock atomically inside a transaction.
// Requires a replica set (MongoDB transactions are unavailable on a standalone server).
async function placeOrder(userId, shippingAddress) {
  const session = await mongoose.startSession();
  let order;
  try {
    await session.withTransaction(async () => {
      const cart = await Cart.findOne({ user: userId }).session(session);
      if (!cart || cart.items.length === 0) throw new ApiError(400, 'Cart is empty');

      const lines = [];
      let total = 0;
      for (const item of cart.items) {
        // Conditional update prevents overselling: it only succeeds if enough stock is free.
        const product = await Product.findOneAndUpdate(
          {
            _id: item.product,
            status: 'active',
            $expr: { $gte: [{ $subtract: ['$stock', '$reserved'] }, item.quantity] },
          },
          { $inc: { reserved: item.quantity } },
          { new: true, session }
        );
        if (!product) throw new ApiError(409, 'Insufficient stock for an item in your cart');
        lines.push({
          product: product._id, sku: product.sku, name: product.name,
          unitPrice: product.price, quantity: item.quantity,
        });
        total += product.price * item.quantity;
      }

      const [created] = await Order.create([{
        user: userId, items: lines, total: Math.round(total * 100) / 100,
        status: 'pending', shippingAddress,
      }], { session });
      order = created;
      await InventoryMovement.insertMany(lines.map((l) => ({
        product: l.product, delta: -l.quantity, reason: 'order_placed', order: created._id, actor: userId,
      })), { session });
      await Cart.updateOne({ _id: cart._id }, { $set: { items: [] } }, { session });
    });
  } finally {
    await session.endSession();
  }
  return order;
}

// Confirmation: converts reserved stock into sold stock, then emails the customer.
async function confirmOrder(orderId, actorId) {
  const session = await mongoose.startSession();
  let order;
  try {
    await session.withTransaction(async () => {
      order = await Order.findOneAndUpdate(
        { _id: orderId, status: 'pending' },
        { $set: { status: 'confirmed' } },
        { new: true, session }
      );
      if (!order) throw new ApiError(409, 'Order is not pending');
      for (const line of order.items) {
        await Product.updateOne(
          { _id: line.product },
          { $inc: { stock: -line.quantity, reserved: -line.quantity } },
          { session }
        );
      }
    });
  } finally {
    await session.endSession();
  }
  // Email is sent after commit; a failure here does not roll back the order.
  try {
    await sendOrderConfirmation(order);
    await Order.updateOne({ _id: order._id }, { $set: { confirmationSentAt: new Date() } });
  } catch (err) {
    console.error('Order confirmation email failed:', err.message);
  }
  return order;
}

// Cancellation releases reserved stock for a pending order.
async function cancelOrder(orderId) {
  const session = await mongoose.startSession();
  let order;
  try {
    await session.withTransaction(async () => {
      order = await Order.findOneAndUpdate(
        { _id: orderId, status: 'pending' },
        { $set: { status: 'cancelled' } },
        { new: true, session }
      );
      if (!order) throw new ApiError(409, 'Only pending orders can be cancelled');
      for (const line of order.items) {
        await Product.updateOne(
          { _id: line.product },
          { $inc: { reserved: -line.quantity } },
          { session }
        );
      }
    });
  } finally {
    await session.endSession();
  }
  return order;
}

module.exports = { placeOrder, confirmOrder, cancelOrder };