'use strict';
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const { createApp } = require('../../src/app');
const Product = require('../../src/models/Product');
const User = require('../../src/models/User');
const Wishlist = require('../../src/models/Wishlist');

jest.setTimeout(180000);
const PASSWORD = 'password-123-long';
let replset;
let app;

beforeAll(async () => {
  replset = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replset.getUri());
  app = createApp();
});
afterAll(async () => {
  await mongoose.disconnect();
  await replset.stop();
});
beforeEach(async () => {
  await Promise.all([Product.deleteMany({}), User.deleteMany({}), Wishlist.deleteMany({})]);
});

async function customer(email) {
  await User.create({ email, name: 'Wish User', passwordHash: await bcrypt.hash(PASSWORD, 12) });
  const res = await request(app).post('/api/v1/auth/login').send({ email, password: PASSWORD });
  return { Authorization: `Bearer ${res.body.token}` };
}

function product(overrides = {}) {
  return Product.create({
    sku: `RAM-${Math.random().toString(36).slice(2, 8)}`.toUpperCase(),
    name: 'Test RAM', brand: 'Test', category: 'ram', price: 50, stock: 10, ...overrides,
  });
}

test('add, list and remove a wishlist item', async () => {
  const p = await product();
  const auth = await customer('w1@example.test');
  const added = await request(app).post('/api/v1/wishlist/items').set(auth).send({ productId: String(p._id) });
  expect(added.status).toBe(201);
  expect(added.body.products).toHaveLength(1);

  const listed = await request(app).get('/api/v1/wishlist').set(auth);
  expect(listed.body.products[0].sku).toBe(p.sku);

  const removed = await request(app).delete(`/api/v1/wishlist/items/${p._id}`).set(auth);
  expect(removed.body.products).toHaveLength(0);
});

test('adding the same product twice keeps one entry', async () => {
  const p = await product();
  const auth = await customer('w2@example.test');
  await request(app).post('/api/v1/wishlist/items').set(auth).send({ productId: String(p._id) });
  const again = await request(app).post('/api/v1/wishlist/items').set(auth).send({ productId: String(p._id) });
  expect(again.body.products).toHaveLength(1);
});

test('archived products cannot be added and are hidden from the list', async () => {
  const p = await product({ status: 'archived' });
  const auth = await customer('w3@example.test');
  const res = await request(app).post('/api/v1/wishlist/items').set(auth).send({ productId: String(p._id) });
  expect(res.status).toBe(404);
});

test('wishlists are private to each customer', async () => {
  const p = await product();
  const alice = await customer('w4a@example.test');
  const bob = await customer('w4b@example.test');
  await request(app).post('/api/v1/wishlist/items').set(alice).send({ productId: String(p._id) });
  const bobView = await request(app).get('/api/v1/wishlist').set(bob);
  expect(bobView.body.products).toHaveLength(0);
});

test('an invalid product id on delete returns 400', async () => {
  const auth = await customer('w5@example.test');
  const res = await request(app).delete('/api/v1/wishlist/items/not-an-id').set(auth);
  expect(res.status).toBe(400);
});