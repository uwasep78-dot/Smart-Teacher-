const mongoose = require('mongoose');

const scanAttemptSchema = new mongoose.Schema({
  teacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Teacher'
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  type: {
    type: String,
    required: true,
    trim: true,
    maxlength: 50
  },
  message: {
    type: String,
    trim: true,
    maxlength: 500
  },
  sessionType: {
    type: String,
    enum: ['MORNING', 'AFTERNOON']
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed
  }
}, {
  timestamps: true
});

scanAttemptSchema.index({ teacher: 1, createdAt: -1 });
scanAttemptSchema.index({ type: 1, createdAt: -1 });
scanAttemptSchema.index({ createdAt: -1 });

module.exports = mongoose.model('ScanAttempt', scanAttemptSchema);
