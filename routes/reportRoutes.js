const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { authenticate, authorize } = require('../middleware/auth');

// All authenticated users can generate basic reports
router.get('/generate', authenticate, reportController.generateReport);

// Only admin/clerk can get advanced report options
router.get('/options', authenticate, authorize(['admin', 'clerk']), reportController.getReportOptions);

module.exports = router;