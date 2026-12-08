'use strict';
const jwt = require('jsonwebtoken');
const config = require('../config');
const ApiError = require('../utils/ApiError');

// Access tokens: HS256 with a server-side secret, 15-minute lifetime.
// NEW ENGINEERING DECISION (not original work): HS256 is acceptable for a
// single-service deployment; a multi-service system would use RS256 or ES256.
const ALGORITHM = 'HS256';

function signAccessToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, {
    algorithm: ALGORITHM,
    expiresIn: config.jwtExpiresIn,
    issuer: 'nexustech-api',
    audience: 'nexustech-web',
  });
}

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new ApiError(401, 'Authentication required'));
  try {
    req.user = jwt.verify(token, config.jwtSecret, {
      algorithms: [ALGORITHM],
      issuer: 'nexustech-api',
      audience: 'nexustech-web',
    });
    next();
  } catch {
    next(new ApiError(401, 'Invalid or expired token'));
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new ApiError(403, 'Forbidden'));
    }
    next();
  };
}

module.exports = { signAccessToken, authenticate, requireRole };
