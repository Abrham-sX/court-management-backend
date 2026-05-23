const { SystemLog } = require('../models');

const actionName = (method, path) => {
  const resource = path
    .replace(/^\/api\//, '')
    .replace(/\/\d+(?=\/|$)/g, '/:id')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toUpperCase();

  const verb = {
    GET: 'VIEW',
    POST: 'CREATE',
    PUT: 'UPDATE',
    PATCH: 'UPDATE',
    DELETE: 'DELETE',
  }[method] || method;

  return `${verb}_${resource || 'RESOURCE'}`;
};

const activityLogger = (req, res, next) => {
  res.on('finish', async () => {
    // Log ALL successful requests from authenticated users
    if (res.statusCode >= 400) return;
    if (!req.user) return;

    // Skip logging the logs endpoint itself to avoid infinite loops
    if (/^\/api\/admin\/logs/.test(req.path) && req.method === 'GET') return;

    try {
      await SystemLog.create({
        user_id: req.user?.userId || req.user?.user_id || null,
        username: req.user?.username || 'System',
        action: actionName(req.method, req.path),
        details: `${req.method} ${req.originalUrl}`,
        ip_address: req.ip,
      });
    } catch (error) {
      console.error('Activity logging error:', error);
    }
  });

  next();
};

module.exports = activityLogger;
