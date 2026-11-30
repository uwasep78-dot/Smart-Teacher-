const express = require('express');
const router = express.Router();
const sessionController = require('../controllers/sessionController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);

router.get('/current', sessionController.getCurrentSession);
router.post('/start', authorize('admin', 'head_teacher'), sessionController.startSession);
router.post('/stop', authorize('admin', 'head_teacher'), sessionController.stopSession);
router.post('/remind', authorize('admin', 'head_teacher'), sessionController.remindMissing);

module.exports = router;
