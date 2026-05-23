const { SystemLog } = require('../models');

exports.logAction = async ({ userId, username, action, details, ip }) => {
  try {
    await SystemLog.create({
      user_id: userId || null,
      username: username || 'System',
      action,
      details: details || '',
      ip_address: ip || '',
      timestamp: new Date(),
    });
  } catch (error) {
    console.error('Logging error:', error);
  }
};