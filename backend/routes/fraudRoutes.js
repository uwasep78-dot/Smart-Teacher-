const express = require('express');
const router = express.Router();
const fraudController = require('../controllers/fraudController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);
router.use(authorize('admin', 'head_teacher'));
router.get('/', fraudController.getFraudAlerts);

module.exports = router;
