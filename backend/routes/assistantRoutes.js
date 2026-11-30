const express = require('express');
const router = express.Router();
const assistantController = require('../controllers/assistantController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);
router.use(authorize('admin', 'head_teacher'));
router.get('/query', assistantController.query);

module.exports = router;
