// server.js
const express = require('express');
const cors = require('cors');
const sequelize = require('./config/database');
require('dotenv').config();

const app = express();

// CORS – allow your frontend domains
const allowedOrigins = [
  'http://localhost:5173',
  'https://court-management-system.netlify.app',
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
  origin: function (origin, callback) {
    if (
      !origin || 
      allowedOrigins.includes(origin) || 
      origin.startsWith('http://localhost:') || 
      origin.startsWith('http://127.0.0.1:')
    ) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static('uploads')); // for file access

// Import routes
const newsRoutes = require('./routes/newsRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const authRoutes = require('./routes/authRoutes');
const caseRoutes = require('./routes/caseRoutes');
const hearingRoutes = require('./routes/hearingRoutes');
const documentRoutes = require('./routes/documentRoutes');
const complaintRoutes = require('./routes/complaintRoutes');
const judgmentRoutes = require('./routes/judgmentRoutes');
const userRoutes = require('./routes/userRoutes');
const reportRoutes = require('./routes/reportRoutes');
const adminRoutes = require('./routes/adminRoutes');
const clerkRoutes = require('./routes/clerkRoutes');
const judgeRoutes = require('./routes/judgeRoutes');
const lawyerRoutes = require('./routes/lawyerRoutes');
const activityLogger = require('./middleware/activityLogger');

// Use middleware
app.use(activityLogger);

// Mount all routes under /api
app.use('/api/admin', adminRoutes);
app.use('/api/clerk', clerkRoutes);
app.use('/api/judge', judgeRoutes);
app.use('/api/lawyer', lawyerRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/cases', caseRoutes);
app.use('/api/hearings', hearingRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/judgments', judgmentRoutes);
app.use('/api/users', userRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/news', newsRoutes);
app.use('/api/notifications', notificationRoutes);

// Simple root route to confirm API is running (optional)
app.get('/api', (req, res) => {
  res.json({ message: 'Court Management API is running' });
});

// Sync database and start server
const PORT = process.env.PORT || 10000;

async function startServer() {
  try {
    await sequelize.sync({ alter: true });
    console.log('Database synced (alter:true)');
  } catch (syncErr) {
    console.warn('alter:true sync failed, falling back to sync without alter:', syncErr.message);
    try {
      await sequelize.sync();
      console.log('Database synced (no alter)');
    } catch (fallbackErr) {
      console.error('Database sync failed completely:', fallbackErr.message);
    }
  }

  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();