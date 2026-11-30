const express = require('express');
const router = express.Router();
const leaveController = require('../controllers/leaveController');
const { authenticate, authorize, checkTeacherApproval } = require('../middleware/auth');
const { leaveRequestValidation } = require('../middleware/validation');

router.use(authenticate);

router.get('/', leaveController.getLeaveRequests);
router.post('/', authorize('teacher'), checkTeacherApproval, leaveRequestValidation, leaveController.createLeaveRequest);
router.get('/:id/document', leaveController.getLeaveDocument);
router.patch('/:id', authorize('admin', 'head_teacher'), leaveController.updateLeaveStatus);
router.post('/remind-pending', authorize('admin', 'head_teacher'), leaveController.remindPendingLeave);

module.exports = router;
