const express = require('express');
const router = express.Router();
const clerkController = require('../controllers/clerkController');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/stats', authenticate, authorize(['clerk', 'admin']), clerkController.getStats);

module.exports = router;