'use strict';
require('dotenv').config();

const required = ['MONGO_URI', 'JWT_SECRET'];
const missing = required.filter((k) => !process.env[k]);
if (process.env.NODE_ENV !== 'test' && missing.length) {
  throw new Error(`Missing environment variables: ${missing.join(', ')}`);
}
if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters');
}

module.exports = {
  port: Number(process.env.PORT) || 3000,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET || 'test-secret-only-for-jest-runs-0123456789',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:4200',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  cookieSecure: process.env.NODE_ENV === 'production',
};  
