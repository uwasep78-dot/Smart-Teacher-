const AttendanceRecord = require('../models/AttendanceRecord');
const Teacher = require('../models/Teacher');
const { dayKey, dayRange } = require('../utils/attendance');

const statusKey = {
  PRESENT: 'present',
  LATE: 'late',
  ABSENT: 'absent',
  ON_LEAVE: 'onLeave',
  PENDING_REVIEW: 'pendingReview'
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parseDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

exports.getReports = async (req, res) => {
  try {
    const type = ['daily', 'weekly', 'monthly', 'individual'].includes(req.query.type)
      ? req.query.type
      : 'weekly';
    const now = new Date();

    let start = dayRange(now).start;
    let end = dayRange(now).end;

    if (req.query.start || req.query.end) {
      const requestedStart = parseDate(req.query.start);
      const requestedEnd = parseDate(req.query.end);
      if (!requestedStart || !requestedEnd) {
        return res.status(400).json({
          success: false,
          message: 'Both start and end must be valid dates when a custom range is used'
        });
      }
      start = dayRange(requestedStart).start;
      end = dayRange(requestedEnd).end;
      if (start > end) {
        return res.status(400).json({ success: false, message: 'Start date must be on or before end date' });
      }
      const maxRangeMs = 366 * 24 * 60 * 60 * 1000;
      if (end.getTime() - start.getTime() > maxRangeMs) {
        return res.status(400).json({ success: false, message: 'Report date range cannot exceed 366 days' });
      }
    } else if (type === 'weekly') {
      start = dayRange(now).start;
      start.setDate(start.getDate() - 6);
    } else if (type === 'monthly' || type === 'individual') {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    }

    const query = { date: { $gte: start, $lt: end } };

    if (req.query.department) {
      if (!/^[a-f\d]{24}$/i.test(req.query.department)) {
        return res.status(400).json({ success: false, message: 'Invalid department id' });
      }
      const teachers = await Teacher.find({ department: req.query.department }).select('_id');
      query.teacher = { $in: teachers.map((teacher) => teacher._id) };
    }

    const teacherFilter = req.query.teacherId || req.query.teacherRecordId;
    if (teacherFilter) {
      if (!/^[a-f\d]{24}$/i.test(teacherFilter)) {
        return res.status(400).json({ success: false, message: 'Invalid teacher id' });
      }
      query.teacher = teacherFilter;
    }

    if (req.query.search && !teacherFilter) {
      const search = String(req.query.search).trim().slice(0, 80);
      if (search) {
        const safeSearch = escapeRegex(search);
        const teachers = await Teacher.find({
          $or: [
            { fullName: { $regex: safeSearch, $options: 'i' } },
            { teacherId: { $regex: safeSearch, $options: 'i' } }
          ]
        }).select('_id').limit(500);
        query.teacher = { $in: teachers.map((teacher) => teacher._id) };
      }
    }

    if (req.query.status) {
      if (!Object.prototype.hasOwnProperty.call(statusKey, req.query.status)) {
        return res.status(400).json({ success: false, message: 'Invalid attendance status' });
      }
      query.status = req.query.status;
    }

    const records = await AttendanceRecord.find(query)
      .populate({
        path: 'teacher',
        select: 'fullName teacherId department subject status',
        populate: { path: 'department', select: 'name code' }
      })
      .sort({ date: 1 })
      .limit(20000);

    const count = (status) => records.filter((record) => record.status === status).length;
    const totals = {
      records: records.length,
      present: count('PRESENT'),
      late: count('LATE'),
      absent: count('ABSENT'),
      onLeave: count('ON_LEAVE'),
      pendingReview: count('PENDING_REVIEW')
    };
    totals.attendanceRate = totals.records
      ? Math.round(((totals.present + totals.late + totals.onLeave) / totals.records) * 100)
      : 0;
    totals.lateRate = totals.present + totals.late
      ? Math.round((totals.late / (totals.present + totals.late)) * 100)
      : 0;

    const teacherMap = new Map();
    records.forEach((record) => {
      if (!record.teacher) return;
      const key = String(record.teacher._id);
      if (!teacherMap.has(key)) {
        teacherMap.set(key, {
          teacher: {
            _id: record.teacher._id,
            fullName: record.teacher.fullName,
            teacherId: record.teacher.teacherId,
            department: record.teacher.department
          },
          present: 0,
          late: 0,
          absent: 0,
          onLeave: 0,
          pendingReview: 0,
          total: 0
        });
      }
      const row = teacherMap.get(key);
      row.total += 1;
      if (statusKey[record.status]) row[statusKey[record.status]] += 1;
    });

    const teacherRows = [...teacherMap.values()]
      .map((row) => ({
        ...row,
        attendanceRate: row.total
          ? Math.round(((row.present + row.late + row.onLeave) / row.total) * 100)
          : 0
      }))
      .sort((a, b) => b.attendanceRate - a.attendanceRate);

    const trendMap = new Map();
    records.forEach((record) => {
      const key = dayKey(record.date);
      if (!trendMap.has(key)) {
        trendMap.set(key, {
          date: key,
          present: 0,
          late: 0,
          absent: 0,
          onLeave: 0,
          pendingReview: 0
        });
      }
      const row = trendMap.get(key);
      if (statusKey[record.status]) row[statusKey[record.status]] += 1;
    });

    res.json({
      success: true,
      data: {
        type,
        range: { start: start.toISOString(), end: end.toISOString() },
        totals,
        teachers: teacherRows,
        trend: [...trendMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
        truncated: records.length === 20000,
        generatedAt: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Get reports error:', error);
    res.status(500).json({ success: false, message: 'Failed to generate report' });
  }
};
