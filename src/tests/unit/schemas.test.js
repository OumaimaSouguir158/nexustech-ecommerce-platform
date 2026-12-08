'use strict';
// Tests the real schemas used by the routes. No database required.
const {
  addCartItemSchema, productPatchSchema, productCreateSchema, googleSchema,
} = require('../../src/validation/schemas');

const VALID_ID = '64b7f0c2a1b2c3d4e5f6a7b8';

describe('cart add-item schema', () => {
  test('accepts a valid ObjectId and quantity', () => {
    expect(addCartItemSchema.safeParse({ productId: VALID_ID, quantity: 2 }).success).toBe(true);
  });
  test('defaults quantity to 1', () => {
    const r = addCartItemSchema.safeParse({ productId: VALID_ID });
    expect(r.data.quantity).toBe(1);
  });
  test('rejects quantity above 99', () => {
    expect(addCartItemSchema.safeParse({ productId: VALID_ID, quantity: 100 }).success).toBe(false);
  });
  test('rejects a malformed product id', () => {
    expect(addCartItemSchema.safeParse({ productId: 'not-an-id', quantity: 1 }).success).toBe(false);
  });
});

describe('product schemas (mass-assignment and status regression)', () => {
  test('patch does not inject a default status', () => {
    const r = productPatchSchema.safeParse({ price: 10 });
    expect(r.success).toBe(true);
    expect(r.data).not.toHaveProperty('status');
  });
  test('create defaults status to active', () => {
    const r = productCreateSchema.safeParse({
      sku: 'X-1', name: 'X', brand: 'B', category: 'cpu', price: 1, stock: 1,
    });
    expect(r.data.status).toBe('active');
  });
  test('unknown fields are stripped (mass-assignment defence)', () => {
    const r = productCreateSchema.safeParse({
      sku: 'X-1', name: 'X', brand: 'B', category: 'cpu', price: 1, stock: 1, reserved: 999,
    });
    expect(r.data).not.toHaveProperty('reserved');
  });
  test('rejects a non-HTTPS image URL', () => {
    const r = productPatchSchema.safeParse({ imageUrl: 'http://example.test/a.png' });
    expect(r.success).toBe(false);
  });
});

describe('google schema', () => {
  test('requires an idToken string', () => {
    expect(googleSchema.safeParse({}).success).toBe(false);
  });
}); 

