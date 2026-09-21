const express = require('express');
const router = express.Router();
const judgeController = require('../controllers/judgeController');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/stats', authenticate, authorize(['judge']), judgeController.getStats);
router.get('/cases', authenticate, authorize(['judge']), judgeController.getCases);
router.patch('/cases/:caseId/status', authenticate, authorize(['judge']), judgeController.updateCaseStatus);

module.exports = router;
