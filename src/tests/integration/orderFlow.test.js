'use strict';
// Requires mongodb-memory-server (downloads a MongoDB binary on first run).
// Uses a single-member replica set because multi-document transactions need one.
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const { createApp } = require('../../src/app');
const Product = require('../../src/models/Product');
const User = require('../../src/models/User');
const Cart = require('../../src/models/Cart');
const Order = require('../../src/models/Order');
const InventoryMovement = require('../../src/models/InventoryMovement');

jest.setTimeout(180000);
const PASSWORD = 'password-123-long';
const ADDRESS = { line1: '1 Test St', city: 'Testville', postalCode: '00000', country: 'Testland' };
let replset;
let app;

beforeAll(async () => {
  replset = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replset.getUri());
  await Product.init(); // ensure indexes (including the text index) exist
  app = createApp();
});

afterAll(async () => {
  await mongoose.disconnect();
  await replset.stop();
});

beforeEach(async () => {
  await Promise.all([
    Product.deleteMany({}), User.deleteMany({}), Cart.deleteMany({}),
    Order.deleteMany({}), InventoryMovement.deleteMany({}),
  ]);
});

async function createCustomer(email) {
  await User.create({ email, name: 'Test Customer', passwordHash: await bcrypt.hash(PASSWORD, 12) });
  const res = await request(app).post('/api/v1/auth/login').send({ email, password: PASSWORD });
  expect(res.status).toBe(200);
  return { Authorization: `Bearer ${res.body.token}` };
}

function makeProduct(overrides = {}) {
  return Product.create({
    sku: `GPU-${Math.random().toString(36).slice(2, 8)}`.toUpperCase(),
    name: 'Test GPU', brand: 'Test', category: 'gpu', price: 100, stock: 1, ...overrides,
  });
}

test('concurrent checkouts cannot oversell the last unit', async () => {
  const product = await makeProduct({ stock: 1 });
  const alice = await createCustomer('alice@example.test');
  const bob = await createCustomer('bob@example.test');

  // Both customers can add the unit to their carts while stock is still free.
  expect((await request(app).post('/api/v1/cart/items').set(alice)
    .send({ productId: String(product._id), quantity: 1 })).status).toBe(201);
  expect((await request(app).post('/api/v1/cart/items').set(bob)
    .send({ productId: String(product._id), quantity: 1 })).status).toBe(201);

  // Checkout happens at the same time. Exactly one order may succeed.
  const [a, b] = await Promise.all([
    request(app).post('/api/v1/orders').set(alice).send({ shippingAddress: ADDRESS }),
    request(app).post('/api/v1/orders').set(bob).send({ shippingAddress: ADDRESS }),
  ]);
  const statuses = [a.status, b.status].sort();
  expect(statuses).toEqual([201, 409]);

  const fresh = await Product.findById(product._id);
  expect(fresh.reserved).toBe(1);
  expect(fresh.stock).toBe(1);
});

test('adding more than available stock to the cart is rejected', async () => {
  const product = await makeProduct({ stock: 1 });
  const token = await createCustomer('carol@example.test');
  const res = await request(app).post('/api/v1/cart/items').set(token)
    .send({ productId: String(product._id), quantity: 2 });
  expect(res.status).toBe(409);
});

test('checkout with an empty cart returns 400', async () => {
  const token = await createCustomer('dave@example.test');
  const res = await request(app).post('/api/v1/orders').set(token).send({ shippingAddress: ADDRESS });
  expect(res.status).toBe(400);
});

test('a customer cannot read another customer\'s order (BOLA/IDOR)', async () => {
  const product = await makeProduct({ stock: 5 });
  const owner = await createCustomer('owner@example.test');
  const other = await createCustomer('other@example.test');
  await request(app).post('/api/v1/cart/items').set(owner)
    .send({ productId: String(product._id), quantity: 1 });
  const placed = await request(app).post('/api/v1/orders').set(owner).send({ shippingAddress: ADDRESS });
  expect(placed.status).toBe(201);

  const res = await request(app).get(`/api/v1/orders/${placed.body._id}`).set(other);
  expect(res.status).toBe(404);
});

test('a customer cannot call admin endpoints (function-level authorization)', async () => {
  const token = await createCustomer('eve@example.test');
  const res = await request(app).get('/api/v1/admin/orders').set(token);
  expect(res.status).toBe(403);
});

test('an invalid ObjectId in the URL returns 400, not 500', async () => {
  const token = await createCustomer('frank@example.test');
  const res = await request(app).get('/api/v1/orders/not-an-id').set(token);
  expect(res.status).toBe(400);
});

test('Google sign-in rejects a request without an ID token', async () => {
  const res = await request(app).post('/api/v1/auth/google').send({});
  expect(res.status).toBe(400);
});

test('Google sign-in rejects a forged or unsigned token', async () => {
  const res = await request(app).post('/api/v1/auth/google')
    .send({ idToken: 'eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.' });
  // 401 if Google-library verification runs; 503 if GOOGLE_CLIENT_ID is unset in the test env.
  expect([401, 503]).toContain(res.status);
});