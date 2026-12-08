'use strict';
const router = require('express').Router();
const config = require('../config');
const { validate } = require('../middleware/validate');
const authService = require('../services/authService');
const { REFRESH_TTL_MS } = require('../services/tokenService');
const { registerSchema, loginSchema, googleSchema } = require('../validation/schemas');

const REFRESH_COOKIE = 'nt_refresh';
const REFRESH_PATH = '/api/v1/auth';

function cookieOptions() {
  return {
    httpOnly: true,               // not readable from JavaScript
    secure: config.cookieSecure,  // HTTPS only in production
    sameSite: 'strict',           // not sent on cross-site requests (CSRF mitigation)
    path: REFRESH_PATH,           // sent only to auth endpoints
  };
}

// The refresh token travels only in the cookie. The response body carries the access token.
function sendSession(res, status, session) {
  res.cookie(REFRESH_COOKIE, session.refreshToken, { ...cookieOptions(), maxAge: REFRESH_TTL_MS });
  res.status(status).json({ user: session.user, token: session.accessToken });
}

router.post('/register', validate(registerSchema), async (req, res, next) => {
  try { sendSession(res, 201, await authService.register(req.body)); } catch (err) { next(err); }
});

router.post('/login', validate(loginSchema), async (req, res, next) => {
  try { sendSession(res, 200, await authService.login(req.body)); } catch (err) { next(err); }
});

router.post('/google', validate(googleSchema), async (req, res, next) => {
  try { sendSession(res, 200, await authService.loginWithGoogle(req.body.idToken)); } catch (err) { next(err); }
});

// Rotates the refresh token. Requires Content-Type: application/json, which cross-site
// forms cannot send, as a second CSRF layer alongside SameSite=Strict.
router.post('/refresh', async (req, res, next) => {
  try {
    sendSession(res, 200, await authService.refresh(req.cookies && req.cookies[REFRESH_COOKIE]));
  } catch (err) {
    res.clearCookie(REFRESH_COOKIE, cookieOptions());
    next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    await authService.logout(req.cookies && req.cookies[REFRESH_COOKIE]);
    res.clearCookie(REFRESH_COOKIE, cookieOptions());
    res.status(204).end();
  } catch (err) { next(err); }
});

module.exports = router;