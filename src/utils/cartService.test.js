'use strict';
// Synthetic demo data only. No real customers or real product prices.
require('dotenv').config();
const mongoose = require('mongoose');
const config = require('../src/config');
const Product = require('../src/models/Product');
const User = require('../src/models/User');
const bcrypt = require('bcryptjs');

const products = [
  { sku: 'CPU-DEMO-001', name: 'Demo CPU 6C/12T', brand: 'DemoChip', category: 'cpu', price: 199.99, stock: 20, specs: { cores: '6', threads: '12' } },
  { sku: 'GPU-DEMO-001', name: 'Demo GPU 8GB', brand: 'DemoGraphics', category: 'gpu', price: 329.0, stock: 5, specs: { vram: '8GB' } },
  { sku: 'RAM-DEMO-001', name: 'Demo RAM 16GB DDR4', brand: 'DemoMem', category: 'ram', price: 54.5, stock: 40, specs: { capacity: '16GB' } },
];

(async () => {
  await mongoose.connect(config.mongoUri);
  await Product.deleteMany({ sku: /DEMO/ });
  await Product.insertMany(products);
  await User.deleteOne({ email: 'admin@example.test' });
  await User.create({
    email: 'admin@example.test', name: 'Demo Admin', role: 'admin',
    passwordHash: await bcrypt.hash('change-me-demo-only-123', 12),
  });
  console.log('Seeded demo products and admin (admin@example.test).');
  await mongoose.disconnect();
})();