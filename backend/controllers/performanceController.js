const Teacher = require('../models/Teacher');
const AttendanceRecord = require('../models/AttendanceRecord');

const monthKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

const elapsedWorkingDays = (month, workingDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']) => {
  const [year, monthIndex] = month.split('-').map(Number);
  const now = new Date();
  const isCurrentMonth = year === now.getFullYear() && monthIndex === now.getMonth() + 1;
  const lastDay = isCurrentMonth ? now.getDate() : new Date(year, monthIndex, 0).getDate();
  let count = 0;
  for (let day = 1; day <= lastDay; day += 1) {
    const name = new Date(year, monthIndex - 1, day).toLocaleDateString('en-US', { weekday: 'long' });
    if (workingDays.includes(name)) count += 1;
  }
  return Math.max(count, 1);
};

const computePerformance = (teacher, month, records, workingDays) => {
  const rows = records.filter((record) => String(record.teacher?._id || record.teacher) === String(teacher._id));
  const present = rows.filter((record) => record.status === 'PRESENT').length;
  const late = rows.filter((record) => record.status === 'LATE').length;
  const onLeave = rows.filter((record) => record.status === 'ON_LEAVE').length;
  const absent = rows.filter((record) => record.status === 'ABSENT').length;
  const pendingReview = rows.filter((record) => record.status === 'PENDING_REVIEW').length;
  const working = elapsedWorkingDays(month, workingDays);
  const unexcusedAbsences = absent + Math.max(0, working - present - late - onLeave - absent);
  const punctualityScore = present + late > 0 ? Math.round((present / (present + late)) * 100) : 100;
  const attendanceRate = Math.min(100, Math.round(((present + late + onLeave) / working) * 100));
  const reliability = Math.max(0, 100 - unexcusedAbsences * 10);
  const overallScore = Math.max(0, Math.min(100, Math.round(
    attendanceRate * 0.5 + punctualityScore * 0.3 + reliability * 0.2
  )));

  return {
    teacher: {
      _id: teacher._id,
      fullName: teacher.fullName,
      teacherId: teacher.teacherId,
      department: teacher.department
    },
    month,
    workingDays: working,
    presentDays: present,
    lateDays: late,
    leaveDays: onLeave,
    absentDays: absent,
    unexcusedAbsences,
    pendingReviewDays: pendingReview,
    attendanceRate,
    punctualityScore,
    overallScore,
    grade: overallScore >= 90 ? 'A' : overallScore >= 80 ? 'B' : overallScore >= 70 ? 'C' : overallScore >= 60 ? 'D' : 'F'
  };
};

exports.getPerformance = async (req, res) => {
  try {
    const requested = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : monthKey(new Date());
    const [year, monthIndex] = requested.split('-').map(Number);
    const rangeStart = new Date(year, monthIndex - 1, 1);
    const rangeEnd = new Date(year, monthIndex, 1);

    const records = await AttendanceRecord.find({ date: { $gte: rangeStart, $lt: rangeEnd } })
      .select('teacher status date');

    const workingDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

    if (req.user.role === 'teacher') {
      const teacher = await Teacher.findOne({ user: req.user._id })
        .populate('department', 'name code');
      if (!teacher) {
        return res.json({ success: true, data: { month: requested, teacher: null, teachers: [] } });
      }
      const result = computePerformance(teacher, requested, records, workingDays);
      return res.json({ success: true, data: { month: requested, teacher: result, teachers: [result] } });
    }

    const query = { status: 'APPROVED' };
    if (req.query.department) query.department = req.query.department;

    const teachers = await Teacher.find(query).populate('department', 'name code');
    const rows = teachers
      .map((teacher) => computePerformance(teacher, requested, records, workingDays))
      .sort((a, b) => b.overallScore - a.overallScore);

    const average = rows.length
      ? Math.round(rows.reduce((sum, row) => sum + row.overallScore, 0) / rows.length)
      : 0;

    res.json({
      success: true,
      data: {
        month: requested,
        teachers: rows,
        summary: {
          averageScore: average,
          topPerformer: rows[0] || null,
          needsSupport: rows.filter((row) => row.overallScore < 70).length,
          totalTeachers: rows.length
        }
      }
    });
  } catch (error) {
    console.error('Get performance error:', error);
    res.status(500).json({ success: false, message: 'Failed to calculate performance' });
  }
};
