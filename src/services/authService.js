'use strict';
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { verifyGoogleIdToken } = require('./googleAuth');
const { issueSession, rotateSession, revokeByRawToken } = require('./tokenService');

async function register({ email, password, name }) {
  if (await User.exists({ email })) throw new ApiError(409, 'Email already registered');
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ email, name, passwordHash });
  return issueSession(user);
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  // Same message for unknown email, wrong password, or Google-only account (no enumeration).
  const ok = user && user.passwordHash && await bcrypt.compare(password, user.passwordHash);
  if (!ok) throw new ApiError(401, 'Invalid email or password');
  return issueSession(user);
}

// DECISION (new): an existing account is linked to Google only when Google reports the
// email as verified (enforced in verifyGoogleIdToken).
async function loginWithGoogle(idToken) {
  const profile = await verifyGoogleIdToken(idToken);
  let user = await User.findOne({ googleSub: profile.googleSub });
  if (!user) {
    user = await User.findOne({ email: profile.email });
    if (user && user.googleSub && user.googleSub !== profile.googleSub) {
      throw new ApiError(409, 'This email is linked to a different Google account');
    }
    if (user) {
      user.googleSub = profile.googleSub;
      await user.save();
    } else {
      user = await User.create({ email: profile.email, name: profile.name, googleSub: profile.googleSub });
    }
  }
  return issueSession(user);
}

function refresh(rawToken) {
  return rotateSession(rawToken);
}

function logout(rawToken) {
  return revokeByRawToken(rawToken);
}

module.exports = { register, login, loginWithGoogle, refresh, logout };