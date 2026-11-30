const express = require('express');
const router = express.Router();
const performanceController = require('../controllers/performanceController');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);
router.get('/', performanceController.getPerformance);

module.exports = router;
