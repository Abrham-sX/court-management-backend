const express = require('express');
const router = express.Router();
const hearingController = require('../controllers/hearingController');
const { authenticate } = require('../middleware/auth');

router.post('/', authenticate, hearingController.scheduleHearing);
router.get('/case/:caseId', authenticate, hearingController.getHearingsByCase);
router.patch('/:hearingId/status', authenticate, hearingController.updateHearingStatus);
router.put('/:hearingId', authenticate, hearingController.rescheduleHearing);
router.get('/upcoming', authenticate, hearingController.getUpcomingHearings);

module.exports = router;