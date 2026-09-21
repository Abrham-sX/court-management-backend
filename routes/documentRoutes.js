const express = require('express');
const router = express.Router();
const documentController = require('../controllers/documentController');
const { authenticate } = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');

router.post('/', authenticate, roleCheck('admin', 'clerk', 'lawyer', 'user'), documentController.uploadDocument);
router.get('/case/:caseId', authenticate, documentController.getDocumentsByCase);
router.get('/:documentId/download', authenticate, documentController.downloadDocument);
router.post('/upload', authenticate, roleCheck('admin', 'clerk', 'lawyer', 'user'), documentController.uploadDocument);
module.exports = router;
