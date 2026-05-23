const express = require('express');
const router = express.Router();
const complaintController = require('../controllers/complaintController');
const { authenticate } = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');

router.post('/', authenticate, roleCheck('user', 'lawyer'), complaintController.createComplaint);
router.put('/:id', authenticate, roleCheck('clerk', 'admin'), complaintController.updateComplaintStatus);
module.exports = router;
