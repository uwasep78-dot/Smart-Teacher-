const express = require('express');
const router = express.Router();
const staffIdController = require('../controllers/staffIdController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);

router.get('/verify', staffIdController.verify);
router.get('/me', authorize('teacher'), staffIdController.getMine);
router.get('/:teacherRecordId', authorize('admin', 'head_teacher'), staffIdController.getForTeacher);

module.exports = router;
