const mongoose = require('mongoose');
const AuditLog = require('../models/AuditLog');

const SENSITIVE_KEY = /(password|passwd|token|secret|authorization|cookie|api.?key|refresh|credential)/i;
const MAX_STRING_LENGTH = 500;

const sanitize = (value, depth = 0) => {
  if (value == null || typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.slice(0, MAX_STRING_LENGTH);
  if (depth >= 4) return '[TRUNCATED]';

  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitize(item, depth + 1));
  }

  if (typeof value === 'object') {
    return Object.entries(value).slice(0, 50).reduce((safe, [key, item]) => {
      safe[key] = SENSITIVE_KEY.test(key) ? '[REDACTED]' : sanitize(item, depth + 1);
      return safe;
    }, {});
  }

  return String(value).slice(0, MAX_STRING_LENGTH);
};

const auditLog = (action, resource) => {
  return (req, res, next) => {
    const originalSend = res.send;

    res.send = function(data) {
      if (req.user) {
        const resourceCandidate = req.params.id || req.body?._id;
        const resourceId = mongoose.isValidObjectId(resourceCandidate)
          ? resourceCandidate
          : undefined;

        AuditLog.create({
          user: req.user._id,
          action,
          resource,
          resourceId,
          details: {
            method: req.method,
            // Avoid persisting query-string values, which may contain credentials.
            url: req.path,
            body: req.method !== 'GET' ? sanitize(req.body || {}) : undefined,
            query: sanitize(req.query || {})
          },
          ipAddress: req.ip,
          userAgent: req.get('User-Agent')?.slice(0, 500),
          status: res.statusCode >= 200 && res.statusCode < 400 ? 'SUCCESS' : 'FAILED'
        }).catch((error) => console.error('Audit log error:', error));
      }

      return originalSend.call(this, data);
    };

    next();
  };
};

module.exports = auditLog;
