const express = require('express');
const router = express.Router();
const emergencyController = require('../controllers/emergencyController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);

router.get('/', emergencyController.getAlerts);
router.post('/', authorize('admin', 'head_teacher'), emergencyController.createAlert);
router.patch('/:id/resolve', authorize('admin', 'head_teacher'), emergencyController.resolveAlert);

module.exports = router;
