'use strict';
const mongoose = require('mongoose');

const ORDER_STATUSES = ['pending', 'confirmed', 'cancelled'];

const orderSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  items: [{
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    sku: String,
    name: String,
    unitPrice: { type: Number, required: true, min: 0 }, // snapshot at purchase time
    quantity: { type: Number, required: true, min: 1 },
  }],
  total: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ORDER_STATUSES, default: 'pending', index: true },
  shippingAddress: { line1: String, city: String, postalCode: String, country: String },
  confirmationSentAt: Date,
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);
module.exports.ORDER_STATUSES = ORDER_STATUSES; 