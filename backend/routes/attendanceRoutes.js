const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');
const { authenticate, authorize, checkTeacherApproval } = require('../middleware/auth');
const { attendanceScanValidation } = require('../middleware/validation');

router.use(authenticate);

router.get('/today', attendanceController.getToday);
router.get('/records', attendanceController.getRecords);
router.post(
  '/scan',
  authorize('teacher'),
  checkTeacherApproval,
  attendanceScanValidation,
  attendanceController.scanAttendance
);
router.post(
  '/offline-sync',
  authorize('teacher'),
  checkTeacherApproval,
  attendanceController.syncOffline
);

module.exports = router;
