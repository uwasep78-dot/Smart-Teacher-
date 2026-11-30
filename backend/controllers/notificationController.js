const Notification = require('../models/Notification');
const Teacher = require('../models/Teacher');
const AttendanceSession = require('../models/AttendanceSession');
const AttendanceRecord = require('../models/AttendanceRecord');
const AuditLog = require('../models/AuditLog');
const { dayRange, dayKey } = require('../utils/attendance');
const { notifyUser } = require('../utils/notify');

exports.getNotifications = async (req, res) => {
  try {
    const { page = 1, limit = 20, isRead, type } = req.query;

    const query = { recipient: req.user._id };
    if (isRead !== undefined) query.isRead = isRead === 'true';
    if (type) query.type = type;

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(parseInt(limit)),
      Notification.countDocuments(query),
      Notification.countDocuments({ recipient: req.user._id, isRead: false })
    ]);

    res.json({
      success: true,
      data: {
        notifications,
        unreadCount,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / limit),
          totalItems: total,
          itemsPerPage: parseInt(limit)
        }
      }
    });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch notifications'
    });
  }
};

exports.markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findOne({
      _id: req.params.id,
      recipient: req.user._id
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    if (!notification.isRead) {
      notification.isRead = true;
      notification.readAt = new Date();
      await notification.save();
    }

    res.json({
      success: true,
      message: 'Notification marked as read',
      data: { notification }
    });
  } catch (error) {
    console.error('Mark notification read error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update notification'
    });
  }
};

exports.markAllAsRead = async (req, res) => {
  try {
    const result = await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { isRead: true, readAt: new Date() }
    );

    res.json({
      success: true,
      message: 'All notifications marked as read',
      data: { modifiedCount: result.modifiedCount }
    });
  } catch (error) {
    console.error('Mark all notifications read error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update notifications'
    });
  }
};

exports.deleteNotification = async (req, res) => {
  try {
    const notification = await Notification.findOne({
      _id: req.params.id,
      recipient: req.user._id
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    if (!notification.isRead) {
      return res.status(400).json({
        success: false,
        message: 'Read the notification before deleting it'
      });
    }

    await notification.deleteOne();

    res.json({
      success: true,
      message: 'Notification deleted'
    });
  } catch (error) {
    console.error('Delete notification error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete notification'
    });
  }
};

exports.deleteReadNotifications = async (req, res) => {
  try {
    const result = await Notification.deleteMany({
      recipient: req.user._id,
      isRead: true
    });

    res.json({
      success: true,
      message: 'Read notifications deleted',
      data: { deletedCount: result.deletedCount }
    });
  } catch (error) {
    console.error('Delete read notifications error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete notifications'
    });
  }
};

exports.sendForgotCheckInReminders = async (req, res) => {
  try {
    const { sessionType } = req.query;
    const type = sessionType === 'AFTERNOON' ? 'AFTERNOON' : 'MORNING';

    const session = await AttendanceSession.findOne({ isActive: true, sessionType: type });
    if (!session) {
      return res.status(400).json({
        success: false,
        message: `No active ${type.toLowerCase()} session found`
      });
    }

    const { start, end } = dayRange(new Date());
    const checkedIn = await AttendanceRecord.find({
      sessionType: type,
      date: { $gte: start, $lt: end },
      'checkIn.time': { $ne: null }
    }).select('teacher');
    const checkedIds = new Set(checkedIn.map((record) => String(record.teacher)));

    const teachers = await Teacher.find({
      status: 'APPROVED',
      'notificationPreferences.checkInReminder': { $ne: false }
    }).select('_id user fullName teacherId');

    const missing = teachers.filter((teacher) => !checkedIds.has(String(teacher._id)));

    await Promise.all(missing.map((teacher) =>
      notifyUser(
        teacher.user,
        'ATTENDANCE_REMINDER',
        'Forgot to check in?',
        `You have not checked in for the ${type.toLowerCase()} session yet. Please scan the QR code before the session closes.`,
        { entityType: 'Teacher', entityId: teacher._id }
      )
    ));

    await AuditLog.create({
      user: req.user._id,
      action: 'AUTO_REMIND_FORGOTTEN_CHECKIN',
      resource: 'AttendanceSession',
      resourceId: session._id,
      details: { sessionType: type, remindedCount: missing.length },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    }).catch(() => {});

    res.json({
      success: true,
      message: `Reminder sent to ${missing.length} teacher(s) who have not checked in yet.`,
      data: { reminded: missing.length, sessionType: type }
    });
  } catch (error) {
    console.error('Send forgotten check-in reminders error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send forgotten check-in reminders'
    });
  }
};

exports.getNotificationPreferences = async (req, res) => {
  try {
    const teacher = await Teacher.findOne({ user: req.user._id }).select('notificationPreferences');
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher profile not found'
      });
    }
    res.json({
      success: true,
      data: { preferences: teacher.notificationPreferences }
    });
  } catch (error) {
    console.error('Get notification preferences error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load notification preferences'
    });
  }
};

exports.updateNotificationPreferences = async (req, res) => {
  try {
    const { checkInReminder, checkOutReminder, leaveStatusUpdates, systemAlerts } = req.body;
    const teacher = await Teacher.findOne({ user: req.user._id });
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher profile not found'
      });
    }
    if (checkInReminder !== undefined) teacher.notificationPreferences.checkInReminder = checkInReminder;
    if (checkOutReminder !== undefined) teacher.notificationPreferences.checkOutReminder = checkOutReminder;
    if (leaveStatusUpdates !== undefined) teacher.notificationPreferences.leaveStatusUpdates = leaveStatusUpdates;
    if (systemAlerts !== undefined) teacher.notificationPreferences.systemAlerts = systemAlerts;
    await teacher.save();

    res.json({
      success: true,
      message: 'Notification preferences updated',
      data: { preferences: teacher.notificationPreferences }
    });
  } catch (error) {
    console.error('Update notification preferences error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update notification preferences'
    });
  }
};
