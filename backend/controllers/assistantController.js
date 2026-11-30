const AttendanceRecord = require('../models/AttendanceRecord');
const Teacher = require('../models/Teacher');
const LeaveRequest = require('../models/LeaveRequest');
const { dayKey, dayRange } = require('../utils/attendance');

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const monthLabel = (date) => date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

const statusNames = {
  PRESENT: 'present',
  LATE: 'late',
  ABSENT: 'absent',
  ON_LEAVE: 'on leave',
  PENDING_REVIEW: 'pending review'
};

const teacherName = (record) => record.teacher?.fullName || 'Unknown teacher';

const nameList = (records, limit = 6) => {
  const names = records.map(teacherName);
  if (!names.length) return '';
  const shown = names.slice(0, limit).join(', ');
  return names.length > limit ? `${shown} and ${names.length - limit} more` : shown;
};

const loadRange = async (start, end) => AttendanceRecord.find({ date: { $gte: start, $lt: end } })
  .populate({ path: 'teacher', select: 'fullName teacherId department', populate: { path: 'department', select: 'name' } });

const summarize = (records) => {
  const totals = { present: 0, late: 0, absent: 0, onLeave: 0, pendingReview: 0, total: records.length };
  records.forEach((record) => {
    if (record.status === 'PRESENT') totals.present += 1;
    if (record.status === 'LATE') totals.late += 1;
    if (record.status === 'ABSENT') totals.absent += 1;
    if (record.status === 'ON_LEAVE') totals.onLeave += 1;
    if (record.status === 'PENDING_REVIEW') totals.pendingReview += 1;
  });
  totals.rate = totals.total
    ? Math.round(((totals.present + totals.late + totals.onLeave) / totals.total) * 100)
    : 0;
  return totals;
};

const repeatedLateness = async (days = 30) => {
  const start = dayRange(new Date()).start;
  start.setDate(start.getDate() - (days - 1));
  const records = await loadRange(start, dayRange(new Date()).end);
  const map = new Map();
  records.filter((record) => record.status === 'LATE').forEach((record) => {
    const key = String(record.teacher?._id || 'unknown');
    if (!map.has(key)) {
      map.set(key, { teacher: record.teacher, count: 0 });
    }
    map.get(key).count += 1;
  });
  return [...map.values()].sort((a, b) => b.count - a.count);
};

const highestAttendance = async () => {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const records = await loadRange(start, end);
  const map = new Map();
  records.forEach((record) => {
    if (!record.teacher) return;
    const key = String(record.teacher._id);
    if (!map.has(key)) {
      map.set(key, { teacher: record.teacher, present: 0, late: 0, onLeave: 0, total: 0 });
    }
    const row = map.get(key);
    row.total += 1;
    if (record.status === 'PRESENT') row.present += 1;
    if (record.status === 'LATE') row.late += 1;
    if (record.status === 'ON_LEAVE') row.onLeave += 1;
  });
  return [...map.values()]
    .map((row) => ({
      ...row,
      rate: row.total ? Math.round(((row.present + row.late + row.onLeave) / row.total) * 100) : 0
    }))
    .sort((a, b) => b.rate - a.rate || b.present - a.present);
};

const monthComparison = async () => {
  const now = new Date();
  const currentStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const previousStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const nextStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  const [current, previous] = await Promise.all([
    loadRange(currentStart, nextStart),
    loadRange(previousStart, currentStart)
  ]);

  return {
    current: { label: monthLabel(currentStart), ...summarize(current) },
    previous: { label: monthLabel(previousStart), ...summarize(previous) }
  };
};

const insights = async () => {
  const now = new Date();
  const start = dayRange(now).start;
  start.setDate(start.getDate() - 29);
  const records = await loadRange(start, dayRange(now).end);

  const today = dayKey(now);
  const byDay = new Map();
  records.forEach((record) => {
    const key = dayKey(record.date);
    if (!byDay.has(key)) byDay.set(key, { date: key, total: 0, attended: 0 });
    const row = byDay.get(key);
    row.total += 1;
    if (['PRESENT', 'LATE'].includes(record.status)) row.attended += 1;
  });

  const days = [...byDay.values()]
    .filter((row) => row.date !== today && row.total > 0)
    .map((row) => ({ ...row, rate: Math.round((row.attended / row.total) * 100) }))
    .sort((a, b) => a.rate - b.rate);

  const lateness = await repeatedLateness(30);
  const pending = await AttendanceRecord.countDocuments({ pendingReview: true });

  return { days, lateness, pending };
};

exports.query = async (req, res) => {
  try {
    const raw = String(req.query.q || '').trim();
    if (!raw) {
      return res.status(400).json({ success: false, message: 'Ask a question first' });
    }
    const command = raw.toLowerCase();
    const now = new Date();
    const todayStart = dayRange(now).start;
    const todayEnd = dayRange(now).end;

    const wantsWho = /who|name|which teacher|list/.test(command);

    if (/present/.test(command) && /today|now/.test(command)) {
      const records = await loadRange(todayStart, todayEnd);
      const present = records.filter((record) => record.status === 'PRESENT');
      const late = records.filter((record) => record.status === 'LATE');
      const onCampus = [...present, ...late];
      const approved = await Teacher.countDocuments({ status: 'APPROVED' });
      let answer;
      if (!records.length) {
        answer = 'No attendance has been recorded today yet. Start a live session so teachers can check in.';
      } else if (!onCampus.length) {
        answer = `None of the ${approved} approved teachers are marked present today.`;
      } else {
        answer = `${onCampus.length} of ${approved} approved teachers are present today (${present.length} on time, ${late.length} late)${wantsWho ? `: ${nameList(onCampus)}` : ''}.`;
      }
      return res.json({ success: true, data: { intent: 'present-today', answer, generatedAt: now, data: { present: present.length, late: late.length, onCampus: onCampus.length, approved } } });
    }

    if (/late/.test(command) && /today|now/.test(command)) {
      const records = await loadRange(todayStart, todayEnd);
      const late = records.filter((record) => record.status === 'LATE');
      const answer = records.length
        ? `${late.length} teacher(s) checked in late today${wantsWho && late.length ? `: ${nameList(late)}` : ''}.`
        : 'No attendance has been recorded today yet, so there is no lateness to report.';
      return res.json({ success: true, data: { intent: 'late-today', answer, generatedAt: now, data: { late: late.length } } });
    }

    if (/absent/.test(command) && /today|now/.test(command)) {
      const records = await loadRange(todayStart, todayEnd);
      const absent = records.filter((record) => record.status === 'ABSENT');
      if (!records.length) {
        return res.json({
          success: true,
          data: {
            intent: 'absent-today',
            answer: 'No attendance has been recorded today yet. Absences are finalized only after the session closing time.',
            generatedAt: now,
            data: { absent: 0 }
          }
        });
      }
      const answer = `${absent.length} teacher(s) are marked absent today${wantsWho && absent.length ? `: ${nameList(absent)}` : ''}. Absences are only finalized after the closing time.`;
      return res.json({ success: true, data: { intent: 'absent-today', answer, generatedAt: now, data: { absent: absent.length } } });
    }

    if (/repeat|often|frequent|lateness|late again/.test(command)) {
      const rows = await repeatedLateness(30);
      if (!rows.length) {
        return res.json({ success: true, data: { intent: 'repeated-lateness', answer: 'No late arrivals have been recorded in the last 30 days.', generatedAt: now, data: { rows } } });
      }
      const top = rows.slice(0, 5).map((row) => `${teacherName(row)} (${row.count})`).join(', ');
      return res.json({
        success: true,
        data: {
          intent: 'repeated-lateness',
          answer: `In the last 30 days, these teachers were late most often: ${top}. This is a count of late check-ins, not a disciplinary judgment.`,
          generatedAt: now,
          data: { rows }
        }
      });
    }

    if (/week/.test(command) || /weekly/.test(command)) {
      const start = dayRange(now).start;
      start.setDate(start.getDate() - 6);
      const records = await loadRange(start, todayEnd);
      const totals = summarize(records);
      const answer = records.length
        ? `Weekly report (${start.toLocaleDateString()} to ${now.toLocaleDateString()}): ${totals.present} present, ${totals.late} late, ${totals.absent} absent, ${totals.onLeave} on leave, ${totals.pendingReview} pending review. Attendance rate is ${totals.rate}%.`
        : 'No attendance records exist for the last seven days.';
      return res.json({ success: true, data: { intent: 'weekly-report', answer, generatedAt: now, data: totals } });
    }

    if (/compare|comparison|last month|this month|month/.test(command) && /month|compare|comparison/.test(command)) {
      const comparison = await monthComparison();
      const change = comparison.current.rate - comparison.previous.rate;
      const direction = change === 0 ? 'unchanged' : change > 0 ? `up ${change} points` : `down ${Math.abs(change)} points`;
      const answer = `This month (${comparison.current.label}) attendance rate is ${comparison.current.rate}% from ${comparison.current.total} records. Last month (${comparison.previous.label}) it was ${comparison.previous.rate}% from ${comparison.previous.total} records. That is ${direction}.`;
      return res.json({ success: true, data: { intent: 'month-comparison', answer, generatedAt: now, data: comparison } });
    }

    if (/highest|best|top/.test(command) && /attendance|present|rate/.test(command)) {
      const rows = await highestAttendance();
      if (!rows.length) {
        return res.json({ success: true, data: { intent: 'highest-attendance', answer: 'There are no attendance records for this month yet.', generatedAt: now, data: { rows } } });
      }
      const top = rows[0];
      const answer = `${top.teacher.fullName} (${top.teacher.teacherId}) has the highest attendance this month at ${top.rate}% from ${top.total} recorded session(s).`;
      return res.json({ success: true, data: { intent: 'highest-attendance', answer, generatedAt: now, data: { rows: rows.slice(0, 10) } } });
    }

    if (/unusual|pattern|insight|suggest|worry|concern|risk/.test(command)) {
      const result = await insights();
      const parts = [];
      if (result.days.length) {
        const lowest = result.days[0];
        parts.push(`The lowest attendance day in the last 30 days was ${new Date(lowest.date).toLocaleDateString()} at ${lowest.rate}%.`);
      }
      if (result.lateness.length) {
        const top = result.lateness[0];
        parts.push(`${teacherName(top)} was late ${top.count} time(s) in the last 30 days; consider a supportive check-in rather than a penalty.`);
      }
      if (result.pending) {
        parts.push(`${result.pending} attendance record(s) are pending review and are not counted as present.`);
      }
      const answer = parts.length
        ? `${parts.join(' ')} These observations come from recorded data. Review each case with the teacher before acting.`
        : 'There are not enough recorded attendance days to identify unusual patterns yet.';
      return res.json({ success: true, data: { intent: 'insights', answer, generatedAt: now, data: result } });
    }

    if (/pending|approval/.test(command)) {
      const pending = await Teacher.countDocuments({ status: 'PENDING_APPROVAL' });
      return res.json({
        success: true,
        data: {
          intent: 'pending-approvals',
          answer: `${pending} teacher account(s) are waiting for approval.`,
          generatedAt: now,
          data: { pending }
        }
      });
    }

    if (/attendance rate|rate/.test(command)) {
      const records = await loadRange(todayStart, todayEnd);
      const approved = await Teacher.countDocuments({ status: 'APPROVED' });
      const present = records.filter((record) => record.status === 'PRESENT').length;
      const late = records.filter((record) => record.status === 'LATE').length;
      const onLeave = records.filter((record) => record.status === 'ON_LEAVE').length;
      const rate = approved ? Math.round(((present + late + onLeave) / approved) * 100) : 0;
      return res.json({
        success: true,
        data: {
          intent: 'attendance-rate',
          answer: records.length
            ? `Today's attendance rate is ${rate}% (${present} present, ${late} late, ${onLeave} on leave out of ${approved} approved teachers).`
            : 'No attendance has been recorded today yet.',
          generatedAt: now,
          data: { rate, present, late, onLeave, approved }
        }
      });
    }

    if (/absent|missing/.test(command) && /today|now/.test(command)) {
      const records = await loadRange(todayStart, todayEnd);
      const absent = records.filter((record) => record.status === 'ABSENT');
      const approved = await Teacher.countDocuments({ status: 'APPROVED' });
      const recordedTeacherIds = new Set(records.map((record) => String(record.teacher?._id)));
      const allTeachers = await Teacher.find({ status: 'APPROVED' }).select('fullName teacherId _id');
      const neverCheckedIn = allTeachers.filter((teacher) => !recordedTeacherIds.has(String(teacher._id)));
      const answer = records.length
        ? `${absent.length} teacher(s) are marked absent today${wantsWho && absent.length ? `: ${nameList(absent)}` : ''}. ${neverCheckedIn.length} approved teacher(s) have not been recorded at all today.`
        : `No attendance has been recorded today yet. ${approved} approved teacher(s) have not checked in.`;
      return res.json({
        success: true,
        data: {
          intent: 'absent-today',
          answer,
          generatedAt: now,
          data: { absent: absent.length, neverCheckedIn: neverCheckedIn.length }
        }
      });
    }

    if (/department|dept/.test(command)) {
      const records = await loadRange(todayStart, todayEnd);
      const map = new Map();
      records.forEach((record) => {
        const dept = record.teacher?.department?.name || 'No department';
        if (!map.has(dept)) map.set(dept, { present: 0, late: 0, absent: 0, onLeave: 0, total: 0 });
        const row = map.get(dept);
        row.total += 1;
        if (record.status === 'PRESENT') row.present += 1;
        if (record.status === 'LATE') row.late += 1;
        if (record.status === 'ABSENT') row.absent += 1;
        if (record.status === 'ON_LEAVE') row.onLeave += 1;
      });
      const rows = [...map.entries()]
        .map(([name, row]) => ({ ...row, name, rate: row.total ? Math.round(((row.present + row.late + row.onLeave) / row.total) * 100) : 0 }))
        .sort((a, b) => b.rate - a.rate);
      if (!rows.length) {
        return res.json({ success: true, data: { intent: 'department-performance', answer: 'No attendance records exist for today yet.', generatedAt: now, data: { rows } } });
      }
      const top = rows[0];
      const bottom = rows[rows.length - 1];
      const answer = `Department performance today: ${top.name} leads at ${top.rate}% (${top.present} present, ${top.late} late, ${top.absent} absent). ${bottom.name} is lowest at ${bottom.rate}%.`;
      return res.json({
        success: true,
        data: {
          intent: 'department-performance',
          answer,
          generatedAt: now,
          data: { rows }
        }
      });
    }

    if (/leave|permission/.test(command) && /pending|approval|waiting/.test(command)) {
      const pending = await LeaveRequest.countDocuments({ status: 'PENDING' });
      const approved = await LeaveRequest.countDocuments({ status: 'APPROVED' });
      const rejected = await LeaveRequest.countDocuments({ status: 'REJECTED' });
      return res.json({
        success: true,
        data: {
          intent: 'leave-summary',
          answer: `${pending} leave request(s) are pending approval, ${approved} approved, ${rejected} rejected.`,
          generatedAt: now,
          data: { pending, approved, rejected }
        }
      });
    }

    if (/not checked in|never checked|haven't checked|hasn't checked/.test(command)) {
      const records = await loadRange(todayStart, todayEnd);
      const recordedTeacherIds = new Set(records.map((record) => String(record.teacher?._id)));
      const allTeachers = await Teacher.find({ status: 'APPROVED' }).select('fullName teacherId _id');
      const neverCheckedIn = allTeachers.filter((teacher) => !recordedTeacherIds.has(String(teacher._id)));
      if (!neverCheckedIn.length) {
        return res.json({ success: true, data: { intent: 'never-checked-in', answer: 'All approved teachers have been recorded for today.', generatedAt: now, data: { rows: [] } } });
      }
      const answer = `${neverCheckedIn.length} approved teacher(s) have not been recorded for today yet: ${nameList(neverCheckedIn)}.`;
      return res.json({
        success: true,
        data: {
          intent: 'never-checked-in',
          answer,
          generatedAt: now,
          data: { rows: neverCheckedIn }
        }
      });
    }

    const suggestions = [
      'How many teachers are present today?',
      'Who is late today?',
      'Who is absent today?',
      'Who is repeatedly late?',
      'Generate a weekly report',
      'Compare this month to last month',
      'Who has the highest attendance rate?',
      'Show unusual attendance patterns',
      'How many pending approvals are there?'
    ];

    return res.json({
      success: true,
      data: {
        intent: 'help',
        answer: `I only answer from data stored in this attendance system. I can answer: ${suggestions.join(' ')}`,
        generatedAt: now,
        data: { suggestions }
      }
    });
  } catch (error) {
    console.error('Assistant query error:', error);
    res.status(500).json({ success: false, message: 'The assistant could not read attendance data right now' });
  }
};

exports.monthLabel = monthLabel;
exports.WEEKDAYS = WEEKDAYS;
exports.statusNames = statusNames;
