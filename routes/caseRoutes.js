const express = require('express');
const router = express.Router();
const caseController = require('../controllers/caseController');
const { authenticate } = require('../middleware/auth');
const { upload } = require('../utils/helpers');

// Public route - track case by number (no auth required)
router.get('/track/:caseNumber', caseController.trackCase);

// Protected routes
router.post('/', authenticate, upload.single('document'), caseController.registerCase);
router.get('/', authenticate, caseController.getAllCases);
router.get('/recent', authenticate, caseController.getRecentCases);
router.get('/active', authenticate, caseController.getActiveCases);
router.get('/number/:caseNumber', authenticate, caseController.getCaseByNumber);
router.get('/my', authenticate, caseController.getMyCases);
router.get('/:id', authenticate, caseController.getCaseById);
router.patch('/:id/assign', authenticate, caseController.assignJudge);
router.patch('/:id/status', authenticate, caseController.updateStatus);
module.exports = router;
