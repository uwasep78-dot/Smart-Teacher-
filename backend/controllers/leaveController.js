const LeaveRequest = require('../models/LeaveRequest');
const Teacher = require('../models/Teacher');
const User = require('../models/User');
const AttendanceRecord = require('../models/AttendanceRecord');
const AttendanceSession = require('../models/AttendanceSession');
const AuditLog = require('../models/AuditLog');
const { dayKey, dayRange, getSettings } = require('../utils/attendance');
const { notifyUser, notifyManagers } = require('../utils/notify');

const populateLeave = {
  path: 'teacher',
  select: 'fullName teacherId department subject status',
  populate: { path: 'department', select: 'name code' }
};

const serializeLeave = (request) => {
  const value = request.toObject ? request.toObject() : request;
  return {
    _id: value._id,
    teacher: value.teacher,
    leaveType: value.leaveType,
    startDate: value.startDate,
    endDate: value.endDate,
    reason: value.reason,
    totalDays: value.totalDays,
    status: value.status,
    document: value.document?.dataUrl ? {
      name: value.document.name,
      type: value.document.type,
      size: value.document.size,
      uploadedAt: value.document.uploadedAt
    } : null,
    reviewedAt: value.reviewedAt,
    reviewedBy: value.reviewedBy,
    rejectionReason: value.rejectionReason,
    createdAt: value.createdAt
  };
};

const currentTeacher = async (req) => {
  if (req.teacher) return req.teacher;
  return Teacher.findOne({ user: req.user._id });
};

exports.getLeaveRequests = async (req, res) => {
  try {
    const { status } = req.query;
    const query = {};
    if (req.user.role === 'teacher') {
      const teacher = await currentTeacher(req);
      if (!teacher) return res.json({ success: true, data: { requests: [], total: 0 } });
      query.teacher = teacher._id;
    }
    if (status) query.status = status;

    const requests = await LeaveRequest.find(query)
      .populate(populateLeave)
      .populate('reviewedBy', 'email role')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: { requests: requests.map(serializeLeave), total: requests.length }
    });
  } catch (error) {
    console.error('Get leave requests error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch leave requests' });
  }
};

exports.createLeaveRequest = async (req, res) => {
  try {
    const teacher = await currentTeacher(req);
    if (!teacher) {
      return res.status(403).json({ success: false, message: 'Only teachers can submit leave requests' });
    }

    const { leaveType, startDate, endDate, reason, document } = req.body;
    if (!startDate || !endDate || !reason) {
      return res.status(400).json({ success: false, message: 'Start date, end date and reason are required' });
    }
    if (new Date(endDate) < new Date(startDate)) {
      return res.status(400).json({ success: false, message: 'End date cannot be before the start date' });
    }

    const totalDays = Math.round((new Date(endDate) - new Date(startDate)) / 864e5) + 1;
    if (totalDays > 365) {
      return res.status(400).json({ success: false, message: 'Leave request cannot exceed 365 days' });
    }

    const payload = {
      teacher: teacher._id,
      leaveType: leaveType || 'OTHER',
      startDate,
      endDate,
      reason,
      totalDays,
      status: 'PENDING'
    };

    if (document?.dataUrl) {
      payload.document = {
        name: String(document.name || 'supporting-document').slice(0, 120),
        type: String(document.type || 'application/octet-stream'),
        size: Number(document.size) || 0,
        dataUrl: document.dataUrl,
        uploadedAt: new Date()
      };
    }

    const request = await LeaveRequest.create(payload);
    const populated = await LeaveRequest.findById(request._id)
      .populate(populateLeave)
      .populate('reviewedBy', 'email role');

    const settings = await getSettings();
    if (settings?.notificationPreferences?.leaveRequestAlerts !== false) {
      await notifyManagers(
        'LEAVE_REQUESTED',
        'New leave request',
        `${teacher.fullName} requested ${totalDays} day(s) of ${String(payload.leaveType).toLowerCase()} leave starting ${new Date(startDate).toLocaleDateString()}.`,
        { entityType: 'LeaveRequest', entityId: request._id }
      );
    }

    res.status(201).json({
      success: true,
      message: 'Leave request submitted',
      data: { request: serializeLeave(populated) }
    });
  } catch (error) {
    console.error('Create leave request error:', error);
    res.status(500).json({ success: false, message: 'Failed to submit leave request' });
  }
};

exports.updateLeaveStatus = async (req, res) => {
  try {
    const { status, rejectionReason } = req.body;
    if (!['APPROVED', 'REJECTED', 'CANCELLED'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid leave status' });
    }

    const request = await LeaveRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ success: false, message: 'Leave request not found' });
    }

    request.status = status;
    request.reviewedAt = new Date();
    request.reviewedBy = req.user._id;
    if (status === 'REJECTED') {
      request.rejectionReason = rejectionReason || 'Your leave request was rejected by the reviewer.';
    }
    await request.save();

    const teacher = await Teacher.findById(request.teacher).select('user fullName');

    if (status === 'APPROVED' && request.status === 'APPROVED') {
      const start = new Date(request.startDate);
      const end = new Date(request.endDate);
      for (const day = new Date(start); day <= end; day.setDate(day.getDate() + 1)) {
        if (day.getDay() === 0 || day.getDay() === 6) continue;
        const key = dayKey(day);
        const existing = await AttendanceRecord.findOne({
          teacher: request.teacher,
          dayKey: key
        });
        if (existing && (existing.status === 'PRESENT' || existing.status === 'LATE')) {
          continue;
        }
        const session = await AttendanceSession.findOne({
          date: { $gte: dayRange(day).start, $lt: dayRange(day).end },
          sessionType: 'MORNING'
        });
        await AttendanceRecord.findOneAndUpdate(
          { teacher: request.teacher, dayKey: key, sessionType: 'MORNING' },
          {
            $setOnInsert: {
              teacher: request.teacher,
              session: session?._id,
              sessionType: 'MORNING',
              date: dayRange(day).start,
              dayKey: key,
              workingDuration: '0h 0m'
            },
            $set: {
              status: 'ON_LEAVE',
              source: 'LEAVE',
              leaveRequest: request._id
            }
          },
          { upsert: true, new: true }
        );
      }
    }

    if (teacher) {
      if (status === 'APPROVED') {
        await notifyUser(
          teacher.user,
          'LEAVE_APPROVED',
          'Leave approved',
          `Your ${String(request.leaveType).toLowerCase()} leave from ${new Date(request.startDate).toLocaleDateString()} to ${new Date(request.endDate).toLocaleDateString()} was approved. Attendance has been updated.`,
          { entityType: 'LeaveRequest', entityId: request._id }
        );
      } else if (status === 'REJECTED') {
        await notifyUser(
          teacher.user,
          'LEAVE_REJECTED',
          'Leave rejected',
          request.rejectionReason,
          { entityType: 'LeaveRequest', entityId: request._id }
        );
      }
    }

    await AuditLog.create({
      user: req.user._id,
      action: `LEAVE_${status}`,
      resource: 'LeaveRequest',
      resourceId: request._id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    const populated = await LeaveRequest.findById(request._id)
      .populate(populateLeave)
      .populate('reviewedBy', 'email role');

    res.json({
      success: true,
      message: 'Leave request updated',
      data: { request: serializeLeave(populated) }
    });
  } catch (error) {
    console.error('Update leave status error:', error);
    res.status(500).json({ success: false, message: 'Failed to update leave request' });
  }
};

exports.getLeaveDocument = async (req, res) => {
  try {
    const request = await LeaveRequest.findById(req.params.id).select('+document.dataUrl');
    if (!request) {
      return res.status(404).json({ success: false, message: 'Leave request not found' });
    }

    if (req.user.role === 'teacher') {
      const teacher = await currentTeacher(req);
      if (!teacher || String(request.teacher) !== String(teacher._id)) {
        return res.status(403).json({ success: false, message: 'You cannot access this document' });
      }
    }

    if (!request.document?.dataUrl) {
      return res.status(404).json({ success: false, message: 'No document attached to this request' });
    }

    const match = /^data:([^;]+);base64,(.+)$/.exec(request.document.dataUrl);
    if (!match) {
      return res.status(400).json({ success: false, message: 'Invalid document data' });
    }

    res.setHeader('Content-Type', match[1]);
    res.setHeader('Content-Disposition', `inline; filename="${String(request.document.name || 'document').replace(/"/g, '')}"`);
    res.send(Buffer.from(match[2], 'base64'));
  } catch (error) {
    console.error('Get leave document error:', error);
    res.status(500).json({ success: false, message: 'Failed to load document' });
  }
};

exports.remindPendingLeave = async (req, res) => {
  try {
    const pending = await LeaveRequest.find({ status: 'PENDING' })
      .populate(populateLeave)
      .sort({ createdAt: 1 })
      .limit(50);

    const managers = await User.find({ role: { $in: ['admin', 'head_teacher'] }, isActive: true }).select('_id fullName email');

    await Promise.all(managers.map((manager) =>
      notifyUser(
        manager._id,
        'LEAVE_REQUESTED',
        'Pending leave requests need review',
        `${pending.length} leave request(s) are awaiting your approval. Oldest request: ${pending.length ? pending[0].teacher.fullName : 'none'}.`,
        { entityType: 'LeaveRequest', entityId: pending.length ? pending[0]._id : null }
      )
    ));

    await AuditLog.create({
      user: req.user._id,
      action: 'LEAVE_REMINDER_SENT',
      resource: 'LeaveRequest',
      details: { remindedCount: pending.length, remindedTo: managers.length },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    }).catch(() => {});

    res.json({
      success: true,
      message: `Pending leave reminder sent to ${managers.length} manager(s).`,
      data: { reminded: pending.length, managersNotified: managers.length }
    });
  } catch (error) {
    console.error('Remind pending leave error:', error);
    res.status(500).json({ success: false, message: 'Failed to send pending leave reminders' });
  }
};
