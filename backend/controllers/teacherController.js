const Teacher = require('../models/Teacher');
const User = require('../models/User');
const Department = require('../models/Department');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const AttendanceRecord = require('../models/AttendanceRecord');
const { dayKey, dayRange, serializeRecord, finalizeExpiredSessions } = require('../utils/attendance');

exports.createTeacher = async (req, res) => {
  try {
    const { fullName, email, phone, department, subject, password, address, emergencyContact } = req.body;

    if (!fullName || !email || !department || !password) {
      return res.status(400).json({
        success: false,
        message: 'Full name, email, department and password are required'
      });
    }

    const departmentExists = await Department.findById(department);
    if (!departmentExists) {
      return res.status(400).json({ success: false, message: 'Select a valid department' });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }

    let teacherId = String(req.body.teacherId || '').trim().toUpperCase();
    if (teacherId) {
      const existingTeacher = await Teacher.findOne({ teacherId });
      if (existingTeacher) {
        return res.status(400).json({ success: false, message: 'Teacher ID already registered' });
      }
    } else {
      let sequence = await Teacher.countDocuments() + 1;
      do {
        teacherId = `TCH${String(sequence).padStart(3, '0')}`;
        sequence += 1;
      } while (await Teacher.exists({ teacherId }));
    }

    const user = await User.create({ email, password, role: 'teacher' });

    let teacher;
    try {
      teacher = await Teacher.create({
        user: user._id,
        teacherId,
        fullName,
        phone,
        department,
        subject,
        address,
        emergencyContact,
        status: 'APPROVED',
        approvedBy: req.user._id,
        approvedAt: new Date()
      });
    } catch (error) {
      await User.findByIdAndDelete(user._id);
      throw error;
    }

    await AuditLog.create({
      user: req.user._id,
      action: 'TEACHER_CREATED',
      resource: 'Teacher',
      resourceId: teacher._id,
      details: { email, teacherId },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    const created = await Teacher.findById(teacher._id)
      .populate('department', 'name code')
      .populate('user', 'email role isActive lastLogin');

    res.status(201).json({
      success: true,
      message: 'Teacher created successfully',
      data: { teacher: created }
    });
  } catch (error) {
    console.error('Create teacher error:', error);
    res.status(500).json({ success: false, message: 'Failed to create teacher' });
  }
};

exports.getAllTeachers = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, department, search } = req.query;
    
    const query = {};
    if (status) query.status = status;
    if (department) query.department = department;
    if (search) {
      query.$or = [
        { fullName: { $regex: search, $options: 'i' } },
        { teacherId: { $regex: search, $options: 'i' } }
      ];
    }
    
    const teachers = await Teacher.find(query)
      .populate('department', 'name code')
      .populate('user', 'email role isActive lastLogin')
      .populate('approvedBy', 'email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));
    
    const total = await Teacher.countDocuments(query);
    
    res.json({
      success: true,
      data: {
        teachers,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / limit),
          totalItems: total,
          itemsPerPage: parseInt(limit)
        }
      }
    });
  } catch (error) {
    console.error('Get all teachers error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch teachers'
    });
  }
};

exports.getTeacherById = async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.params.id)
      .populate('department', 'name code')
      .populate('user', 'email role isActive lastLogin')
      .populate('approvedBy', 'email');
    
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher not found'
      });
    }
    
    res.json({
      success: true,
      data: { teacher }
    });
  } catch (error) {
    console.error('Get teacher by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch teacher'
    });
  }
};

exports.approveTeacher = async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.params.id);
    
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher not found'
      });
    }
    
    if (teacher.status === 'APPROVED') {
      return res.status(400).json({
        success: false,
        message: 'Teacher is already approved'
      });
    }
    
    teacher.status = 'APPROVED';
    teacher.approvedBy = req.user._id;
    teacher.approvedAt = new Date();
    await teacher.save();
    
    await Notification.create({
      recipient: teacher.user,
      type: 'ACCOUNT_APPROVED',
      title: 'Account Approved',
      message: 'Your teacher account has been approved. You can now log in and use the attendance system.',
      relatedEntity: {
        entityType: 'Teacher',
        entityId: teacher._id
      }
    });
    
    await AuditLog.create({
      user: req.user._id,
      action: 'TEACHER_APPROVED',
      resource: 'Teacher',
      resourceId: teacher._id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    
    res.json({
      success: true,
      message: 'Teacher approved successfully',
      data: { teacher }
    });
  } catch (error) {
    console.error('Approve teacher error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to approve teacher'
    });
  }
};

exports.rejectTeacher = async (req, res) => {
  try {
    const { reason } = req.body;
    
    const teacher = await Teacher.findById(req.params.id);
    
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher not found'
      });
    }
    
    if (teacher.status === 'REJECTED') {
      return res.status(400).json({
        success: false,
        message: 'Teacher is already rejected'
      });
    }
    
    teacher.status = 'REJECTED';
    teacher.rejectionReason = reason;
    await teacher.save();
    
    await Notification.create({
      recipient: teacher.user,
      type: 'ACCOUNT_REJECTED',
      title: 'Account Rejected',
      message: `Your teacher account has been rejected. Reason: ${reason}`,
      relatedEntity: {
        entityType: 'Teacher',
        entityId: teacher._id
      }
    });
    
    await AuditLog.create({
      user: req.user._id,
      action: 'TEACHER_REJECTED',
      resource: 'Teacher',
      resourceId: teacher._id,
      details: { reason },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    
    res.json({
      success: true,
      message: 'Teacher rejected successfully',
      data: { teacher }
    });
  } catch (error) {
    console.error('Reject teacher error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reject teacher'
    });
  }
};

exports.suspendTeacher = async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.params.id);
    
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher not found'
      });
    }
    
    teacher.status = 'SUSPENDED';
    await teacher.save();
    
    const user = await User.findById(teacher.user);
    user.isActive = false;
    await user.save();
    
    await AuditLog.create({
      user: req.user._id,
      action: 'TEACHER_SUSPENDED',
      resource: 'Teacher',
      resourceId: teacher._id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    
    res.json({
      success: true,
      message: 'Teacher suspended successfully',
      data: { teacher }
    });
  } catch (error) {
    console.error('Suspend teacher error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to suspend teacher'
    });
  }
};

exports.reactivateTeacher = async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.params.id);
    
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher not found'
      });
    }
    
    teacher.status = 'APPROVED';
    await teacher.save();
    
    const user = await User.findById(teacher.user);
    user.isActive = true;
    await user.save();
    
    await AuditLog.create({
      user: req.user._id,
      action: 'TEACHER_REACTIVATED',
      resource: 'Teacher',
      resourceId: teacher._id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    
    res.json({
      success: true,
      message: 'Teacher reactivated successfully',
      data: { teacher }
    });
  } catch (error) {
    console.error('Reactivate teacher error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reactivate teacher'
    });
  }
};

exports.updateTeacher = async (req, res) => {
  try {
    const { fullName, phone, department, subject, address, emergencyContact } = req.body;
    
    const teacher = await Teacher.findById(req.params.id);
    
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher not found'
      });
    }
    
    if (fullName) teacher.fullName = fullName;
    if (phone) teacher.phone = phone;
    if (department) teacher.department = department;
    if (subject) teacher.subject = subject;
    if (address) teacher.address = address;
    if (emergencyContact) teacher.emergencyContact = emergencyContact;
    
    await teacher.save();
    
    await AuditLog.create({
      user: req.user._id,
      action: 'TEACHER_UPDATED',
      resource: 'Teacher',
      resourceId: teacher._id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    
    const updatedTeacher = await Teacher.findById(teacher._id)
      .populate('department', 'name code')
      .populate('user', 'email role isActive lastLogin');
    
    res.json({
      success: true,
      message: 'Teacher updated successfully',
      data: { teacher: updatedTeacher }
    });
  } catch (error) {
    console.error('Update teacher error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update teacher'
    });
  }
};

exports.deleteTeacher = async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.params.id);
    
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher not found'
      });
    }
    
    await User.findByIdAndDelete(teacher.user);
    await Teacher.findByIdAndDelete(teacher._id);
    
    await AuditLog.create({
      user: req.user._id,
      action: 'TEACHER_DELETED',
      resource: 'Teacher',
      resourceId: teacher._id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    
    res.json({
      success: true,
      message: 'Teacher deleted successfully'
    });
  } catch (error) {
    console.error('Delete teacher error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete teacher'
    });
  }
};

exports.getTeacherStats = async (req, res) => {
  try {
    await finalizeExpiredSessions();

    const [total, approved, pending, rejected, suspended] = await Promise.all([
      Teacher.countDocuments(),
      Teacher.countDocuments({ status: 'APPROVED' }),
      Teacher.countDocuments({ status: 'PENDING_APPROVAL' }),
      Teacher.countDocuments({ status: 'REJECTED' }),
      Teacher.countDocuments({ status: 'SUSPENDED' })
    ]);

    const byDepartment = await Teacher.aggregate([
      { $match: { status: 'APPROVED' } },
      { $group: { _id: '$department', count: { $sum: 1 } } },
      { $lookup: { from: 'departments', localField: '_id', foreignField: '_id', as: 'department' } },
      { $unwind: '$department' },
      { $project: { _id: 0, departmentId: '$_id', name: '$department.name', code: '$department.code', count: 1 } }
    ]);

    const today = dayKey();
    const todayRecords = await AttendanceRecord.find({ dayKey: today });
    const countStatus = (status) => todayRecords.filter((record) => record.status === status).length;

    const presentToday = countStatus('PRESENT');
    const lateToday = countStatus('LATE');
    const absentToday = countStatus('ABSENT');
    const onLeaveToday = countStatus('ON_LEAVE');
    const pendingReviewToday = countStatus('PENDING_REVIEW');
    const attendanceRate = approved
      ? Math.round(((presentToday + lateToday + onLeaveToday) / approved) * 100)
      : 0;

    const trendStart = new Date();
    trendStart.setHours(0, 0, 0, 0);
    trendStart.setDate(trendStart.getDate() - 6);
    const trendRecords = await AttendanceRecord.find({ date: { $gte: trendStart } });
    const trendMap = new Map();
    for (let index = 0; index < 7; index += 1) {
      const date = new Date(trendStart);
      date.setDate(date.getDate() + index);
      const key = dayKey(date);
      trendMap.set(key, {
        date: key,
        label: date.toLocaleDateString('en-US', { weekday: 'short' }),
        present: 0,
        late: 0,
        absent: 0,
        onLeave: 0
      });
    }
    trendRecords.forEach((record) => {
      const row = trendMap.get(record.dayKey);
      if (!row) return;
      if (record.status === 'PRESENT') row.present += 1;
      if (record.status === 'LATE') row.late += 1;
      if (record.status === 'ABSENT') row.absent += 1;
      if (record.status === 'ON_LEAVE') row.onLeave += 1;
    });

    const monthlyStart = new Date();
    monthlyStart.setDate(1);
    monthlyStart.setHours(0, 0, 0, 0);
    monthlyStart.setMonth(monthlyStart.getMonth() - 5);
    const monthlyRecords = await AttendanceRecord.find({ date: { $gte: monthlyStart } });
    const monthlyMap = new Map();
    for (let index = 0; index < 6; index += 1) {
      const date = new Date(monthlyStart);
      date.setMonth(date.getMonth() + index);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      monthlyMap.set(key, {
        month: date.toLocaleDateString('en-US', { month: 'short' }),
        present: 0,
        late: 0,
        absent: 0
      });
    }
    monthlyRecords.forEach((record) => {
      const date = new Date(record.date);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const row = monthlyMap.get(key);
      if (!row) return;
      if (record.status === 'PRESENT') row.present += 1;
      if (record.status === 'LATE') row.late += 1;
      if (record.status === 'ABSENT') row.absent += 1;
    });

    const recentActivity = await AttendanceRecord.find({ 'checkIn.time': { $ne: null } })
      .populate({
        path: 'teacher',
        select: 'fullName teacherId department',
        populate: { path: 'department', select: 'name code' }
      })
      .sort({ 'checkIn.time': -1 })
      .limit(8);

    res.json({
      success: true,
      data: {
        total,
        totalTeachers: approved,
        approved,
        pending,
        rejected,
        suspended,
        presentToday,
        lateToday,
        absentToday,
        onLeaveToday,
        pendingReviewToday,
        attendanceRate,
        byDepartment,
        trend: [...trendMap.values()],
        monthlyTrend: [...monthlyMap.values()],
        recentActivity: recentActivity.map(serializeRecord)
      }
    });
  } catch (error) {
    console.error('Get teacher stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch teacher statistics'
    });
  }
};

exports.resetTeacherPassword = async (req, res) => {
  try {
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < 8
      || !/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(newPassword)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters and include uppercase, lowercase and a number'
      });
    }

    const teacher = await Teacher.findById(req.params.id);
    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher not found' });
    }

    const user = await User.findById(teacher.user).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'Teacher account not found' });
    }

    user.password = newPassword;
    user.mustChangePassword = true;
    user.refreshToken = undefined;
    await user.save();

    await Notification.create({
      recipient: user._id,
      type: 'GENERAL',
      title: 'Password reset',
      message: 'Your headteacher reset your password. Sign in with the new password and change it from your profile.',
      relatedEntity: { entityType: 'Teacher', entityId: teacher._id }
    });

    await AuditLog.create({
      user: req.user._id,
      action: 'TEACHER_PASSWORD_RESET',
      resource: 'Teacher',
      resourceId: teacher._id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({ success: true, message: 'Teacher password reset successfully' });
  } catch (error) {
    console.error('Reset teacher password error:', error);
    res.status(500).json({ success: false, message: 'Failed to reset teacher password' });
  }
};