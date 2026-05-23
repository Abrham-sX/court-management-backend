const express = require('express');
const router = express.Router();
const judgmentController = require('../controllers/judgmentController');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/case/:caseId', authenticate, authorize(['judge']), judgmentController.getJudgment);
router.post('/case/:caseId', authenticate, authorize(['judge']), judgmentController.saveJudgment);
router.get('/case-detail/:caseIdOrNumber', authenticate, authorize(['judge']), judgmentController.getCaseForJudge);

module.exports = router;