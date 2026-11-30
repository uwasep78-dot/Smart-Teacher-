const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticate, authorize } = require('../middleware/auth');
const { 
  registerValidation, 
  loginValidation, 
  forgotPasswordValidation, 
  resetPasswordValidation 
} = require('../middleware/validation');
const { authLimiter, registerLimiter } = require('../middleware/rateLimiter');
const auditLog = require('../middleware/auditLog');

// Self-registration is disabled: teacher accounts are created and authorized
// exclusively by the headteacher through the teacher management endpoints.
router.post('/register', (req, res) => {
  res.status(403).json({
    success: false,
    message: 'Self-registration is disabled. Teacher accounts are created by the headteacher.'
  });
});
router.post('/login', authLimiter, loginValidation, authController.login);
router.post('/logout', authenticate, authController.logout);
router.post('/refresh', authController.refreshToken);
router.post('/forgot-password', authLimiter, forgotPasswordValidation, authController.forgotPassword);
router.post('/reset-password', authLimiter, resetPasswordValidation, authController.resetPassword);
router.get('/me', authenticate, authController.getMe);
router.put('/profile', authenticate, authController.updateProfile);
router.put('/change-password', authenticate, authController.changePassword);

module.exports = router;