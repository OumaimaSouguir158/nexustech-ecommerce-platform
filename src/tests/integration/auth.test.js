'use strict';
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const { createApp } = require('../../src/app');
const User = require('../../src/models/User');
const RefreshToken = require('../../src/models/RefreshToken');

jest.setTimeout(180000);
const PASSWORD = 'password-123-long';
const EMAIL = 'session@example.test';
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
  await Promise.all([User.deleteMany({}), RefreshToken.deleteMany({})]);
  await User.create({ email: EMAIL, name: 'Session User', passwordHash: await bcrypt.hash(PASSWORD, 12) });
});

function refreshCookie(res) {
  const cookies = res.headers['set-cookie'] || [];
  const found = cookies.find((c) => c.startsWith('nt_refresh='));
  return found ? found.split(';')[0] : null;
}

async function login() {
  return request(app).post('/api/v1/auth/login').send({ email: EMAIL, password: PASSWORD });
}

test('login returns an access token and sets an HttpOnly refresh cookie, not in the body', async () => {
  const res = await login();
  expect(res.status).toBe(200);
  expect(typeof res.body.token).toBe('string');
  expect(res.body).not.toHaveProperty('refreshToken');
  const setCookie = res.headers['set-cookie'].find((c) => c.startsWith('nt_refresh='));
  expect(setCookie).toMatch(/HttpOnly/i);
  expect(setCookie).toMatch(/SameSite=Strict/i);
});

test('refresh rotates the token and the old token is then rejected (reuse detection)', async () => {
  const first = await login();
  const oldCookie = refreshCookie(first);

  const rotated = await request(app).post('/api/v1/auth/refresh').set('Cookie', oldCookie);
  expect(rotated.status).toBe(200);
  const newCookie = refreshCookie(rotated);
  expect(newCookie).not.toBe(oldCookie);

  // Replaying the consumed token must fail and revoke the successor too.
  const replay = await request(app).post('/api/v1/auth/refresh').set('Cookie', oldCookie);
  expect(replay.status).toBe(401);
  const successor = await request(app).post('/api/v1/auth/refresh').set('Cookie', newCookie);
  expect(successor.status).toBe(401);
});

test('refresh without a cookie returns 401', async () => {
  const res = await request(app).post('/api/v1/auth/refresh');
  expect(res.status).toBe(401);
});

test('stored refresh tokens are hashed, not plaintext', async () => {
  const res = await login();
  const raw = refreshCookie(res).split('=')[1];
  const stored = await RefreshToken.findOne({});
  expect(stored.tokenHash).not.toBe(raw);
  expect(stored.tokenHash).toMatch(/^[a-f\d]{64}$/);
});

test('logout revokes the session so its refresh token no longer works', async () => {
  const res = await login();
  const cookie = refreshCookie(res);
  const out = await request(app).post('/api/v1/auth/logout').set('Cookie', cookie);
  expect(out.status).toBe(204);
  const after = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);
  expect(after.status).toBe(401);
});