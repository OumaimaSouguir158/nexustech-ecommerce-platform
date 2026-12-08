'use strict';
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, select: false },
  googleSub: { type: String, unique: true, sparse: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
  addresses: [{
    line1: String, city: String, postalCode: String, country: String,
  }],
}, { timestamps: true });

// toJSON never exposes the password hash.
userSchema.set('toJSON', {
  transform: (doc, ret) => { delete ret.passwordHash; delete ret.__v; return ret; },
});

module.exports = mongoose.model('User', userSchema);