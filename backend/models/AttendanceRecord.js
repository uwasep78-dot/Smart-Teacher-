const mongoose = require('mongoose');

const attendanceRecordSchema = new mongoose.Schema({
  teacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Teacher',
    required: true
  },
  session: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AttendanceSession'
  },
  sessionType: {
    type: String,
    enum: ['MORNING', 'AFTERNOON'],
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  dayKey: {
    type: String,
    required: true,
    index: true
  },
  checkIn: {
    time: Date,
    token: String,
    ipAddress: String,
    userAgent: String,
    location: {
      latitude: Number,
      longitude: Number
    }
  },
  checkOut: {
    time: Date,
    token: String,
    ipAddress: String,
    userAgent: String,
    location: {
      latitude: Number,
      longitude: Number
    }
  },
  status: {
    type: String,
    enum: ['PRESENT', 'LATE', 'ABSENT', 'ON_LEAVE', 'PENDING_REVIEW'],
    default: 'ABSENT'
  },
  source: {
    type: String,
    enum: ['ONLINE', 'OFFLINE_SYNC', 'MANUAL', 'SYSTEM', 'LEAVE'],
    default: 'ONLINE'
  },
  verification: {
    method: { type: String },
    verified: { type: Boolean },
    distanceMeters: { type: Number },
    latitude: { type: Number },
    longitude: { type: Number },
    accuracy: { type: Number },
    reason: { type: String },
    checkedAt: { type: Date },
    syncedAt: { type: Date }
  },
  pendingReview: {
    type: Boolean,
    default: false
  },
  workingDuration: {
    type: String,
    default: '0h 0m'
  },
  isManualEntry: {
    type: Boolean,
    default: false
  },
  manualEntryReason: {
    type: String
  },
  manualEntryBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  leaveRequest: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'LeaveRequest'
  }
}, {
  timestamps: true
});

attendanceRecordSchema.index({ teacher: 1, dayKey: 1, sessionType: 1 }, { unique: true });
attendanceRecordSchema.index({ session: 1 });
attendanceRecordSchema.index({ date: 1 });
attendanceRecordSchema.index({ status: 1 });
attendanceRecordSchema.index({ dayKey: 1, status: 1 });

module.exports = mongoose.model('AttendanceRecord', attendanceRecordSchema);