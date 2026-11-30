const rateLimit = require('express-rate-limit');

const createRateLimiter = (windowMs, max, message) => {
  return rateLimit({
    windowMs,
    max,
    message: {
      success: false,
      message
    },
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.ip,
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        message
      });
    }
  });
};

const authLimiter = createRateLimiter(
  15 * 60 * 1000,
  10,
  'Too many authentication attempts, please try again later'
);

const apiLimiter = createRateLimiter(
  15 * 60 * 1000,
  100,
  'Too many requests, please try again later'
);

const qrScanLimiter = createRateLimiter(
  60 * 1000,
  5,
  'Too many scan attempts, please wait'
);

const registerLimiter = createRateLimiter(
  60 * 60 * 1000,
  5,
  'Too many registration attempts, please try again later'
);

module.exports = {
  authLimiter,
  apiLimiter,
  qrScanLimiter,
  registerLimiter
};