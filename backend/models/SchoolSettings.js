const mongoose = require('mongoose');

const schoolSettingsSchema = new mongoose.Schema({
  schoolName: {
    type: String,
    required: [true, 'School name is required'],
    trim: true,
    maxlength: 200
  },
  schoolCode: {
    type: String,
    required: [true, 'School code is required'],
    unique: true,
    trim: true,
    uppercase: true,
    maxlength: 20
  },
  address: {
    type: String,
    trim: true
  },
  phone: {
    type: String,
    trim: true
  },
  email: {
    type: String,
    trim: true,
    lowercase: true
  },
  logo: {
    type: String,
    default: ''
  },
  workingDays: {
    type: [String],
    enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    default: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
  },
  morningSession: {
    startTime: {
      type: String,
      required: true,
      default: '08:00'
    },
    endTime: {
      type: String,
      required: true,
      default: '12:00'
    },
    gracePeriod: {
      type: Number,
      required: true,
      default: 10
    },
    closingTime: {
      type: String,
      required: true,
      default: '09:00'
    }
  },
  afternoonSession: {
    startTime: {
      type: String,
      required: true,
      default: '13:00'
    },
    endTime: {
      type: String,
      required: true,
      default: '17:00'
    },
    gracePeriod: {
      type: Number,
      required: true,
      default: 10
    },
    closingTime: {
      type: String,
      required: true,
      default: '14:00'
    }
  },
  timezone: {
    type: String,
    default: 'UTC'
  },
  academicYear: {
    label: { type: String, default: '2026/2027' },
    startDate: { type: String, default: '2026-09-01' },
    endDate: { type: String, default: '2027-06-30' }
  },
  geofence: {
    enabled: { type: Boolean, default: false },
    label: { type: String, default: '' },
    latitude: { type: Number },
    longitude: { type: Number },
    radiusMeters: { type: Number, default: 250, min: 20, max: 5000 }
  },
  notificationPreferences: {
    attendanceReminders: { type: Boolean, default: true },
    lateArrivalAlerts: { type: Boolean, default: true },
    leaveRequestAlerts: { type: Boolean, default: true },
    emergencyAlerts: { type: Boolean, default: true },
    emailNotifications: { type: Boolean, default: false }
  },
  security: {
    sessionTimeoutMinutes: { type: Number, default: 480 },
    maxLoginAttempts: { type: Number, default: 5 },
    requireStrongPassword: { type: Boolean, default: true }
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('SchoolSettings', schoolSettingsSchema);