const jwt = require('jsonwebtoken');
const AttendanceSession = require('../models/AttendanceSession');
const AttendanceRecord = require('../models/AttendanceRecord');
const Teacher = require('../models/Teacher');
const {
  TOKEN_TTL_SECONDS,
  TOKEN_WINDOW_MS,
  dayRange,
  timeLabel,
  getSettings,
  sessionConfig,
  finalizeSession,
  closeSessionEarly,
  finalizeExpiredSessions,
  isPastClosing
} = require('../utils/attendance');
const { notifyUser, notifyApprovedTeachers } = require('../utils/notify');

const tokenWindow = (timestamp = Date.now()) => Math.floor(timestamp / TOKEN_WINDOW_MS);

const issueToken = (session) => {
  const win = tokenWindow();
  const exp = (win + 1) * TOKEN_TTL_SECONDS + 5;
  return jwt.sign(
    { sid: String(session._id), type: session.sessionType, win, exp },
    process.env.JWT_SECRET,
    { noTimestamp: true }
  );
};

const secondsUntilRotation = () => Math.max(
  1,
  Math.ceil(((tokenWindow() + 1) * TOKEN_WINDOW_MS - Date.now()) / 1000)
);

const sessionSchedules = (settings) => ({
  morning: {
    startTime: sessionConfig(settings, 'MORNING').startTime,
    endTime: sessionConfig(settings, 'MORNING').endTime
  },
  afternoon: {
    startTime: sessionConfig(settings, 'AFTERNOON').startTime,
    endTime: sessionConfig(settings, 'AFTERNOON').endTime
  }
});

const buildPayload = async (session, settings = null) => {
  const activeSettings = settings || await getSettings();
  const schedules = sessionSchedules(activeSettings);

  if (!session || !session.isActive) {
    return {
      active: false,
      morning: { active: false, ...schedules.morning },
      afternoon: { active: false, ...schedules.afternoon },
      checkIns: [],
      tokenExpiresAt: null
    };
  }

  const { start, end } = dayRange(new Date());
  const records = await AttendanceRecord.find({
    teacher: { $exists: true },
    sessionType: session.sessionType,
    date: { $gte: start, $lt: end },
    'checkIn.time': { $ne: null }
  })
    .populate('teacher', 'fullName teacherId')
    .sort({ 'checkIn.time': 1 });

  const token = issueToken(session);
  const expiresAt = new Date((tokenWindow() + 1) * TOKEN_WINDOW_MS);

  return {
    active: true,
    type: session.sessionType,
    startedAt: session.startTime,
    token,
    expiresAt: expiresAt.toISOString(),
    refreshSeconds: secondsUntilRotation(),
    checkIns: records.map((record) => ({
      _id: record._id,
      teacher: record.teacher
        ? { _id: record.teacher._id, fullName: record.teacher.fullName, teacherId: record.teacher.teacherId }
        : null,
      time: timeLabel(record.checkIn.time),
      status: record.status
    })),
    morning: { active: session.sessionType === 'MORNING', ...schedules.morning },
    afternoon: { active: session.sessionType === 'AFTERNOON', ...schedules.afternoon }
  };
};

const findActiveSession = () => AttendanceSession.findOne({ isActive: true }).sort({ startTime: -1 });

exports.getCurrentSession = async (req, res) => {
  try {
    await finalizeExpiredSessions();
    const settings = await getSettings();
    const session = await findActiveSession();
    res.json({ success: true, data: await buildPayload(session, settings) });
  } catch (error) {
    console.error('Get current session error:', error);
    res.status(500).json({ success: false, message: 'Failed to load attendance session' });
  }
};

exports.startSession = async (req, res) => {
  try {
    const type = req.body?.type === 'AFTERNOON' ? 'AFTERNOON' : 'MORNING';
    const settings = await getSettings();
    const now = new Date();
    const startOfDay = dayRange(now).start;

    await finalizeExpiredSessions();
    const otherActive = await AttendanceSession.find({ isActive: true });
    for (const previous of otherActive) {
      await closeSessionEarly(previous, now);
    }

    let session = await AttendanceSession.findOne({
      sessionType: type,
      date: { $gte: startOfDay, $lt: new Date(startOfDay.getTime() + 864e5) }
    });

    if (session) {
      session.isActive = true;
      session.finalized = false;
      session.startTime = now;
      session.endTime = undefined;
      session.stoppedAt = undefined;
      session.stoppedBy = undefined;
      session.createdBy = req.user._id;
      session.settings = sessionConfig(settings, type);
      await session.save();
    } else {
      session = await AttendanceSession.create({
        sessionType: type,
        date: startOfDay,
        startTime: now,
        isActive: true,
        createdBy: req.user._id,
        settings: sessionConfig(settings, type)
      });
    }

    if (settings?.notificationPreferences?.attendanceReminders !== false) {
      await notifyApprovedTeachers(
        'SESSION_STARTED',
        `${type === 'MORNING' ? 'Morning' : 'Afternoon'} attendance is open`,
        'The live QR code is now displayed. Scan it to check in before the session closes.',
        { entityType: 'AttendanceSession', entityId: session._id }
      );
    }

    res.json({ success: true, message: 'Session started', data: await buildPayload(session, settings) });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'A session for this period already exists today' });
    }
    console.error('Start session error:', error);
    res.status(500).json({ success: false, message: 'Failed to start attendance session' });
  }
};

exports.stopSession = async (req, res) => {
  try {
    const settings = await getSettings();
    const session = await findActiveSession();
    if (!session) {
      return res.status(400).json({ success: false, message: 'There is no active attendance session' });
    }

    const checkedIn = await AttendanceRecord.find({
      session: session._id,
      'checkIn.time': { $ne: null }
    }).populate('teacher', 'user');

    session.stoppedBy = req.user._id;
    const config = sessionConfig(settings, session.sessionType);
    if (isPastClosing(config, new Date())) {
      await finalizeSession(session, new Date(), settings);
    } else {
      await closeSessionEarly(session, new Date());
    }

    await Promise.all(checkedIn.map((record) => {
      const userId = record.teacher?.user;
      if (!userId) return null;
      return notifyUser(
        userId,
        'SESSION_ENDED',
        'Session ended',
        `Your ${session.sessionType.toLowerCase()} attendance is closed.`
      );
    }));

    res.json({ success: true, message: 'Session stopped', data: await buildPayload(null, settings) });
  } catch (error) {
    console.error('Stop session error:', error);
    res.status(500).json({ success: false, message: 'Failed to stop attendance session' });
  }
};

exports.remindMissing = async (req, res) => {
  try {
    const session = await findActiveSession();
    if (!session) {
      return res.status(400).json({ success: false, message: 'Start a session before sending reminders' });
    }

    const teachers = await Teacher.find({ status: 'APPROVED' }).select('user fullName');
    const { start, end } = dayRange(new Date());
    const checkedIn = await AttendanceRecord.find({
      sessionType: session.sessionType,
      date: { $gte: start, $lt: end },
      'checkIn.time': { $ne: null }
    }).select('teacher');
    const checkedIds = new Set(checkedIn.map((record) => String(record.teacher)));
    const missing = teachers.filter((teacher) => !checkedIds.has(String(teacher._id)));

    await Promise.all(missing.map((teacher) => notifyUser(
      teacher.user,
      'ATTENDANCE_REMINDER',
      'Attendance reminder',
      `You have not checked in for the ${session.sessionType.toLowerCase()} session yet.`
    )));

    res.json({
      success: true,
      message: `Reminder sent to ${missing.length} teacher(s)`,
      data: { reminded: missing.length }
    });
  } catch (error) {
    console.error('Remind missing error:', error);
    res.status(500).json({ success: false, message: 'Failed to send reminders' });
  }
};

exports.rotationWindow = tokenWindow;
