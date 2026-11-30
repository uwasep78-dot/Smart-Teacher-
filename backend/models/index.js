const User = require('./User');
const Teacher = require('./Teacher');
const Department = require('./Department');
const SchoolSettings = require('./SchoolSettings');
const AttendanceSession = require('./AttendanceSession');
const AttendanceRecord = require('./AttendanceRecord');
const LeaveRequest = require('./LeaveRequest');
const Notification = require('./Notification');
const AuditLog = require('./AuditLog');
const EmergencyAlert = require('./EmergencyAlert');
const ScanAttempt = require('./ScanAttempt');

module.exports = {
  User,
  Teacher,
  Department,
  SchoolSettings,
  AttendanceSession,
  AttendanceRecord,
  LeaveRequest,
  Notification,
  AuditLog,
  EmergencyAlert,
  ScanAttempt
};