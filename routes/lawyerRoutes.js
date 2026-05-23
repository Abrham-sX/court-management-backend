const express = require('express');
const router = express.Router();
const lawyerController = require('../controllers/lawyerController');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/stats', authenticate, authorize(['lawyer']), lawyerController.getStats);
router.get('/cases', authenticate, authorize(['lawyer']), lawyerController.getCases);

module.exports = router;