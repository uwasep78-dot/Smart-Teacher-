const express = require('express');
const router = express.Router();
const schoolSettingsController = require('../controllers/schoolSettingsController');
const { authenticate, authorize } = require('../middleware/auth');
const auditLog = require('../middleware/auditLog');

router.use(authenticate);

router.get('/basic', schoolSettingsController.getBasicSettings);
router.get('/', authorize('admin', 'head_teacher'), schoolSettingsController.getSchoolSettings);
router.put('/', authorize('admin', 'head_teacher'), auditLog('SCHOOL_SETTINGS_UPDATE', 'SchoolSettings'), schoolSettingsController.updateSchoolSettings);

module.exports = router;