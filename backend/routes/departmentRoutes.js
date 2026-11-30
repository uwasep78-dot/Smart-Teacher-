const express = require('express');
const router = express.Router();
const departmentController = require('../controllers/departmentController');
const { authenticate, authorize } = require('../middleware/auth');
const { paginationValidation } = require('../middleware/validation');
const auditLog = require('../middleware/auditLog');

router.use(authenticate);

router.get('/', authorize('admin', 'head_teacher'), paginationValidation, departmentController.getAllDepartments);
router.get('/:id', authorize('admin', 'head_teacher'), departmentController.getDepartmentById);

router.use(authorize('admin'));
router.post('/', departmentController.createDepartment);
router.put('/:id', departmentController.updateDepartment);
router.delete('/:id', departmentController.deleteDepartment);

module.exports = router;