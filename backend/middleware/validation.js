const { body, param, query, validationResult } = require('express-validator');

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }
  next();
};

const registerValidation = [
  body('fullName')
    .trim()
    .notEmpty()
    .withMessage('Full name is required')
    .isLength({ max: 100 })
    .withMessage('Full name cannot exceed 100 characters'),
  body('teacherId')
    .trim()
    .notEmpty()
    .withMessage('Teacher ID is required')
    .isLength({ max: 20 })
    .withMessage('Teacher ID cannot exceed 20 characters'),
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email')
    .normalizeEmail(),
  body('phone')
    .optional()
    .matches(/^\+?[\d\s().-]{7,20}$/)
    .withMessage('Please provide a valid phone number'),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
  body('confirmPassword')
    .custom((value, { req }) => value === req.body.password)
    .withMessage('Passwords do not match'),
  body('department')
    .notEmpty()
    .withMessage('Department is required')
    .isMongoId()
    .withMessage('Invalid department ID'),
  body('subject')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Subject cannot exceed 100 characters'),
  handleValidationErrors
];

const loginValidation = [
  body('identifier')
    .notEmpty()
    .withMessage('Email or Teacher ID is required')
    .trim(),
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
  handleValidationErrors
];

const forgotPasswordValidation = [
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email')
    .normalizeEmail(),
  handleValidationErrors
];

const resetPasswordValidation = [
  body('token')
    .notEmpty()
    .withMessage('Reset token is required'),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
  body('confirmPassword')
    .custom((value, { req }) => value === req.body.password)
    .withMessage('Passwords do not match'),
  handleValidationErrors
];

const departmentValidation = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Department name is required')
    .isLength({ max: 100 })
    .withMessage('Department name cannot exceed 100 characters'),
  body('code')
    .trim()
    .notEmpty()
    .withMessage('Department code is required')
    .isLength({ max: 10 })
    .withMessage('Department code cannot exceed 10 characters')
    .matches(/^[A-Z0-9]+$/)
    .withMessage('Department code must contain only uppercase letters and numbers'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  handleValidationErrors
];

const schoolSettingsValidation = [
  body('schoolName')
    .trim()
    .notEmpty()
    .withMessage('School name is required')
    .isLength({ max: 200 })
    .withMessage('School name cannot exceed 200 characters'),
  body('schoolCode')
    .trim()
    .notEmpty()
    .withMessage('School code is required')
    .isLength({ max: 20 })
    .withMessage('School code cannot exceed 20 characters')
    .matches(/^[A-Z0-9]+$/)
    .withMessage('School code must contain only uppercase letters and numbers'),
  body('workingDays')
    .optional()
    .isArray()
    .withMessage('Working days must be an array'),
  body('workingDays.*')
    .optional()
    .isIn(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
    .withMessage('Invalid working day'),
  body('morningSession.startTime')
    .optional()
    .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Invalid time format (HH:MM)'),
  body('morningSession.endTime')
    .optional()
    .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Invalid time format (HH:MM)'),
  body('morningSession.gracePeriod')
    .optional()
    .isInt({ min: 0, max: 120 })
    .withMessage('Grace period must be between 0 and 120 minutes'),
  body('morningSession.closingTime')
    .optional()
    .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Invalid time format (HH:MM)'),
  body('afternoonSession.startTime')
    .optional()
    .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Invalid time format (HH:MM)'),
  body('afternoonSession.endTime')
    .optional()
    .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Invalid time format (HH:MM)'),
  body('afternoonSession.gracePeriod')
    .optional()
    .isInt({ min: 0, max: 120 })
    .withMessage('Grace period must be between 0 and 120 minutes'),
  body('afternoonSession.closingTime')
    .optional()
    .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Invalid time format (HH:MM)'),
  handleValidationErrors
];

const leaveRequestValidation = [
  body('leaveType')
    .isIn(['SICK', 'PERSONAL', 'VACATION', 'MATERNITY', 'PATERNITY', 'BEREAVEMENT', 'OTHER'])
    .withMessage('Invalid leave type'),
  body('startDate')
    .isISO8601()
    .withMessage('Invalid start date format'),
  body('endDate')
    .isISO8601()
    .withMessage('Invalid end date format')
    .custom((value, { req }) => new Date(value) >= new Date(req.body.startDate))
    .withMessage('End date must be after start date'),
  body('reason')
    .trim()
    .notEmpty()
    .withMessage('Reason is required')
    .isLength({ max: 1000 })
    .withMessage('Reason cannot exceed 1000 characters'),
  handleValidationErrors
];

const attendanceScanValidation = [
  body('token')
    .notEmpty()
    .withMessage('QR token is required')
    .isLength({ min: 32, max: 4096 })
    .withMessage('Invalid token format'),
  handleValidationErrors
];

const manualAttendanceValidation = [
  body('teacherId')
    .notEmpty()
    .withMessage('Teacher ID is required')
    .isMongoId()
    .withMessage('Invalid teacher ID'),
  body('sessionId')
    .notEmpty()
    .withMessage('Session ID is required')
    .isMongoId()
    .withMessage('Invalid session ID'),
  body('checkInTime')
    .optional()
    .isISO8601()
    .withMessage('Invalid check-in time format'),
  body('checkOutTime')
    .optional()
    .isISO8601()
    .withMessage('Invalid check-out time format'),
  body('status')
    .optional()
    .isIn(['PRESENT', 'LATE', 'ABSENT', 'ON_LEAVE'])
    .withMessage('Invalid status'),
  body('reason')
    .trim()
    .notEmpty()
    .withMessage('Reason is required for manual entry')
    .isLength({ max: 500 })
    .withMessage('Reason cannot exceed 500 characters'),
  handleValidationErrors
];

const paginationValidation = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  handleValidationErrors
];

module.exports = {
  registerValidation,
  loginValidation,
  forgotPasswordValidation,
  resetPasswordValidation,
  departmentValidation,
  schoolSettingsValidation,
  leaveRequestValidation,
  attendanceScanValidation,
  manualAttendanceValidation,
  paginationValidation,
  handleValidationErrors
};