const jwt = require('jsonwebtoken');
const Teacher = require('../models/Teacher');
const { staffIdToken } = require('../utils/attendance');

const teacherPayload = (teacher) => ({
  _id: teacher._id,
  fullName: teacher.fullName,
  teacherId: teacher.teacherId,
  department: teacher.department,
  subject: teacher.subject,
  profilePicture: teacher.profilePicture,
  status: teacher.status,
  hireDate: teacher.hireDate
});

exports.getMine = async (req, res) => {
  try {
    const teacher = await Teacher.findOne({ user: req.user._id }).populate('department', 'name code');
    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher profile not found' });
    }

    res.json({
      success: true,
      data: {
        teacher: teacherPayload(teacher),
        qrToken: staffIdToken(teacher),
        issuedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 365 * 864e5).toISOString()
      }
    });
  } catch (error) {
    console.error('Get my staff ID error:', error);
    res.status(500).json({ success: false, message: 'Failed to load staff ID' });
  }
};

exports.getForTeacher = async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.params.teacherRecordId).populate('department', 'name code');
    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher not found' });
    }

    res.json({
      success: true,
      data: {
        teacher: teacherPayload(teacher),
        qrToken: staffIdToken(teacher),
        issuedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 365 * 864e5).toISOString()
      }
    });
  } catch (error) {
    console.error('Get staff ID error:', error);
    res.status(500).json({ success: false, message: 'Failed to load staff ID' });
  }
};

exports.verify = async (req, res) => {
  try {
    const payload = jwt.verify(req.query.token, process.env.JWT_SECRET);
    const teacher = await Teacher.findById(payload.teacherRecordId).populate('department', 'name code');
    if (!teacher) throw new Error('missing');

    res.json({
      success: true,
      data: {
        valid: teacher.status === 'APPROVED',
        teacher: teacherPayload(teacher)
      }
    });
  } catch (error) {
    res.status(400).json({ success: false, message: 'Invalid or expired staff ID card' });
  }
};
