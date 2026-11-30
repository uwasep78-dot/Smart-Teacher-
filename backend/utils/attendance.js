const jwt = require('jsonwebtoken');
const SchoolSettings = require('../models/SchoolSettings');
const AttendanceSession = require('../models/AttendanceSession');
const AttendanceRecord = require('../models/AttendanceRecord');
const Teacher = require('../models/Teacher');
const LeaveRequest = require('../models/LeaveRequest');

const TOKEN_TTL_SECONDS = 10;
const TOKEN_WINDOW_MS = TOKEN_TTL_SECONDS * 1000;

const pad = (value) => String(value).padStart(2, '0');

const dayKey = (date = new Date()) => {
  const value = new Date(date);
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
};

const dayRange = (date = new Date()) => {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
};

const timeLabel = (date = new Date()) => {
  const value = new Date(date);
  return `${pad(value.getHours())}:${pad(value.getMinutes())}`;
};

const minutesFromTime = (value, fallback = 0) => {
  if (!/^\d{1,2}:\d{2}$/.test(String(value || ''))) return fallback;
  const [hours, minutes] = String(value).split(':').map(Number);
  return hours * 60 + minutes;
};

const getSettings = async () => {
  let settings = await SchoolSettings.findOne({ isActive: true });
  if (!settings) settings = await SchoolSettings.findOne();
  return settings;
};

const sessionConfig = (settings, type) => {
  const config = type === 'AFTERNOON' ? settings?.afternoonSession : settings?.morningSession;
  return {
    startTime: config?.startTime || (type === 'AFTERNOON' ? '13:00' : '08:00'),
    endTime: config?.endTime || (type === 'AFTERNOON' ? '17:00' : '12:00'),
    gracePeriod: Number(config?.gracePeriod ?? 10),
    closingTime: config?.closingTime || (type === 'AFTERNOON' ? '14:00' : '09:00')
  };
};

const statusForCheckIn = (config, when = new Date()) => {
  const nowMinutes = when.getHours() * 60 + when.getMinutes();
  const graceEnd = minutesFromTime(config.startTime, 480) + config.gracePeriod;
  return nowMinutes <= graceEnd ? 'PRESENT' : 'LATE';
};

const isPastClosing = (config, when = new Date()) => {
  const nowMinutes = when.getHours() * 60 + when.getMinutes();
  return nowMinutes > minutesFromTime(config.closingTime, 540);
};

const formatDuration = (minutes) => {
  const total = Math.max(0, Math.round(minutes || 0));
  return `${Math.floor(total / 60)}h ${total % 60}m`;
};

const workedMinutes = (checkIn, checkOut) => {
  if (!checkIn || !checkOut) return 0;
  return Math.max(0, Math.round((new Date(checkOut) - new Date(checkIn)) / 60000));
};

const toRad = (value) => (value * Math.PI) / 180;

const distanceMeters = (lat1, lon1, lat2, lon2) => {
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
};

const verifyGeofence = (settings, location) => {
  const geo = settings?.geofence || {};
  if (!geo.enabled) {
    return { verification: { method: 'GPS_DISABLED', verified: true } };
  }
  const lat = Number(location?.latitude);
  const lng = Number(location?.longitude);
  if (!location || Number.isNaN(lat) || Number.isNaN(lng)) {
    return { error: 'Location is required for attendance. Enable location access and try again.' };
  }
  if (geo.latitude == null || geo.longitude == null) {
    return { error: 'The school location is not configured. Ask the headteacher to update School Settings.' };
  }
  const distance = distanceMeters(lat, lng, geo.latitude, geo.longitude);
  if (distance > geo.radiusMeters) {
    return {
      error: `Check-in rejected: you are ${distance} m from school and must be within ${geo.radiusMeters} m.`,
      distanceMeters: distance
    };
  }
  return {
    verification: {
      method: 'GPS',
      verified: true,
      distanceMeters: distance,
      latitude: lat,
      longitude: lng,
      accuracy: location.accuracy == null ? null : Math.round(Number(location.accuracy)),
      checkedAt: new Date()
    }
  };
};

const staffIdToken = (teacher) => jwt.sign(
  { staffId: teacher.teacherId, teacherRecordId: String(teacher._id), name: teacher.fullName },
  process.env.JWT_SECRET,
  { expiresIn: '365d' }
);

const serializeTeacher = (teacher) => {
  if (!teacher) return null;
  if (typeof teacher === 'string') return { _id: teacher };
  if (!teacher.fullName) return { _id: teacher._id };
  const department = teacher.department && typeof teacher.department === 'object'
    ? { _id: teacher.department._id, name: teacher.department.name, code: teacher.department.code }
    : teacher.department || null;
  return {
    _id: teacher._id,
    fullName: teacher.fullName,
    teacherId: teacher.teacherId,
    department,
    subject: teacher.subject,
    status: teacher.status,
    profilePicture: teacher.profilePicture
  };
};

const serializeRecord = (record) => {
  if (!record) return null;
  const value = record.toObject ? record.toObject() : record;
  return {
    _id: value._id,
    teacher: serializeTeacher(value.teacher),
    session: value.session,
    sessionType: value.sessionType,
    date: value.date,
    checkIn: value.checkIn?.time ? timeLabel(value.checkIn.time) : null,
    checkOut: value.checkOut?.time ? timeLabel(value.checkOut.time) : null,
    checkInAt: value.checkIn?.time || null,
    checkOutAt: value.checkOut?.time || null,
    status: value.status,
    source: value.source,
    verification: value.verification,
    pendingReview: value.pendingReview,
    workingDuration: value.workingDuration || '0h 0m',
    isManualEntry: value.isManualEntry,
    leaveRequest: value.leaveRequest,
    createdAt: value.createdAt
  };
};

const finalizeSession = async (session, when = new Date(), settings = null) => {
  if (!session || session.finalized) return;
  const activeSettings = settings || await getSettings();
  const sessionDay = dayRange(session.date);
  const teachers = await Teacher.find({ status: 'APPROVED' }).select('_id user');

  const leaves = await LeaveRequest.find({
    status: 'APPROVED',
    startDate: { $lt: sessionDay.end },
    endDate: { $gte: sessionDay.start }
  }).select('teacher _id');

  const leaveByTeacher = new Map(leaves.map((leave) => [String(leave.teacher), leave._id]));
  const existing = await AttendanceRecord.find({
    dayKey: dayKey(session.date),
    sessionType: session.sessionType
  }).select('teacher');
  const existingTeachers = new Set(existing.map((record) => String(record.teacher)));

  const missing = teachers.filter((teacher) => !existingTeachers.has(String(teacher._id)));
  if (missing.length) {
    await AttendanceRecord.bulkWrite(missing.map((teacher) => {
      const leaveRequest = leaveByTeacher.get(String(teacher._id));
      return {
        updateOne: {
          filter: {
            teacher: teacher._id,
            dayKey: dayKey(session.date),
            sessionType: session.sessionType
          },
          update: {
            $setOnInsert: {
              teacher: teacher._id,
              session: session._id,
              sessionType: session.sessionType,
              date: session.date,
              dayKey: dayKey(session.date),
              status: leaveRequest ? 'ON_LEAVE' : 'ABSENT',
              source: leaveRequest ? 'LEAVE' : 'SYSTEM',
              workingDuration: '0h 0m',
              leaveRequest,
              checkIn: {},
              checkOut: {}
            }
          },
          upsert: true
        }
      };
    }));
  }

  session.isActive = false;
  session.finalized = true;
  session.endTime = when;
  session.stoppedAt = when;
  await session.save();
};

// Ends check-in before the closing time without creating absences. The
// session stays unfinalized so absences are generated once the deadline passes.
const closeSessionEarly = async (session, when = new Date()) => {
  if (!session) return;
  session.isActive = false;
  session.finalized = false;
  session.endTime = when;
  session.stoppedAt = when;
  await session.save();
};

const finalizeExpiredSessions = async (when = new Date()) => {
  const sessions = await AttendanceSession.find({
    $or: [{ isActive: true }, { finalized: { $ne: true } }]
  });
  if (!sessions.length) return;
  const settings = await getSettings();
  for (const session of sessions) {
    const sameDay = dayKey(session.date) === dayKey(when);
    const config = sessionConfig(settings, session.sessionType);
    if (!sameDay && new Date(session.date) < new Date(when)) {
      await finalizeSession(session, when, settings);
      continue;
    }
    if (sameDay && isPastClosing(config, when)) {
      await finalizeSession(session, when, settings);
    }
  }
};

module.exports = {
  TOKEN_TTL_SECONDS,
  TOKEN_WINDOW_MS,
  dayKey,
  dayRange,
  timeLabel,
  minutesFromTime,
  getSettings,
  sessionConfig,
  statusForCheckIn,
  isPastClosing,
  formatDuration,
  workedMinutes,
  distanceMeters,
  verifyGeofence,
  staffIdToken,
  serializeTeacher,
  serializeRecord,
  finalizeSession,
  closeSessionEarly,
  finalizeExpiredSessions
};
