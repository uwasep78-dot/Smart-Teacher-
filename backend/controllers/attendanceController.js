const jwt = require('jsonwebtoken');
const AttendanceRecord = require('../models/AttendanceRecord');
const AttendanceSession = require('../models/AttendanceSession');
const Teacher = require('../models/Teacher');
const AuditLog = require('../models/AuditLog');
const ScanAttempt = require('../models/ScanAttempt');
const {
  TOKEN_WINDOW_MS,
  dayKey,
  dayRange,
  timeLabel,
  getSettings,
  sessionConfig,
  statusForCheckIn,
  isPastClosing,
  formatDuration,
  workedMinutes,
  verifyGeofence,
  serializeRecord,
  finalizeExpiredSessions
} = require('../utils/attendance');
const { notifyUser, notifyManagers } = require('../utils/notify');
const { rotationWindow } = require('./sessionController');

const logAttempt = (teacher, user, type, message, payload = {}) => {
  ScanAttempt.create({
    teacher: teacher?._id,
    user: user?._id,
    type,
    message,
    sessionType: payload.sessionType,
    metadata: payload.metadata
  }).catch(() => {});
};

const currentTeacher = async (req) => {
  if (req.teacher) return req.teacher;
  return Teacher.findOne({ user: req.user._id });
};

const findTodayRecord = (teacherId, sessionType) => AttendanceRecord.findOne({
  teacher: teacherId,
  dayKey: dayKey(),
  sessionType
});

const parseToken = (token, { ignoreExpiration = false } = {}) => jwt.verify(
  token,
  process.env.JWT_SECRET,
  ignoreExpiration ? { ignoreExpiration: true } : undefined
);

const auditScan = (teacher, user, action, details, req) => AuditLog.create({
  user: user._id,
  action,
  resource: 'AttendanceRecord',
  resourceId: teacher?._id,
  details,
  ipAddress: req.ip,
  userAgent: req.get('User-Agent')
}).catch(() => {});

exports.scanAttendance = async (req, res) => {
  try {
    const { token, location } = req.body || {};
    const teacher = await currentTeacher(req);
    if (!teacher || teacher.status !== 'APPROVED') {
      return res.status(403).json({ success: false, message: 'Your teacher account is not approved' });
    }

    const settings = await getSettings();
    await finalizeExpiredSessions();

    const session = await AttendanceSession.findOne({ isActive: true }).sort({ startTime: -1 });
    if (!session) {
      logAttempt(teacher, req.user, 'NO_ACTIVE_SESSION', 'Scanned without an active session');
      return res.status(400).json({ success: false, message: 'There is no active attendance session' });
    }

    let payload;
    try {
      payload = parseToken(token);
    } catch (error) {
      logAttempt(teacher, req.user, 'EXPIRED_TOKEN', 'Scanned an expired QR token', { sessionType: session.sessionType });
      return res.status(400).json({
        success: false,
        message: error.name === 'TokenExpiredError'
          ? 'QR code expired. Please scan the current code.'
          : 'Invalid QR code. Please scan the code displayed by the headteacher.'
      });
    }

    if (String(payload.sid) !== String(session._id)) {
      logAttempt(teacher, req.user, 'WRONG_SESSION', 'Scanned a QR code from an old session', { sessionType: session.sessionType });
      return res.status(400).json({ success: false, message: 'This QR code belongs to an old session' });
    }

    if (payload.win !== rotationWindow()) {
      logAttempt(teacher, req.user, 'EXPIRED_TOKEN', 'Scanned a QR token outside its 10 second window', { sessionType: session.sessionType });
      return res.status(400).json({ success: false, message: 'QR code expired. Please scan the current code.' });
    }

    if (payload.type !== session.sessionType) {
      return res.status(400).json({ success: false, message: 'This QR code is for a different session' });
    }

    const now = new Date();
    const config = sessionConfig(settings, session.sessionType);
    if (isPastClosing(config, now)) {
      await finalizeExpiredSessions();
      return res.status(400).json({ success: false, message: 'Attendance is closed for this session. Absences have been finalized.' });
    }

    const existing = await findTodayRecord(teacher._id, session.sessionType);

    if (existing?.checkOut?.time) {
      logAttempt(teacher, req.user, 'DUPLICATE_CHECK_IN', 'Attempted to scan after attendance was completed', {
        sessionType: session.sessionType,
        metadata: { recordId: existing._id }
      });
      return res.status(400).json({ success: false, message: 'Attendance already completed for today' });
    }

    const geofence = verifyGeofence(settings, location);
    if (geofence.error) {
      logAttempt(teacher, req.user, 'OUT_OF_ZONE', geofence.error, {
        sessionType: session.sessionType,
        metadata: { distanceMeters: geofence.distanceMeters }
      });
      return res.status(400).json({
        success: false,
        message: geofence.error,
        data: { distanceMeters: geofence.distanceMeters, verification: { method: 'GPS', verified: false } }
      });
    }

    if (existing?.checkIn?.time) {
      existing.checkOut = {
        time: now,
        token,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        location: location ? { latitude: location.latitude, longitude: location.longitude } : undefined
      };
      existing.workingDuration = formatDuration(workedMinutes(existing.checkIn.time, now));
      await existing.save();
      await notifyUser(
        req.user._id,
        'ATTENDANCE_CHECK_OUT',
        'Check-out recorded',
        `Your check-out at ${timeLabel(now)} was recorded.`,
        { entityType: 'AttendanceRecord', entityId: existing._id }
      );
      await auditScan(teacher, req.user, 'ATTENDANCE_CHECK_OUT', { time: now }, req);
      return res.json({
        success: true,
        message: 'Check-out recorded successfully!',
        data: { action: 'check-out', record: serializeRecord(existing), verification: geofence.verification }
      });
    }

    const status = statusForCheckIn(config, now);
    let record;
    if (existing) {
      existing.session = session._id;
      existing.checkIn = {
        time: now,
        token,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        location: location ? { latitude: location.latitude, longitude: location.longitude } : undefined
      };
      existing.status = status;
      existing.source = 'ONLINE';
      existing.verification = geofence.verification;
      existing.pendingReview = false;
      record = await existing.save();
    } else {
      try {
        record = await AttendanceRecord.create({
          teacher: teacher._id,
          session: session._id,
          sessionType: session.sessionType,
          date: now,
          dayKey: dayKey(now),
          checkIn: {
            time: now,
            token,
            ipAddress: req.ip,
            userAgent: req.get('User-Agent'),
            location: location ? { latitude: location.latitude, longitude: location.longitude } : undefined
          },
          status,
          source: 'ONLINE',
          verification: geofence.verification
        });
      } catch (error) {
        if (error.code === 11000) {
          return res.status(400).json({ success: false, message: 'Attendance already recorded for today' });
        }
        throw error;
      }
    }

    await notifyUser(
      req.user._id,
      'ATTENDANCE_CHECK_IN',
      'Check-in recorded',
      `Your ${session.sessionType.toLowerCase()} check-in at ${timeLabel(now)} was recorded as ${status}.`,
      { entityType: 'AttendanceRecord', entityId: record._id }
    );

    if (status === 'LATE' && settings?.notificationPreferences?.lateArrivalAlerts !== false) {
      await notifyManagers(
        'LATE_ARRIVAL',
        'Late arrival recorded',
        `${teacher.fullName} checked in late at ${timeLabel(now)}.`,
        { entityType: 'AttendanceRecord', entityId: record._id }
      );
    }

    await auditScan(teacher, req.user, 'ATTENDANCE_CHECK_IN', { status, time: now }, req);

    res.json({
      success: true,
      message: 'Check-in recorded successfully!',
      data: {
        action: 'check-in',
        record: serializeRecord(record),
        verification: geofence.verification
      }
    });
  } catch (error) {
    console.error('Scan attendance error:', error);
    res.status(500).json({ success: false, message: 'Failed to record attendance' });
  }
};

exports.syncOffline = async (req, res) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items.slice(0, 25) : [];
    if (!items.length) {
      return res.status(400).json({ success: false, message: 'No offline attendance items to sync' });
    }

    const teacher = await currentTeacher(req);
    if (!teacher) {
      return res.status(403).json({ success: false, message: 'Only teachers can sync attendance' });
    }

    const settings = await getSettings();
    const activeSession = await AttendanceSession.findOne({ isActive: true }).sort({ startTime: -1 });

    const results = [];

    for (const item of items) {
      const clientId = item?.clientId || null;
      if (!clientId) {
        results.push({ clientId: null, status: 'REJECTED', message: 'Missing client id' });
        continue;
      }

      let sessionType = item?.sessionType === 'AFTERNOON' ? 'AFTERNOON' : 'MORNING';
      let verified = false;
      let reason = '';
      let session = activeSession;
      let scannedAt = new Date(item?.scannedAt);
      if (Number.isNaN(scannedAt.getTime())) scannedAt = new Date();

      try {
        const payload = parseToken(item.token, { ignoreExpiration: true });
        sessionType = payload.type === 'AFTERNOON' ? 'AFTERNOON' : 'MORNING';
        session = await AttendanceSession.findById(payload.sid);
        if (!session) {
          reason = 'The session for this offline scan no longer exists';
        } else if (String(session._id) !== String(payload.sid)) {
          reason = 'The session for this offline scan is invalid';
        } else if (payload.win !== rotationWindow(scannedAt.getTime())) {
          reason = 'The QR token was not valid at the recorded scan time';
        } else if (Math.abs(Date.now() - scannedAt.getTime()) > 30 * 60 * 1000) {
          reason = 'The offline scan is older than the allowed sync window';
        } else if (!session.isActive || (activeSession && String(activeSession._id) !== String(session._id))) {
          reason = 'The session for this offline scan is no longer active';
        } else {
          const config = sessionConfig(settings, session.sessionType);
          if (isPastClosing(config, scannedAt)) {
            reason = 'The scan time is after the session closing time';
          } else {
            const geofence = verifyGeofence(settings, item.location);
            if (geofence.error) {
              reason = geofence.error;
            } else {
              verified = true;
              item.verification = geofence.verification;
            }
          }
        }
      } catch (error) {
        reason = 'The offline QR token signature could not be verified';
      }

      const existing = await findTodayRecord(teacher._id, sessionType);

      if (!verified) {
        if (!existing) {
          await AttendanceRecord.create({
            teacher: teacher._id,
            session: session?._id,
            sessionType,
            date: scannedAt,
            dayKey: dayKey(scannedAt),
            status: 'PENDING_REVIEW',
            source: 'OFFLINE_SYNC',
            pendingReview: true,
            workingDuration: '0h 0m',
            verification: {
              method: 'GPS_OFFLINE_QUEUE',
              verified: false,
              reason,
              syncedAt: new Date()
            }
          });
        }
        logAttempt(teacher, req.user, 'OFFLINE_UNVERIFIED', `Offline attendance needs review: ${reason}`, { sessionType });
        await notifyUser(
          req.user._id,
          'ATTENDANCE_REMINDER',
          'Offline attendance needs review',
          'An offline scan could not be verified. It is marked as pending review and was not counted as present.',
          { entityType: 'Teacher', entityId: teacher._id }
        );
        results.push({
          clientId,
          status: 'PENDING_REVIEW',
          message: 'Could not verify this offline scan. It was not counted as present.'
        });
        continue;
      }

      if (existing?.checkOut?.time) {
        results.push({ clientId, status: 'REJECTED', message: 'Attendance already completed for today' });
        continue;
      }

      const config = sessionConfig(settings, session.sessionType);
      const status = statusForCheckIn(config, scannedAt);
      const verification = { ...item.verification, method: 'GPS_OFFLINE_QUEUE', verified: true, syncedAt: new Date() };

      if (existing) {
        existing.session = session._id;
        existing.checkIn = {
          time: scannedAt,
          token: item.token,
          location: item.location ? { latitude: item.location.latitude, longitude: item.location.longitude } : undefined
        };
        existing.status = status;
        existing.source = 'OFFLINE_SYNC';
        existing.verification = verification;
        existing.pendingReview = false;
        existing.workingDuration = '0h 0m';
        if (item.action === 'check-out') {
          existing.checkOut = { time: scannedAt, token: item.token };
          existing.workingDuration = formatDuration(workedMinutes(scannedAt, scannedAt));
        }
        await existing.save();
      } else {
        await AttendanceRecord.create({
          teacher: teacher._id,
          session: session._id,
          sessionType,
          date: scannedAt,
          dayKey: dayKey(scannedAt),
          checkIn: {
            time: scannedAt,
            token: item.token,
            location: item.location ? { latitude: item.location.latitude, longitude: item.location.longitude } : undefined
          },
          status,
          source: 'OFFLINE_SYNC',
          verification,
          workingDuration: '0h 0m'
        });
      }

      await notifyUser(
        req.user._id,
        'ATTENDANCE_CHECK_IN',
        'Offline attendance synced',
        `Your offline scan from ${timeLabel(scannedAt)} was verified and synced.`,
        { entityType: 'Teacher', entityId: teacher._id }
      );

      results.push({
        clientId,
        status: 'SYNCED',
        message: 'Verified and synced',
        verification
      });
    }

    res.json({ success: true, message: 'Offline sync processed', data: { results } });
  } catch (error) {
    console.error('Offline sync error:', error);
    res.status(500).json({ success: false, message: 'Failed to process offline attendance' });
  }
};

exports.getToday = async (req, res) => {
  try {
    if (req.user.role !== 'teacher') {
      return res.json({ success: true, data: { today: null } });
    }
    const teacher = await currentTeacher(req);
    if (!teacher) {
      return res.json({ success: true, data: { today: null } });
    }

    await finalizeExpiredSessions();
    const record = await AttendanceRecord.findOne({
      teacher: teacher._id,
      dayKey: dayKey()
    }).sort({ date: -1 });

    res.json({
      success: true,
      data: {
        today: record
          ? {
            checkIn: record.checkIn?.time ? timeLabel(record.checkIn.time) : null,
            checkOut: record.checkOut?.time ? timeLabel(record.checkOut.time) : null,
            status: record.status,
            workingDuration: record.workingDuration,
            record: serializeRecord(record)
          }
          : { checkIn: null, checkOut: null, status: 'NOT_CHECKED_IN' }
      }
    });
  } catch (error) {
    console.error('Get today attendance error:', error);
    res.status(500).json({ success: false, message: 'Failed to load today attendance' });
  }
};

exports.getRecords = async (req, res) => {
  try {
    await finalizeExpiredSessions();

    const {
      page = 1,
      limit = 100,
      status,
      department,
      sessionType,
      search,
      date,
      startDate,
      endDate,
      teacherId,
      teacherRecordId
    } = req.query;

    const query = {};

    if (req.user.role === 'teacher') {
      const teacher = await currentTeacher(req);
      if (!teacher) return res.json({ success: true, data: { records: [], total: 0 } });
      query.teacher = teacher._id;
    } else {
      const requestedTeacher = teacherId || teacherRecordId;
      if (requestedTeacher) query.teacher = requestedTeacher;
    }

    if (status) query.status = status;
    if (sessionType) query.sessionType = sessionType;

    if (date) {
      const { start, end } = dayRange(new Date(date));
      query.date = { $gte: start, $lt: end };
    } else if (startDate || endDate) {
      const range = {};
      if (startDate) range.$gte = dayRange(new Date(startDate)).start;
      if (endDate) range.$lt = dayRange(new Date(endDate)).end;
      query.date = range;
    }

    if (department) {
      const teachers = await Teacher.find({ department }).select('_id');
      query.teacher = query.teacher
        ? query.teacher
        : { $in: teachers.map((teacher) => teacher._id) };
    }

    if (search) {
      const teachers = await Teacher.find({
        $or: [
          { fullName: { $regex: search, $options: 'i' } },
          { teacherId: { $regex: search, $options: 'i' } }
        ]
      }).select('_id');
      query.teacher = { $in: teachers.map((teacher) => teacher._id) };
    }

    const pageNumber = Math.max(1, parseInt(page, 10) || 1);
    const pageSize = Math.min(500, Math.max(1, parseInt(limit, 10) || 100));

    const [records, total] = await Promise.all([
      AttendanceRecord.find(query)
        .populate({
          path: 'teacher',
          select: 'fullName teacherId department subject status',
          populate: { path: 'department', select: 'name code' }
        })
        .sort({ date: -1 })
        .skip((pageNumber - 1) * pageSize)
        .limit(pageSize),
      AttendanceRecord.countDocuments(query)
    ]);

    res.json({
      success: true,
      data: {
        records: records.map(serializeRecord),
        total,
        pagination: {
          currentPage: pageNumber,
          totalPages: Math.ceil(total / pageSize),
          totalItems: total,
          itemsPerPage: pageSize
        }
      }
    });
  } catch (error) {
    console.error('Get attendance records error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch attendance records' });
  }
};

exports.rotationWindow = rotationWindow;
