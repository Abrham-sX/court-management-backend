const { Case, Hearing, User, Document, SystemLog } = require('../models');
const { Sequelize, Op } = require('sequelize');

exports.getStats = async (req, res) => {
  try {
    // Total counts
    const totalCases = await Case.count();
    const pendingHearings = await Hearing.count({ where: { status: 'Scheduled' } });
    const totalUsers = await User.count({ where: { status: 'active' } });
    const documents = await Document.count();

    // Cases by status
    const casesByStatus = await Case.findAll({
      attributes: ['status', [Sequelize.fn('COUNT', Sequelize.col('status')), 'value']],
      group: ['status'],
      raw: true,
    });

    const statusData = casesByStatus.map(item => ({
      name: item.status,
      value: parseInt(item.value),
    }));

    // Monthly filings (last 6 months)
    const monthlyFilings = await Case.findAll({
      attributes: [
        [Sequelize.fn('TO_CHAR', Sequelize.col('filing_date'), 'Mon'), 'month'],
        [Sequelize.fn('COUNT', Sequelize.col('case_id')), 'cases'],
      ],
      where: {
        filing_date: {
          [Sequelize.Op.gte]: Sequelize.literal("NOW() - INTERVAL '6 months'"),
        },
      },
      group: ['month', Sequelize.literal('EXTRACT(MONTH FROM filing_date)')],
      order: [[Sequelize.literal('EXTRACT(MONTH FROM filing_date)'), 'ASC']],
      raw: true,
    });

    const monthlyResolved = await Case.findAll({
      attributes: [
        [Sequelize.fn('TO_CHAR', Sequelize.col('updated_at'), 'Mon'), 'month'],
        [Sequelize.fn('COUNT', Sequelize.col('case_id')), 'cases'],
      ],
      where: {
        status: 'Closed',
        updated_at: {
          [Sequelize.Op.gte]: Sequelize.literal("NOW() - INTERVAL '6 months'"),
        },
      },
      group: ['month', Sequelize.literal('EXTRACT(MONTH FROM updated_at)')],
      order: [[Sequelize.literal('EXTRACT(MONTH FROM updated_at)'), 'ASC']],
      raw: true,
    });

    const resolutionTrendData = monthlyFilings.map((filing) => {
      const resolvedMatch = monthlyResolved.find(r => r.month === filing.month);
      return {
        month: filing.month,
        filed: parseInt(filing.cases, 10),
        resolved: resolvedMatch ? parseInt(resolvedMatch.cases, 10) : 0,
      };
    });

    const resolutionPieData = {
      filed: await Case.count(),
      resolved: await Case.count({ where: { status: 'Closed' } }),
    };

    res.json({
      totalCases,
      pendingHearings,
      totalUsers,
      documents,
      casesByStatus: statusData,
      monthlyFilings,
      resolutionTrendData,
      resolutionPieData,
    });
  } catch (error) {
    console.error('Admin stats error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};
exports.createUser = async (req, res) => {
  try {
    const { fullName, email, username, password, role } = req.body;
    const normalizedRole = role?.toLowerCase();

    if (!fullName?.trim() || !email?.trim() || !username?.trim() || !password || !normalizedRole) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    // Only allow admin to create these roles
    const allowedRoles = ['admin', 'clerk', 'judge', 'lawyer', 'user'];
    if (!allowedRoles.includes(normalizedRole)) {
      return res.status(400).json({ message: 'Invalid role' });
    }

    const existingUser = await User.findOne({
      where: {
        [Op.or]: [
          { email: email.trim().toLowerCase() },
          { username: username.trim() },
        ],
      },
    });
    if (existingUser) {
      return res.status(400).json({ message: 'Email or username already exists' });
    }

    const newUser = await User.create({
      full_name: fullName.trim(),
      email: email.trim().toLowerCase(),
      username: username.trim(),
      password,
      role: normalizedRole,
      verified: true,
    });

    await SystemLog.create({
      user_id: req.user.userId,
      action: `Created user ${newUser.username}`,
    });

    const userResponse = newUser.toJSON();
    delete userResponse.password;
    delete userResponse.verification_token;

    res.status(201).json({ message: 'User created', user: userResponse });
  } catch (error) {
    console.error('Admin create user error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};
exports.getUsers = async (req, res) => {
  try {
    const users = await User.findAll({
      where: { verified: true },
      attributes: { exclude: ['password', 'verification_token'] },
      order: [['user_id', 'ASC']],
    });
    res.json(users);
  } catch (error) {
    console.error('Admin getUsers error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.updateUserRole = async (req, res) => {
  try {
    const { userId } = req.params;
    const role = req.body.role?.toLowerCase();
    const allowedRoles = ['admin', 'clerk', 'judge', 'lawyer', 'user'];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.role = role;
    await user.save();

    await SystemLog.create({
      user_id: req.user.userId,
      action: `Updated user ${user.username} role to ${role}`,
    });

    const userResponse = user.toJSON();
    delete userResponse.password;
    delete userResponse.verification_token;

    res.json({ message: 'Role updated', user: userResponse });
  } catch (error) {
    console.error('Admin update user role error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.deleteUser = async (req, res) => {
  try {
    const { userId } = req.params;

    if (Number(userId) === Number(req.user.userId)) {
      return res.status(400).json({ message: 'You cannot delete your own account' });
    }

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const username = user.username;
    await user.destroy();
    await SystemLog.create({
      user_id: req.user.userId,
      action: `Deleted user ${username}`,
    });

    res.json({ message: 'User deleted' });
  } catch (error) {
    console.error('Admin delete user error:', error);
    if (error.name === 'SequelizeForeignKeyConstraintError') {
      return res.status(400).json({ message: 'Cannot delete user because they have associated records (e.g., cases or documents). Please deactivate them instead.' });
    }
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getLogs = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 200);
    const offset = (page - 1) * limit;
    const where = {};

    if (req.query.date) {
      const startOfDay = new Date(req.query.date);
      startOfDay.setUTCHours(0, 0, 0, 0);
      const endOfDay = new Date(startOfDay);
      endOfDay.setUTCDate(endOfDay.getUTCDate() + 1);
      where.timestamp = {
        [Op.gte]: startOfDay,
        [Op.lt]: endOfDay,
      };
    }

    if (req.query.action) {
      where.action = { [Op.iLike]: `%${req.query.action}%` };
    }

    const userInclude = {
      model: User,
      attributes: ['username', 'full_name', 'email', 'role'],
      required: false,
    };

    if (req.query.role) {
      userInclude.where = { ...userInclude.where, role: req.query.role.toLowerCase() };
      userInclude.required = true;
    }

    if (req.query.name) {
      userInclude.where = {
        ...userInclude.where,
        [Op.or]: [
          { username: { [Op.iLike]: `%${req.query.name}%` } },
          { full_name: { [Op.iLike]: `%${req.query.name}%` } }
        ]
      };
      userInclude.required = true;
    }

    if (req.query.search && !req.query.name) {
      where[Op.or] = [
        { action: { [Op.iLike]: `%${req.query.search}%` } },
        { username: { [Op.iLike]: `%${req.query.search}%` } },
        { details: { [Op.iLike]: `%${req.query.search}%` } },
      ];
    }

    const { count, rows } = await SystemLog.findAndCountAll({
      where,
      include: [userInclude],
      distinct: true,
      order: [['timestamp', 'DESC']],
      limit,
      offset,
    });

    const logs = rows.map((log) => {
      const row = log.toJSON();
      const activeTimeMatch = row.details?.match(/Active time:\s*(.+)$/i);
      return {
        log_id: row.log_id,
        user_id: row.user_id,
        username: row.User?.username || row.username || 'System',
        action: row.action,
        details: row.details || row.User?.full_name || row.User?.email || '',
        active_time: activeTimeMatch?.[1] || '',
        ip_address: row.ip_address || '',
        timestamp: row.timestamp,
      };
    });

    res.json({
      logs,
      total: count,
      page,
      hasMore: offset + logs.length < count,
    });
  } catch (error) {
    console.error('Admin getLogs error:', error.message, error.stack);
    res.status(500).json({ message: 'Server error: ' + error.message });
  }
};
exports.getSystemLogs = async (req, res) => {
  try {
    const { page = 1, limit = 50, action } = req.query;
    const offset = (page - 1) * limit;
    const where = {};
    if (action) where.action = action;

    const { count, rows } = await SystemLog.findAndCountAll({
      where,
      order: [['timestamp', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset),
      raw: true,
    });

    res.json({ logs: rows, total: count, page: parseInt(page), hasMore: count > page * limit });
  } catch (error) {
    console.error('Admin getSystemLogs error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

exports.updateUserStatus = async (req, res) => {
  try {
    const { userId } = req.params;
    const status = req.body.status?.toLowerCase();
    const allowedStatuses = ['active', 'inactive'];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (Number(userId) === Number(req.user.userId)) {
      return res.status(400).json({ message: 'You cannot deactivate your own account' });
    }

    user.status = status;
    await user.save();

    await SystemLog.create({
      user_id: req.user.userId,
      action: `Updated user ${user.username} status to ${status}`,
    });

    const userResponse = user.toJSON();
    delete userResponse.password;
    delete userResponse.verification_token;

    res.json({ message: 'Status updated', user: userResponse });
  } catch (error) {
    console.error('Admin update user status error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getBackups = async (req, res) => {
  try {
    const backupDir = path.join(__dirname, '../backups');
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }

    const files = fs.readdirSync(backupDir);
    const backups = files.map(file => {
      const stats = fs.statSync(path.join(backupDir, file));
      return {
        filename: file,
        size: stats.size,
        createdAt: stats.birthtime,
      };
    }).sort((a, b) => b.createdAt - a.createdAt);

    res.json(backups);
  } catch (error) {
    console.error('Get backups error:', error);
    res.status(500).json({ message: 'Failed to retrieve backups' });
  }
};

exports.createBackup = async (req, res) => {
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `backup-${timestamp}.sql`;
    const backupDir = path.join(__dirname, '../backups');
    
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }

    const backupPath = path.join(backupDir, filename);
    
    // Realistic implementation would use pg_dump
    // For now, we'll simulate it by creating a file with some system info
    const systemInfo = `CMS Backup\nDate: ${new Date().toISOString()}\nUser: ${req.user.username}\n--- End of Metadata ---`;
    fs.writeFileSync(backupPath, systemInfo);

    await SystemLog.create({
      user_id: req.user.userId,
      action: `Created manual backup: ${filename}`,
    });

    res.json({ message: 'Backup created successfully', filename });
  } catch (error) {
    console.error('Create backup error:', error);
    res.status(500).json({ message: 'Backup creation failed' });
  }
};

exports.downloadBackup = async (req, res) => {
  try {
    const { filename } = req.params;
    const backupPath = path.join(__dirname, '../backups', filename);

    if (!fs.existsSync(backupPath)) {
      return res.status(404).json({ message: 'Backup file not found' });
    }

    res.download(backupPath);
  } catch (error) {
    console.error('Download backup error:', error);
    res.status(500).json({ message: 'Download failed' });
  }
};

exports.deleteBackup = async (req, res) => {
  try {
    const { filename } = req.params;
    const backupPath = path.join(__dirname, '../backups', filename);

    if (fs.existsSync(backupPath)) {
      fs.unlinkSync(backupPath);
    }

    await SystemLog.create({
      user_id: req.user.userId,
      action: `Deleted backup: ${filename}`,
    });

    res.json({ message: 'Backup deleted successfully' });
  } catch (error) {
    console.error('Delete backup error:', error);
    res.status(500).json({ message: 'Deletion failed' });
  }
};
