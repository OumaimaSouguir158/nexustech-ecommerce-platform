'use strict';
const mongoose = require('mongoose');

const inventoryMovementSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  delta: { type: Number, required: true },
  reason: { type: String, enum: ['order_placed', 'order_cancelled', 'restock', 'adjustment'], required: true },
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: { createdAt: true, updatedAt: false } });

module.exports = mongoose.model('InventoryMovement', inventoryMovementSchema); 