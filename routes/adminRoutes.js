const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/stats', authenticate, authorize(['admin']), adminController.getStats);
router.get('/users', authenticate, authorize(['admin']), adminController.getUsers);
router.post('/users', authenticate, authorize(['admin']), adminController.createUser);
router.patch('/users/:userId/role', authenticate, authorize(['admin']), adminController.updateUserRole);
router.patch('/users/:userId/status', authenticate, authorize(['admin']), adminController.updateUserStatus);
router.delete('/users/:userId', authenticate, authorize(['admin']), adminController.deleteUser);
router.get('/logs', authenticate, authorize(['admin']), adminController.getLogs);
router.get('/backups', authenticate, authorize(['admin']), adminController.getBackups);
router.post('/backup', authenticate, authorize(['admin']), adminController.createBackup);
router.get('/backups/:filename', authenticate, authorize(['admin']), adminController.downloadBackup);
router.delete('/backups/:filename', authenticate, authorize(['admin']), adminController.deleteBackup);

module.exports = router;
