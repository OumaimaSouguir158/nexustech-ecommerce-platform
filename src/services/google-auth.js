'use strict';
const { OAuth2Client } = require('google-auth-library');
const config = require('../config');
const ApiError = require('../utils/ApiError');

// verifyIdToken checks the signature (against Google's published keys),
// audience (our client ID), issuer and expiry. We never trust unsigned client data.
const client = new OAuth2Client(config.googleClientId);

async function verifyGoogleIdToken(idToken) {
  if (!config.googleClientId) {
    throw new ApiError(503, 'Google sign-in is not configured on this server');
  }
  let payload;
  try {
    const ticket = await client.verifyIdToken({ idToken, audience: config.googleClientId });
    payload = ticket.getPayload();
  } catch {
    throw new ApiError(401, 'Invalid Google credential');
  }
  if (!payload || !payload.sub || !payload.email || payload.email_verified !== true) {
    throw new ApiError(401, 'Google account email is not verified');
  }
  return {
    googleSub: payload.sub,
    email: payload.email.toLowerCase(),
    name: (payload.name || payload.email.split('@')[0]).slice(0, 120),
  };
}

module.exports = { verifyGoogleIdToken };