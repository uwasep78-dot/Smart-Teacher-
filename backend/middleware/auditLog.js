const AuditLog = require('../models/AuditLog');

const auditLog = (action, resource) => {
  return async (req, res, next) => {
    const originalSend = res.send;
    
    res.send = function(data) {
      const statusCode = res.statusCode;
      const isSuccess = statusCode >= 200 && statusCode < 400;
      
      if (req.user) {
        AuditLog.create({
          user: req.user._id,
          action,
          resource,
          resourceId: req.params.id || req.body._id,
          details: {
            method: req.method,
            url: req.originalUrl,
            body: req.method !== 'GET' ? req.body : undefined,
            query: req.query
          },
          ipAddress: req.ip,
          userAgent: req.get('User-Agent'),
          status: isSuccess ? 'SUCCESS' : 'FAILED'
        }).catch(err => console.error('Audit log error:', err));
      }
      
      originalSend.call(this, data);
    };
    
    next();
  };
};

module.exports = auditLog;