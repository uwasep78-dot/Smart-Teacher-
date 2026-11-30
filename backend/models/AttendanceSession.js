const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');

const attendanceSessionSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
    unique: true,
    default: () => uuidv4()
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
  startTime: {
    type: Date,
    required: true
  },
  endTime: {
    type: Date
  },
  isActive: {
    type: Boolean,
    default: false
  },
  finalized: {
    type: Boolean,
    default: false
  },
  currentToken: {
    type: String,
    select: false
  },
  previousToken: {
    type: String,
    select: false
  },
  tokenExpiresAt: {
    type: Date,
    select: false
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  stoppedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  stoppedAt: {
    type: Date
  },
  settings: {
    gracePeriod: Number,
    closingTime: String,
    startTime: String,
    endTime: String
  }
}, {
  timestamps: true
});

attendanceSessionSchema.index({ date: 1, sessionType: 1 }, { unique: true });
attendanceSessionSchema.index({ isActive: 1 });

module.exports = mongoose.model('AttendanceSession', attendanceSessionSchema);