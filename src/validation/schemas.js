'use strict';
const { z } = require('zod');

const CATEGORIES = ['cpu', 'gpu', 'ram', 'storage', 'motherboard', 'psu', 'case'];
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

const address = z.object({
  line1: z.string().min(1).max(200),
  city: z.string().min(1).max(100),
  postalCode: z.string().min(1).max(20),
  country: z.string().min(2).max(100),
});

const productFields = z.object({
  sku: z.string().min(1).max(50),
  name: z.string().min(1).max(200),
  brand: z.string().min(1).max(100),
  category: z.enum(CATEGORIES),
  description: z.string().max(5000).optional(),
  price: z.number().min(0).max(1000000),
  imageUrl: z.string().url().max(2048)
    .refine((u) => u.startsWith('https://'), 'Image URL must use HTTPS')
    .optional(),
  stock: z.number().int().min(0).max(1000000),
  status: z.enum(['draft', 'active', 'archived']),
});

// Create: status defaults to 'active'. Patch: no defaults, so omitted fields stay unchanged.
const productCreateSchema = productFields.extend({
  status: z.enum(['draft', 'active', 'archived']).default('active'),
});
const productPatchSchema = productFields.partial();

const registerSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(10).max(128),
  name: z.string().min(1).max(120),
});
const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
});
const googleSchema = z.object({
  idToken: z.string().min(20).max(4096),
});

const addCartItemSchema = z.object({
  productId: objectId,
  quantity: z.number().int().min(1).max(99).default(1),
});
const updateCartItemSchema = z.object({
  quantity: z.number().int().min(0).max(99),
});

const placeOrderSchema = z.object({ shippingAddress: address });

module.exports = {
  CATEGORIES, objectId, address,
  productCreateSchema, productPatchSchema,
  registerSchema, loginSchema, googleSchema,
  addCartItemSchema, updateCartItemSchema, placeOrderSchema,
}; 