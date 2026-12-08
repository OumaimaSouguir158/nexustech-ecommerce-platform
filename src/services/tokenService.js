'use strict';
const crypto = require('crypto');
const RefreshToken = require('../models/RefreshToken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { signAccessToken } = require('../middleware/auth');

const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const REUSE_MESSAGE = 'Refresh token reuse detected; session revoked';

function hashToken(raw) {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

async function createRefreshToken(userId, family) {
  const raw = crypto.randomBytes(32).toString('base64url');
  await RefreshToken.create({
    user: userId,
    family,
    tokenHash: hashToken(raw),
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
  });
  return raw;
}

// Starts a new session family (login, registration, Google sign-in).
async function issueSession(user) {
  const family = crypto.randomUUID();
  const refreshToken = await createRefreshToken(user._id, family);
  return { user, accessToken: signAccessToken(user), refreshToken };
}

async function revokeFamily(family) {
  await RefreshToken.updateMany(
    { family, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

// Rotation: consumes the presented token and issues a successor in the same family.
async function rotateSession(raw) {
  if (typeof raw !== 'string' || raw.length === 0) {
    throw new ApiError(401, 'Refresh token required');
  }
  const doc = await RefreshToken.findOne({ tokenHash: hashToken(raw) });
  if (!doc) throw new ApiError(401, 'Invalid refresh token');

  // Presenting an already-consumed token means it was copied or replayed.
  if (doc.revokedAt) {
    await revokeFamily(doc.family);
    throw new ApiError(401, REUSE_MESSAGE);
  }
  if (doc.expiresAt <= new Date()) throw new ApiError(401, 'Refresh token expired');

  // Atomic claim: only one concurrent request can consume this token.
  const claimed = await RefreshToken.findOneAndUpdate(
    { _id: doc._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
  if (!claimed) {
    await revokeFamily(doc.family);
    throw new ApiError(401, REUSE_MESSAGE);
  }

  const user = await User.findById(doc.user);
  if (!user) throw new ApiError(401, 'Account no longer exists');

  const refreshToken = await createRefreshToken(user._id, doc.family);
  return { user, accessToken: signAccessToken(user), refreshToken };
}

// Logout: revokes the whole family the presented token belongs to.
async function revokeByRawToken(raw) {
  if (typeof raw !== 'string' || raw.length === 0) return;
  const doc = await RefreshToken.findOne({ tokenHash: hashToken(raw) });
  if (doc) await revokeFamily(doc.family);
}

module.exports = {
  hashToken, issueSession, rotateSession, revokeByRawToken, REFRESH_TTL_MS,
};  


