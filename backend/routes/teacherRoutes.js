const express = require('express');
const router = express.Router();
const teacherController = require('../controllers/teacherController');
const { authenticate, authorize } = require('../middleware/auth');
const { paginationValidation } = require('../middleware/validation');
const auditLog = require('../middleware/auditLog');

router.use(authenticate);
router.use(authorize('admin', 'head_teacher'));

router.get('/', paginationValidation, teacherController.getAllTeachers);
router.get('/stats', teacherController.getTeacherStats);
router.post('/', authorize('admin', 'head_teacher'), auditLog('TEACHER_CREATE', 'Teacher'), teacherController.createTeacher);
router.get('/:id', teacherController.getTeacherById);
router.put('/:id/approve', authorize('admin', 'head_teacher'), auditLog('TEACHER_APPROVE', 'Teacher'), teacherController.approveTeacher);
router.put('/:id/reject', authorize('admin', 'head_teacher'), auditLog('TEACHER_REJECT', 'Teacher'), teacherController.rejectTeacher);
router.put('/:id/suspend', authorize('admin', 'head_teacher'), auditLog('TEACHER_SUSPEND', 'Teacher'), teacherController.suspendTeacher);
router.put('/:id/reactivate', authorize('admin', 'head_teacher'), auditLog('TEACHER_REACTIVATE', 'Teacher'), teacherController.reactivateTeacher);
router.put('/:id/reset-password', authorize('admin', 'head_teacher'), teacherController.resetTeacherPassword);
router.put('/:id', authorize('admin', 'head_teacher'), auditLog('TEACHER_UPDATE', 'Teacher'), teacherController.updateTeacher);
router.delete('/:id', authorize('admin', 'head_teacher'), auditLog('TEACHER_DELETE', 'Teacher'), teacherController.deleteTeacher);

module.exports = router;