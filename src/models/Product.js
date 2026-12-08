'use strict';
const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
  name: { type: String, required: true, trim: true, maxlength: 200 },
  brand: { type: String, required: true, trim: true, index: true },
  category: { type: String, required: true, enum: ['cpu', 'gpu', 'ram', 'storage', 'motherboard', 'psu', 'case'], index: true },
  description: { type: String, maxlength: 5000 },
  price: { type: Number, required: true, min: 0 },
  imageUrl: { type: String }, // external URL; no uploads in this version
  specs: { type: Map, of: String },
  stock: { type: Number, required: true, min: 0, default: 0 },
  reserved: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: ['draft', 'active', 'archived'], default: 'active', index: true },
}, { timestamps: true });

productSchema.index({ name: 'text', brand: 'text', description: 'text' });
productSchema.virtual('available').get(function available() {
  return Math.max(0, this.stock - this.reserved);
});

module.exports = mongoose.model('Product', productSchema);