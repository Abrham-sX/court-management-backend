const { User, SystemLog } = require('../models');
const { Op } = require('sequelize');
const jwt = require('jsonwebtoken');
const { sendVerificationEmail } = require('../utils/mailer');
const { logAction } = require('../utils/logger');
const crypto = require('crypto');

const formatDuration = (milliseconds) => {
  const totalSeconds = Math.max(Math.floor(milliseconds / 1000), 0);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
};

// Register
exports.register = async (req, res) => {
  try {
    const { fullName, email, username, password, accountType, lawyerIdNumber } = req.body;

    if (!fullName || !email || !username || !password) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    // Check for existing user
    const existingUser = await User.findOne({
      where: {
        [Op.or]: [{ email }, { username }]
      }
    });

    if (existingUser) {
      return res.status(400).json({ message: 'Email or username already exists' });
    }

    // Map role (frontend uses capitalized, model uses lowercase)
    const roleMap = {
      'Admin': 'admin',
      'Judge': 'judge',
      'Clerk': 'clerk',
      'Lawyer': 'lawyer',
      'User': 'user'
    };
    const role = roleMap[accountType] || 'user';

    // Validate lawyer ID number if registering as a lawyer
    if (role === 'lawyer') {
      if (!lawyerIdNumber || !lawyerIdNumber.trim()) {
        return res.status(400).json({ message: 'Lawyer ID number is required for lawyer accounts.' });
      }
    }

    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();

    const newUser = await User.create({
      full_name: fullName.trim(),
      email: email.trim().toLowerCase(),
      username: username.trim(),
      password, // hashed automatically via hook
      role,
      status: 'pending',
      verified: false,
      verification_token: verificationCode,
      lawyer_id_number: role === 'lawyer' ? lawyerIdNumber.trim() : null,
    });

    // Simulate sending 6-digit code email
    console.log(`\n=== EMAIL VERIFICATION ===\nTo: ${newUser.email}\nCode: ${verificationCode}\n==========================\n`);
    if (process.env.NODE_ENV === 'production') {
      // await sendVerificationEmail(newUser.email, verificationCode);
    }

    const userResponse = newUser.toJSON();
    delete userResponse.password;

    await logAction({
      userId: newUser.user_id,
      username: newUser.username,
      action: 'REGISTER',
      details: `Registered new ${role} account`,
      ip: req.ip,
    });

    res.status(201).json({ message: 'Verification code sent', email: newUser.email });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Login
exports.login = async (req, res) => {
  try {
    const { identifier, password } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({ message: 'Username/Email and password required' });
    }

    const user = await User.findOne({
      where: {
        [Op.or]: [
          { email: identifier },
          { username: identifier }
        ]
      }
    });

    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const validPassword = await user.validatePassword(password);
    if (!validPassword) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (user.status === 'pending') {
      return res.status(403).json({ 
        message: 'Please verify your email first',
        requiresVerification: true,
        email: user.email
      });
    }

    const token = jwt.sign(
      { userId: user.user_id, username: user.username, role: user.role },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '1d' }
    );

    const userResponse = user.toJSON();
    delete userResponse.password;
    await logAction({
      userId: user.user_id,
      username: user.username,
      action: 'LOGIN',
      details: 'User logged in',
      ip: req.ip,
    });

    res.json({ user: userResponse, accessToken: token });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Verify Email Code
exports.verifyEmail = async (req, res) => {
  try {
    const { email, code } = req.body;
    
    if (!email || !code) {
      return res.status(400).json({ message: 'Email and verification code are required' });
    }

    const user = await User.findOne({ where: { email } });
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.verified && user.status === 'active') {
      return res.status(400).json({ message: 'Email is already verified' });
    }

    if (user.verification_token !== code) {
      return res.status(400).json({ message: 'Invalid verification code' });
    }

    // Activate user
    user.verified = true;
    user.status = 'active';
    user.verification_token = null;
    await user.save();

    await logAction({
      userId: user.user_id,
      username: user.username,
      action: 'VERIFY',
      details: 'User verified email successfully',
      ip: req.ip,
    });

    res.json({ message: 'Email verified successfully. You can now login.' });
  } catch (error) {
    console.error('Verify email error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get current user
exports.getProfile = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.userId, {
      attributes: { exclude: ['password'] }
    });
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// Temporary in‑memory token store (use DB in production)
const resetTokens = new Map();

// Forgot Password – generate token and "send" email
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required' });

    const user = await User.findOne({ where: { email } });
    if (!user) {
      // Don't reveal that email doesn't exist; always return success
      return res.json({ message: 'If the email exists, a reset link has been sent.' });
    }

    // Generate random token
    const token = crypto.randomBytes(32).toString('hex');
    // Store token with expiry (1 hour)
    resetTokens.set(token, {
      userId: user.user_id,
      expires: Date.now() + 3600000,
    });

    // Simulate email – log the reset link to console
    const resetLink = `http://localhost:5173/reset-password/${token}`;
    console.log('Password reset link:', resetLink);

    res.json({ message: 'If the email exists, a reset link has been sent.' });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Reset Password – verify token and update password
exports.resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    if (!password) return res.status(400).json({ message: 'New password is required' });

    // Validate token
    const tokenData = resetTokens.get(token);
    if (!tokenData || tokenData.expires < Date.now()) {
      return res.status(400).json({ message: 'Invalid or expired token' });
    }

    const user = await User.findByPk(tokenData.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Update password (model hooks will hash it)
    user.password = password;
    await user.save();

    // Remove used token
    resetTokens.delete(token);

    res.json({ message: 'Password updated successfully. You can now login.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.logout = async (req, res) => {
  try {
    const lastLogin = await SystemLog.findOne({
      where: {
        user_id: req.user.userId,
        action: 'LOGIN',
      },
      order: [['timestamp', 'DESC']],
    });

    const activeTime = lastLogin
      ? formatDuration(Date.now() - new Date(lastLogin.timestamp).getTime())
      : 'Unknown';

    // Log the logout
    await logAction({
      userId: req.user.userId,
      username: req.user.username,
      action: 'LOGOUT',
      details: `User logged out. Active time: ${activeTime}`,
      ip: req.ip,
    });
    res.json({ message: 'Logged out' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};
