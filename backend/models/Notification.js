const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  type: {
    type: String,
    enum: [
      'ATTENDANCE_CHECK_IN',
      'ATTENDANCE_CHECK_OUT',
      'LATE_ARRIVAL',
      'ACCOUNT_APPROVED',
      'ACCOUNT_REJECTED',
      'LEAVE_REQUESTED',
      'LEAVE_APPROVED',
      'LEAVE_REJECTED',
      'SESSION_STARTED',
      'SESSION_ENDED',
      'ATTENDANCE_REMINDER',
      'EMERGENCY',
      'OFFLINE_SYNC',
      'GENERAL'
    ],
    required: true
  },
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200
  },
  message: {
    type: String,
    required: true,
    trim: true,
    maxlength: 1000
  },
  relatedEntity: {
    entityType: {
      type: String,
      enum: ['AttendanceRecord', 'LeaveRequest', 'AttendanceSession', 'Teacher', 'User']
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId
    }
  },
  isRead: {
    type: Boolean,
    default: false
  },
  readAt: {
    type: Date
  }
}, {
  timestamps: true
});

notificationSchema.index({ recipient: 1, isRead: 1 });
notificationSchema.index({ recipient: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);