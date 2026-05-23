const express = require('express');
const router = express.Router();
const newsController = require('../controllers/newsController');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/', newsController.getNews);
router.post('/generate', authenticate, authorize(['admin']), newsController.generateNewsDraft);
router.post(
  '/',
  authenticate,
  authorize(['admin']),
  newsController.uploadNewsImage,
  newsController.createNews
);
router.delete('/:id', authenticate, authorize(['admin']), newsController.deleteNews);

module.exports = router;
