/**
 * In-memory demo API server.
 * Used when MongoDB is not available so the frontend can run end-to-end.
 * Start with: npm run demo
 */
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'demo-jwt-secret';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'demo-refresh-secret';
const TOKEN_TTL_SECONDS = 10;

const app = express();
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:3005'],
  credentials: true,
}));
app.use(express.json({ limit: '5mb' }));

let idCounter = 100;
const id = (prefix) => `${prefix}${++idCounter}`;
const publicUser = (user) => ({
  _id: user._id,
  email: user.email,
  role: user.role,
  fullName: user.fullName,
  isActive: user.isActive,
  createdAt: user.createdAt,
});

// ---------------------------------------------------------------- seed data
const departments = [
  { _id: 'd1', name: 'Mathematics', code: 'MATH', description: 'Algebra, geometry and calculus', isActive: true, createdAt: new Date('2024-01-05').toISOString() },
  { _id: 'd2', name: 'Science', code: 'SCI', description: 'Physics, chemistry and biology', isActive: true, createdAt: new Date('2024-01-05').toISOString() },
  { _id: 'd3', name: 'Languages', code: 'LANG', description: 'English and world languages', isActive: true, createdAt: new Date('2024-01-05').toISOString() },
  { _id: 'd4', name: 'Humanities', code: 'HUM', description: 'History, geography and civics', isActive: true, createdAt: new Date('2024-01-05').toISOString() },
];

const users = [];
const teachers = [];
const leaveRequests = [];
const attendanceRecords = [];

const departmentOf = (deptId) => {
  const dept = departments.find(d => d._id === deptId);
  return dept ? { _id: dept._id, name: dept.name, code: dept.code } : null;
};

function createAccount({ email, password, role, fullName, teacherId, department, subject, status, phone }) {
  const user = {
    _id: id('u'),
    email: email.toLowerCase(),
    password,
    role,
    fullName,
    isActive: true,
    createdAt: new Date().toISOString(),
  };
  users.push(user);

  if (role === 'teacher') {
    const teacher = {
      _id: id('t'),
      teacherId: (teacherId || `TCH${idCounter}`).toUpperCase(),
      fullName,
      phone: phone || '',
      departmentId: department,
      department: departmentOf(department),
      subject: subject || '',
      status: status || 'PENDING_APPROVAL',
      hireDate: new Date('2023-08-15').toISOString(),
      address: '12 School Lane',
      emergencyContact: { name: 'Jane Doe', phone: '+1 (555) 010-2030', relationship: 'Spouse' },
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 40).toISOString(),
      approvedAt: status === 'APPROVED' ? new Date().toISOString() : null,
    };
    teachers.push(teacher);
    user.teacher = teacher;
  }

  return user;
}

createAccount({ email: 'admin@school.edu', password: 'Admin@123', role: 'admin', fullName: 'School Administrator' });
createAccount({ email: 'head@school.edu', password: 'Head@123', role: 'head_teacher', fullName: 'Grace Mensah' });

const teacherSeed = [
  ['TCH001', 'John Smith', 'MATH', 'Mathematics', 'APPROVED'],
  ['TCH002', 'Sarah Johnson', 'SCI', 'Physics', 'APPROVED'],
  ['TCH003', 'Michael Brown', 'LANG', 'English', 'APPROVED'],
  ['TCH004', 'Amara Okafor', 'SCI', 'Chemistry', 'APPROVED'],
  ['TCH005', 'David Chen', 'MATH', 'Geometry', 'APPROVED'],
  ['TCH006', 'Linda Davis', 'HUM', 'History', 'APPROVED'],
  ['TCH007', 'Peter Wilson', 'LANG', 'French', 'PENDING_APPROVAL'],
  ['TCH008', 'Fatima Bello', 'HUM', 'Geography', 'PENDING_APPROVAL'],
  ['TCH009', 'James Taylor', 'MATH', 'Calculus', 'SUSPENDED'],
];

teacherSeed.forEach(([teacherId, fullName, code, subject, status], index) => {
  const dept = departments.find(d => d.code === code);
  createAccount({
    email: `${teacherId.toLowerCase()}@school.edu`,
    password: 'Teacher@123',
    role: 'teacher',
    fullName,
    teacherId,
    department: dept._id,
    subject,
    status,
    phone: `+1 (555) 100-20${index}0`,
  });
});

// Dedicated demo teacher account
createAccount({
  email: 'teacher@school.edu',
  password: 'Teacher@123',
  role: 'teacher',
  fullName: 'Alice Johnson',
  teacherId: 'TCH100',
  department: 'd1',
  subject: 'Mathematics',
  status: 'APPROVED',
  phone: '+1 (555) 900-1000',
});

const teacherWithUser = (teacher) => {
  const user = users.find(u => u.teacher === teacher);
  return {
    ...teacher,
    user: user ? { _id: user._id, email: user.email, role: user.role, isActive: user.isActive } : null,
  };
};

// historical attendance so reports look alive
const statuses = ['PRESENT', 'PRESENT', 'PRESENT', 'LATE', 'ABSENT'];
teachers.filter(t => t.status === 'APPROVED').forEach((teacher, ti) => {
  for (let d = 1; d <= 14; d++) {
    if ((ti + d) % 7 === 0) continue;
    const date = new Date();
    date.setDate(date.getDate() - d);
    const status = statuses[(ti + d) % statuses.length];
    const isAbsent = status === 'ABSENT';
    const late = status === 'LATE';
    const checkIn = isAbsent ? null : `${late ? '08' : '07'}:${late ? '18' : '45'}`;
    const checkOut = isAbsent ? null : '16:05';
    attendanceRecords.push({
      _id: id('r'),
      teacher: { _id: teacher._id, fullName: teacher.fullName, teacherId: teacher.teacherId, department: teacher.department },
      sessionType: 'MORNING',
      date: date.toISOString(),
      checkIn,
      checkOut,
      status,
      workingDuration: isAbsent ? '0h 0m' : '8h 20m',
      createdAt: date.toISOString(),
    });
  }
});

leaveRequests.push(
  {
    _id: id('l'),
    teacher: { _id: teachers[1]._id, fullName: teachers[1].fullName, teacherId: teachers[1].teacherId, department: teachers[1].department },
    leaveType: 'SICK',
    startDate: new Date(Date.now() + 2 * 864e5).toISOString(),
    endDate: new Date(Date.now() + 3 * 864e5).toISOString(),
    reason: 'Medical appointment and recovery',
    totalDays: 2,
    status: 'PENDING',
    createdAt: new Date(Date.now() - 864e5).toISOString(),
    reviewedAt: null,
    reviewedBy: null,
  },
  {
    _id: id('l'),
    teacher: { _id: teachers[2]._id, fullName: teachers[2].fullName, teacherId: teachers[2].teacherId, department: teachers[2].department },
    leaveType: 'PERSONAL',
    startDate: new Date(Date.now() - 5 * 864e5).toISOString(),
    endDate: new Date(Date.now() - 4 * 864e5).toISOString(),
    reason: 'Family commitment out of town',
    totalDays: 2,
    status: 'APPROVED',
    createdAt: new Date(Date.now() - 8 * 864e5).toISOString(),
    reviewedAt: new Date(Date.now() - 7 * 864e5).toISOString(),
    reviewedBy: { name: 'School Administrator' },
  }
);

// ---------------------------------------------------------------- notifications
const notifications = [];

const addNotification = (user, type, title, message, isRead = false, minutesAgo = 0) => {
  const createdAt = new Date(Date.now() - minutesAgo * 60000).toISOString();
  notifications.push({
    _id: id('n'),
    recipient: user._id,
    type,
    title,
    message,
    isRead,
    readAt: isRead ? createdAt : null,
    createdAt,
    relatedEntity: null,
  });
};

const adminUser = users.find(u => u.email === 'admin@school.edu');
const headUser = users.find(u => u.email === 'head@school.edu');
const demoTeacherUser = users.find(u => u.email === 'teacher@school.edu');

addNotification(adminUser, 'GENERAL', 'Welcome to Smart Attendance', 'Your administrator workspace is ready.', true, 3 * 24 * 60);
addNotification(adminUser, 'ACCOUNT_APPROVED', '2 teachers awaiting approval', 'Peter Wilson and Fatima Bello need review.', false, 90);
addNotification(adminUser, 'GENERAL', 'Monthly report ready', 'Attendance analytics for this month are available.', false, 30);

addNotification(headUser, 'LATE_ARRIVAL', 'Late arrival recorded', 'Sarah Johnson checked in late this morning.', false, 60);
addNotification(headUser, 'SESSION_STARTED', 'Morning session active', 'The morning attendance session is open.', false, 20);

addNotification(demoTeacherUser, 'ACCOUNT_APPROVED', 'Account approved', 'Your teacher account has been approved.', true, 5 * 24 * 60);
addNotification(demoTeacherUser, 'ATTENDANCE_CHECK_IN', 'Check-in recorded', 'Your morning check-in has been recorded successfully.', true, 60);
addNotification(demoTeacherUser, 'SESSION_STARTED', 'Attendance session started', 'Scan the QR code to check in.', false, 10);

const notifyUser = (user, type, title, message) => {
  if (user) addNotification(user, type, title, message);
};

const notifyManagers = (type, title, message) => {
  users
    .filter(u => u.role === 'admin' || u.role === 'head_teacher')
    .forEach(u => addNotification(u, type, title, message));
};

const approvedTeachers = () => teachers.filter(t => t.status === 'APPROVED');
const userForTeacher = (teacher) => users.find(u => u.teacher === teacher);

// ---------------------------------------------------------------- session state
let activeSession = null;

const rotateToken = () => {
  if (!activeSession) return;
  const now = Date.now();
  if (!activeSession.token || now >= activeSession.tokenExpiresAt) {
    activeSession.token = jwt.sign(
      { sid: activeSession._id, type: activeSession.type, iat: Math.floor(now / 1000) },
      JWT_SECRET,
      { expiresIn: TOKEN_TTL_SECONDS + 15 }
    );
    activeSession.tokenIssuedAt = now;
    activeSession.tokenExpiresAt = now + TOKEN_TTL_SECONDS * 1000;
  }
};

const sessionPayload = () => {
  if (!activeSession) {
    return {
      active: false,
      morning: { active: false, startTime: '08:00', endTime: '12:00' },
      afternoon: { active: false, startTime: '13:00', endTime: '17:00' },
      checkIns: [],
    };
  }
  rotateToken();
  return {
    active: true,
    type: activeSession.type,
    token: activeSession.token,
    expiresAt: new Date(activeSession.tokenExpiresAt).toISOString(),
    startedAt: activeSession.startedAt,
    checkIns: activeSession.checkIns,
    morning: { active: activeSession.type === 'MORNING', startTime: '08:00', endTime: '12:00' },
    afternoon: { active: activeSession.type === 'AFTERNOON', startTime: '13:00', endTime: '17:00' },
  };
};

const todayKey = (date = new Date()) => date.toISOString().slice(0, 10);
const timeLabel = (date = new Date()) => date.toTimeString().slice(0, 5);

// ---------------------------------------------------------------- auth helpers
const auth = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ success: false, message: 'Not authenticated' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = users.find(u => u._id === payload.id);
    if (!user) return res.status(401).json({ success: false, message: 'User not found' });
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
};

const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: 'You do not have permission to do this' });
  }
  next();
};

const sessionUser = (user) => {
  const data = publicUser(user);
  if (user.role === 'teacher') {
    const teacher = teachers.find(t => users.find(u => u._id === user._id && u.teacher === t));
    data.teacher = teacher || null;
  }
  return data;
};

const issueTokens = (user) => ({
  accessToken: jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: '7d' }),
  refreshToken: jwt.sign({ id: user._id, refresh: true }, JWT_REFRESH_SECRET, { expiresIn: '30d' }),
});

// ---------------------------------------------------------------- auth routes
app.post('/api/auth/login', (req, res) => {
  const { identifier, password } = req.body || {};
  if (!identifier || !password) {
    return res.status(400).json({ success: false, message: 'Email/Teacher ID and password are required' });
  }

  let user = users.find(u => u.email === identifier.toLowerCase());
  if (!user) {
    const teacher = teachers.find(t => t.teacherId === String(identifier).toUpperCase());
    if (teacher) user = users.find(u => u.teacher === teacher);
  }

  if (!user || user.password !== password) {
    return res.status(401).json({ success: false, message: 'Invalid credentials' });
  }
  if (!user.isActive) {
    return res.status(403).json({ success: false, message: 'Account is deactivated' });
  }
  if (user.role === 'teacher' && user.teacher?.status !== 'APPROVED') {
    return res.status(403).json({
      success: false,
      message: `Your account is ${(user.teacher?.status || 'pending').toLowerCase().replace('_', ' ')}`,
    });
  }

  const tokens = issueTokens(user);
  res.json({ success: true, message: 'Login successful', data: { user: sessionUser(user), ...tokens } });
});

app.post('/api/auth/logout', auth, (req, res) => {
  res.json({ success: true, message: 'Logged out successfully' });
});

app.post('/api/auth/refresh', (req, res) => {
  const { refreshToken } = req.body || {};
  try {
    const payload = jwt.verify(refreshToken, JWT_REFRESH_SECRET);
    const user = users.find(u => u._id === payload.id);
    if (!user) throw new Error('missing');
    res.json({ success: true, data: issueTokens(user) });
  } catch (error) {
    res.status(401).json({ success: false, message: 'Invalid refresh token' });
  }
});

app.get('/api/auth/me', auth, (req, res) => {
  res.json({ success: true, data: { user: sessionUser(req.user) } });
});

app.put('/api/auth/profile', auth, (req, res) => {
  const { fullName, phone, subject, address, emergencyContact } = req.body || {};
  if (req.user.role === 'teacher') {
    const teacher = req.user.teacher;
    if (!teacher) return res.status(404).json({ success: false, message: 'Teacher profile not found' });
    if (fullName) teacher.fullName = fullName;
    if (phone !== undefined) teacher.phone = phone;
    if (subject !== undefined) teacher.subject = subject;
    if (address !== undefined) teacher.address = address;
    if (emergencyContact) teacher.emergencyContact = emergencyContact;
    req.user.fullName = fullName || req.user.fullName;
  } else if (fullName) {
    req.user.fullName = fullName;
  }
  res.json({ success: true, message: 'Profile updated successfully', data: { user: sessionUser(req.user) } });
});

app.put('/api/auth/change-password', auth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (req.user.password !== currentPassword) {
    return res.status(400).json({ success: false, message: 'Current password is incorrect' });
  }
  if (!newPassword || newPassword.length < 8) {
    return res.status(400).json({ success: false, message: 'New password must be at least 8 characters' });
  }
  req.user.password = newPassword;
  res.json({ success: true, message: 'Password changed successfully' });
});

app.post('/api/auth/register', (req, res) => {
  const { fullName, teacherId, email, phone, department, subject, password } = req.body || {};
  if (!fullName || !teacherId || !email || !department || !password) {
    return res.status(400).json({ success: false, message: 'All required fields must be filled' });
  }
  if (users.some(u => u.email === email.toLowerCase())) {
    return res.status(400).json({ success: false, message: 'Email already registered' });
  }
  if (teachers.some(t => t.teacherId === teacherId.toUpperCase())) {
    return res.status(400).json({ success: false, message: 'Teacher ID already registered' });
  }
  createAccount({ email, password, role: 'teacher', fullName, teacherId, department, subject, status: 'PENDING_APPROVAL', phone });
  res.status(201).json({
    success: true,
    message: 'Registration successful. Your account is pending administrator approval.',
    data: { teacherId: teacherId.toUpperCase(), status: 'PENDING_APPROVAL' },
  });
});

app.post('/api/auth/forgot-password', (req, res) => {
  res.json({
    success: true,
    message: 'If the email exists, a reset link will be sent',
    data: { resetToken: 'demo-reset-token' },
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  res.json({ success: true, message: 'Password reset successful' });
});

// ---------------------------------------------------------------- teachers
app.get('/api/teachers/stats', auth, (req, res) => {
  const presentToday = activeSession
    ? new Set(activeSession.checkIns.map(c => c.teacher._id)).size
    : new Set(attendanceRecords.filter(r => todayKey(new Date(r.date)) === todayKey() && r.status !== 'ABSENT').map(r => r.teacher._id)).size;
  const approved = teachers.filter(t => t.status === 'APPROVED').length;
  const lateToday = activeSession ? activeSession.checkIns.filter(c => c.status === 'LATE').length : 0;
  const onLeaveToday = leaveRequests.filter(l => l.status === 'APPROVED' && new Date(l.startDate) <= new Date() && new Date(l.endDate) >= new Date()).length;

  res.json({
    success: true,
    data: {
      total: teachers.length,
      totalTeachers: teachers.length,
      approved,
      pending: teachers.filter(t => t.status === 'PENDING_APPROVAL').length,
      rejected: teachers.filter(t => t.status === 'REJECTED').length,
      suspended: teachers.filter(t => t.status === 'SUSPENDED').length,
      presentToday,
      lateToday,
      absentToday: Math.max(0, approved - presentToday - onLeaveToday),
      onLeaveToday,
      attendanceRate: approved ? Math.round((presentToday / approved) * 100) : 0,
      byDepartment: departments.map(d => ({
        departmentId: d._id,
        name: d.name,
        code: d.code,
        count: teachers.filter(t => t.departmentId === d._id && t.status === 'APPROVED').length,
      })),
    },
  });
});

app.get('/api/teachers', auth, (req, res) => {
  const { page = 1, limit = 20, status, department, search } = req.query;
  let list = [...teachers];

  if (status) list = list.filter(t => t.status === status);
  if (department) list = list.filter(t => t.departmentId === department);
  if (search) {
    const q = String(search).toLowerCase();
    list = list.filter(t => t.fullName.toLowerCase().includes(q) || t.teacherId.toLowerCase().includes(q));
  }

  const total = list.length;
  const pageNum = parseInt(page, 10) || 1;
  const perPage = parseInt(limit, 10) || 20;
  const start = (pageNum - 1) * perPage;
  const paged = list.slice(start, start + perPage).map(teacherWithUser);

  res.json({
    success: true,
    data: {
      teachers: paged,
      pagination: {
        currentPage: pageNum,
        totalPages: Math.ceil(total / perPage),
        totalItems: total,
        itemsPerPage: perPage,
      },
    },
  });
});

app.post('/api/teachers', auth, requireRole('admin'), (req, res) => {
  const { fullName, teacherId, email, phone, department, subject, password } = req.body || {};
  if (!fullName || !teacherId || !email || !department || !password) {
    return res.status(400).json({ success: false, message: 'Full name, teacher ID, email, department and password are required' });
  }
  if (users.some(u => u.email === email.toLowerCase())) {
    return res.status(400).json({ success: false, message: 'Email already registered' });
  }
  if (teachers.some(t => t.teacherId === teacherId.toUpperCase())) {
    return res.status(400).json({ success: false, message: 'Teacher ID already registered' });
  }
  const user = createAccount({ email, password, role: 'teacher', fullName, teacherId, department, subject, status: 'APPROVED', phone });
  res.status(201).json({ success: true, message: 'Teacher created successfully', data: { teacher: teacherWithUser(user.teacher) } });
});

app.get('/api/teachers/:id', auth, (req, res) => {
  const teacher = teachers.find(t => t._id === req.params.id);
  if (!teacher) return res.status(404).json({ success: false, message: 'Teacher not found' });
  res.json({ success: true, data: { teacher: teacherWithUser(teacher) } });
});

const teacherAction = (handler) => (req, res) => {
  const teacher = teachers.find(t => t._id === req.params.id);
  if (!teacher) return res.status(404).json({ success: false, message: 'Teacher not found' });
  handler(teacher, req);
  res.json({ success: true, message: 'Teacher updated successfully', data: { teacher: teacherWithUser(teacher) } });
};

app.put('/api/teachers/:id/approve', auth, requireRole('admin'), teacherAction((teacher) => {
  teacher.status = 'APPROVED';
  teacher.approvedAt = new Date().toISOString();
}));

app.put('/api/teachers/:id/reject', auth, requireRole('admin'), teacherAction((teacher, req) => {
  teacher.status = 'REJECTED';
  teacher.rejectionReason = req.body?.reason || 'Rejected by administrator';
}));

app.put('/api/teachers/:id/suspend', auth, requireRole('admin'), teacherAction((teacher) => {
  teacher.status = 'SUSPENDED';
}));

app.put('/api/teachers/:id/reactivate', auth, requireRole('admin'), teacherAction((teacher) => {
  teacher.status = 'APPROVED';
}));

app.put('/api/teachers/:id', auth, requireRole('admin'), (req, res) => {
  const teacher = teachers.find(t => t._id === req.params.id);
  if (!teacher) return res.status(404).json({ success: false, message: 'Teacher not found' });
  const { fullName, phone, department, subject, address, emergencyContact } = req.body || {};
  if (fullName) teacher.fullName = fullName;
  if (phone !== undefined) teacher.phone = phone;
  if (department) {
    teacher.departmentId = department;
    teacher.department = departmentOf(department);
  }
  if (subject !== undefined) teacher.subject = subject;
  if (address !== undefined) teacher.address = address;
  if (emergencyContact) teacher.emergencyContact = emergencyContact;
  res.json({ success: true, message: 'Teacher updated successfully', data: { teacher: teacherWithUser(teacher) } });
});

app.delete('/api/teachers/:id', auth, requireRole('admin'), (req, res) => {
  const index = teachers.findIndex(t => t._id === req.params.id);
  if (index === -1) return res.status(404).json({ success: false, message: 'Teacher not found' });
  const [teacher] = teachers.splice(index, 1);
  const userIndex = users.findIndex(u => u.teacher === teacher);
  if (userIndex !== -1) users.splice(userIndex, 1);
  res.json({ success: true, message: 'Teacher deleted successfully' });
});

// ---------------------------------------------------------------- departments
app.get('/api/departments', (req, res) => {
  const list = departments.map(d => ({
    ...d,
    teacherCount: teachers.filter(t => t.departmentId === d._id).length,
    headTeacher: null,
  }));
  res.json({
    success: true,
    data: {
      departments: list,
      pagination: { currentPage: 1, totalPages: 1, totalItems: list.length, itemsPerPage: list.length || 1 },
    },
  });
});

app.post('/api/departments', auth, requireRole('admin'), (req, res) => {
  const { name, code, description, isActive } = req.body || {};
  if (!name || !code) return res.status(400).json({ success: false, message: 'Name and code are required' });
  if (departments.some(d => d.code === code.toUpperCase())) {
    return res.status(400).json({ success: false, message: 'Department code already exists' });
  }
  const dept = {
    _id: id('d'),
    name,
    code: code.toUpperCase(),
    description: description || '',
    isActive: isActive !== false,
    createdAt: new Date().toISOString(),
  };
  departments.push(dept);
  res.status(201).json({ success: true, message: 'Department created', data: { department: dept } });
});

app.put('/api/departments/:id', auth, requireRole('admin'), (req, res) => {
  const dept = departments.find(d => d._id === req.params.id);
  if (!dept) return res.status(404).json({ success: false, message: 'Department not found' });
  const { name, code, description, isActive } = req.body || {};
  if (name) dept.name = name;
  if (code) dept.code = code.toUpperCase();
  if (description !== undefined) dept.description = description;
  if (isActive !== undefined) dept.isActive = isActive;
  teachers.forEach(t => {
    if (t.departmentId === dept._id) t.department = departmentOf(dept._id);
  });
  res.json({ success: true, message: 'Department updated', data: { department: dept } });
});

app.delete('/api/departments/:id', auth, requireRole('admin'), (req, res) => {
  const index = departments.findIndex(d => d._id === req.params.id);
  if (index === -1) return res.status(404).json({ success: false, message: 'Department not found' });
  departments.splice(index, 1);
  res.json({ success: true, message: 'Department deleted' });
});

// ---------------------------------------------------------------- school settings
const schoolSettings = {
  schoolName: 'Springfield High School',
  schoolCode: 'SHS',
  address: '45 Education Avenue, Springfield',
  phone: '+1 (555) 000-1234',
  email: 'office@springfield.edu',
  workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
  morningSession: { startTime: '08:00', endTime: '12:00', gracePeriod: 10, closingTime: '09:00' },
  afternoonSession: { startTime: '13:00', endTime: '17:00', gracePeriod: 10, closingTime: '14:00' },
  timezone: 'America/New_York',
  geofence: {
    enabled: true,
    label: 'Springfield High School - Main Campus',
    latitude: 40.7128,
    longitude: -74.0060,
    radiusMeters: 250,
  },
  isActive: true,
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

const scanAttempts = [];

const verifyGeofence = (location) => {
  const geo = schoolSettings.geofence || {};
  if (!geo.enabled) {
    return { verification: { method: 'GPS_DISABLED', verified: true, distanceMeters: null } };
  }
  const lat = Number(location?.latitude);
  const lng = Number(location?.longitude);
  if (!location || Number.isNaN(lat) || Number.isNaN(lng)) {
    return { error: 'Location is required for attendance. Enable location access and try again.' };
  }
  const distance = distanceMeters(lat, lng, geo.latitude, geo.longitude);
  if (distance > geo.radiusMeters) {
    return {
      error: `Check-in rejected: you are ${distance} m from school and must be within ${geo.radiusMeters} m.`,
      distanceMeters: distance,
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
      checkedAt: new Date().toISOString(),
    },
  };
};

const closingTimeFor = (type) => {
  const config = type === 'AFTERNOON' ? schoolSettings.afternoonSession : schoolSettings.morningSession;
  return config?.closingTime || '09:00';
};

const statusForCheckIn = (type, date = new Date()) => (
  timeLabel(date) > closingTimeFor(type) ? 'LATE' : 'PRESENT'
);

const getTodayRecord = (teacher) => attendanceRecords.find(r =>
  r.teacher._id === teacher._id && todayKey(new Date(r.date)) === todayKey()
);

app.get('/api/school-settings', (req, res) => {
  res.json({ success: true, data: { settings: schoolSettings } });
});

app.put('/api/school-settings', auth, requireRole('admin'), (req, res) => {
  Object.assign(schoolSettings, req.body || {});
  res.json({ success: true, message: 'Settings saved', data: { settings: schoolSettings } });
});

// ---------------------------------------------------------------- attendance sessions
app.get('/api/sessions/current', auth, (req, res) => {
  res.json({ success: true, data: sessionPayload() });
});

app.post('/api/sessions/start', auth, requireRole('admin', 'head_teacher'), (req, res) => {
  const type = req.body?.type === 'AFTERNOON' ? 'AFTERNOON' : 'MORNING';
  activeSession = {
    _id: id('s'),
    type,
    startedAt: new Date().toISOString(),
    token: null,
    tokenExpiresAt: 0,
    checkIns: [],
  };
  approvedTeachers().forEach((teacher) => {
    notifyUser(
      userForTeacher(teacher),
      'SESSION_STARTED',
      `${type === 'MORNING' ? 'Morning' : 'Afternoon'} attendance is open`,
      'Scan the live QR code to check in before the grace period ends.'
    );
  });
  res.json({ success: true, message: 'Session started', data: sessionPayload() });
});

app.post('/api/sessions/stop', auth, requireRole('admin', 'head_teacher'), (req, res) => {
  if (activeSession) {
    const checkedIn = new Set(activeSession.checkIns.map(c => c.teacher._id));
    teachers.filter(t => checkedIn.has(t._id)).forEach((teacher) => {
      notifyUser(userForTeacher(teacher), 'SESSION_ENDED', 'Session ended', 'Your attendance for this session is closed.');
    });
  }
  activeSession = null;
  res.json({ success: true, message: 'Session stopped', data: sessionPayload() });
});

app.post('/api/sessions/remind', auth, requireRole('admin', 'head_teacher'), (req, res) => {
  if (!activeSession) {
    return res.status(400).json({ success: false, message: 'Start a session before sending reminders' });
  }
  const checkedIn = new Set(activeSession.checkIns.map(c => c.teacher._id));
  const missing = approvedTeachers().filter(t => !checkedIn.has(t._id));
  missing.forEach((teacher) => {
    notifyUser(
      userForTeacher(teacher),
      'ATTENDANCE_REMINDER',
      'Attendance reminder',
      `You have not checked in for the ${activeSession.type.toLowerCase()} session yet.`
    );
  });
  res.json({ success: true, message: `Reminder sent to ${missing.length} teacher(s)`, data: { reminded: missing.length } });
});

const logScanAttempt = (teacher, type, message, payload = {}) => {
  scanAttempts.push({
    _id: id('sa'),
    teacher: teacher
      ? { _id: teacher._id, fullName: teacher.fullName, teacherId: teacher.teacherId }
      : null,
    type,
    message,
    createdAt: new Date().toISOString(),
    ...payload,
  });
  if (scanAttempts.length > 500) scanAttempts.shift();
};

app.post('/api/attendance/scan', auth, requireRole('teacher'), (req, res) => {
  const { token, location } = req.body || {};
  if (!activeSession) {
    return res.status(400).json({ success: false, message: 'There is no active attendance session' });
  }

  const teacher = req.user.teacher;
  let record = getTodayRecord(teacher);

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.sid !== activeSession._id) {
      logScanAttempt(teacher, 'WRONG_SESSION', 'Scanned a QR code from an old session');
      return res.status(400).json({ success: false, message: 'This QR code belongs to an old session' });
    }
  } catch (error) {
    logScanAttempt(teacher, 'EXPIRED_TOKEN', 'Scanned an expired QR token');
    rotateToken();
    return res.status(400).json({ success: false, message: 'QR code expired. Please scan the current code.' });
  }

  if (record && record.checkOut) {
    logScanAttempt(teacher, 'DUPLICATE_CHECK_IN', 'Attempted to check in after attendance was completed', { recordId: record._id });
    return res.status(400).json({ success: false, message: 'Attendance already completed for today' });
  }

  const geofence = verifyGeofence(location);
  if (geofence.error) {
    logScanAttempt(teacher, 'OUT_OF_ZONE', geofence.error, { distanceMeters: geofence.distanceMeters });
    return res.status(400).json({
      success: false,
      message: geofence.error,
      data: { distanceMeters: geofence.distanceMeters, verification: { method: 'GPS', verified: false } },
    });
  }

  const now = new Date();
  if (!record) {
    const status = statusForCheckIn(activeSession.type, now);
    record = {
      _id: id('r'),
      teacher: { _id: teacher._id, fullName: teacher.fullName, teacherId: teacher.teacherId, department: teacher.department },
      sessionType: activeSession.type,
      date: now.toISOString(),
      checkIn: timeLabel(now),
      checkOut: null,
      status,
      workingDuration: '0h 0m',
      source: 'ONLINE',
      verification: geofence.verification,
      createdAt: now.toISOString(),
    };
    attendanceRecords.push(record);
    activeSession.checkIns.push({
      _id: id('c'),
      teacher: { _id: teacher._id, fullName: teacher.fullName, teacherId: teacher.teacherId },
      time: timeLabel(now),
      status,
    });
    notifyUser(
      req.user,
      'ATTENDANCE_CHECK_IN',
      'Check-in recorded',
      `Your ${activeSession.type.toLowerCase()} check-in at ${timeLabel(now)} was recorded as ${status}.`
    );
    if (status === 'LATE') {
      notifyManagers(
        'LATE_ARRIVAL',
        'Late arrival recorded',
        `${teacher.fullName} checked in late at ${timeLabel(now)} (${geofence.verification.distanceMeters} m from school).`
      );
    }
    return res.json({
      success: true,
      message: 'Check-in recorded successfully!',
      data: { action: 'check-in', record, minutesLate: status === 'LATE' ? 1 : 0, verification: geofence.verification },
    });
  }

  record.checkOut = timeLabel(now);
  record.workingDuration = '8h 15m';
  notifyUser(req.user, 'ATTENDANCE_CHECK_OUT', 'Check-out recorded', `Your check-out at ${timeLabel(now)} was recorded.`);
  return res.json({ success: true, message: 'Check-out recorded successfully!', data: { action: 'check-out', record } });
});

app.post('/api/attendance/offline-sync', auth, requireRole('teacher'), (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items.slice(0, 25) : [];
  if (!items.length) {
    return res.status(400).json({ success: false, message: 'No offline attendance items to sync' });
  }
  const teacher = req.user.teacher;
  const results = items.map((item) => {
    const clientId = item?.clientId;
    if (!clientId) return { clientId: null, status: 'REJECTED', message: 'Missing client id' };

    try {
      const payload = jwt.verify(item.token, JWT_SECRET);
      if (!activeSession || payload.sid !== activeSession._id) {
        throw new Error('The session for this offline scan is no longer active');
      }
      const geofence = verifyGeofence(item.location);
      if (geofence.error) throw new Error(geofence.error);

      let record = getTodayRecord(teacher);
      if (record && record.checkOut) {
        return { clientId, status: 'REJECTED', message: 'Attendance already completed for today' };
      }

      const scannedAt = new Date(item.scannedAt);
      const stamp = Number.isNaN(scannedAt.getTime()) ? new Date() : scannedAt;
      if (!record) {
        const status = statusForCheckIn(activeSession.type, stamp);
        record = {
          _id: id('r'),
          teacher: { _id: teacher._id, fullName: teacher.fullName, teacherId: teacher.teacherId, department: teacher.department },
          sessionType: activeSession.type,
          date: stamp.toISOString(),
          checkIn: timeLabel(stamp),
          checkOut: item.action === 'check-out' ? timeLabel(stamp) : null,
          status,
          workingDuration: '0h 0m',
          source: 'OFFLINE_SYNC',
          verification: { ...geofence.verification, method: 'GPS_OFFLINE_QUEUE', syncedAt: new Date().toISOString() },
          createdAt: stamp.toISOString(),
        };
        attendanceRecords.push(record);
        activeSession.checkIns.push({
          _id: id('c'),
          teacher: { _id: teacher._id, fullName: teacher.fullName, teacherId: teacher.teacherId },
          time: timeLabel(stamp),
          status,
        });
      } else if (!record.checkOut) {
        record.checkOut = timeLabel(stamp);
        record.workingDuration = '8h 15m';
      }

      notifyUser(req.user, 'ATTENDANCE_CHECK_IN', 'Offline attendance synced', `Your offline scan from ${timeLabel(stamp)} was verified and synced.`);
      return { clientId, status: 'SYNCED', message: 'Verified and synced', verification: geofence.verification };
    } catch (error) {
      let record = getTodayRecord(teacher);
      if (!record) {
        record = {
          _id: id('r'),
          teacher: { _id: teacher._id, fullName: teacher.fullName, teacherId: teacher.teacherId, department: teacher.department },
          sessionType: activeSession?.type || 'MORNING',
          date: new Date().toISOString(),
          checkIn: null,
          checkOut: null,
          status: 'PENDING_REVIEW',
          workingDuration: '0h 0m',
          source: 'OFFLINE_SYNC',
          verification: {
            method: 'GPS_OFFLINE_QUEUE',
            verified: false,
            reason: error.message,
            syncedAt: new Date().toISOString(),
          },
          pendingReview: true,
          createdAt: new Date().toISOString(),
        };
        attendanceRecords.push(record);
      }
      logScanAttempt(teacher, 'OFFLINE_UNVERIFIED', `Offline attendance needs review: ${error.message}`);
      notifyUser(req.user, 'ATTENDANCE_REMINDER', 'Offline attendance needs review', 'Your offline scan could not be verified and was marked as pending review. It was not counted as present.');
      return { clientId, status: 'PENDING_REVIEW', message: 'Could not verify offline scan. Marked as pending review; not counted as present.' };
    }
  });

  res.json({ success: true, message: 'Offline sync processed', data: { results } });
});

app.get('/api/attendance/today', auth, (req, res) => {
  if (req.user.role !== 'teacher' || !req.user.teacher) {
    return res.json({ success: true, data: { today: null } });
  }
  const record = attendanceRecords.find(r =>
    r.teacher._id === req.user.teacher._id && todayKey(new Date(r.date)) === todayKey()
  );
  res.json({
    success: true,
    data: {
      today: record
        ? { checkIn: record.checkIn, checkOut: record.checkOut, status: record.status }
        : { checkIn: null, checkOut: null, status: 'NOT_CHECKED_IN' },
    },
  });
});

app.get('/api/attendance/records', auth, (req, res) => {
  let list = [...attendanceRecords];
  if (req.user.role === 'teacher' && req.user.teacher) {
    list = list.filter(r => r.teacher._id === req.user.teacher._id);
  }
  list.sort((a, b) => new Date(b.date) - new Date(a.date));
  const limit = parseInt(req.query.limit, 10) || 500;
  res.json({ success: true, data: { records: list.slice(0, limit), total: list.length } });
});

// ---------------------------------------------------------------- notifications
app.get('/api/notifications', auth, (req, res) => {
  let list = notifications.filter(n => n.recipient === req.user._id);
  if (req.query.isRead !== undefined) {
    const wantRead = req.query.isRead === 'true';
    list = list.filter(n => n.isRead === wantRead);
  }

  list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;
  const total = list.length;

  res.json({
    success: true,
    data: {
      notifications: list.slice((page - 1) * limit, page * limit),
      unreadCount: notifications.filter(n => n.recipient === req.user._id && !n.isRead).length,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: limit,
      },
    },
  });
});

app.patch('/api/notifications/read-all', auth, (req, res) => {
  let modified = 0;
  notifications.forEach(n => {
    if (n.recipient === req.user._id && !n.isRead) {
      n.isRead = true;
      n.readAt = new Date().toISOString();
      modified += 1;
    }
  });
  res.json({ success: true, message: 'All notifications marked as read', data: { modifiedCount: modified } });
});

app.patch('/api/notifications/:id/read', auth, (req, res) => {
  const notification = notifications.find(n => n._id === req.params.id && n.recipient === req.user._id);
  if (!notification) return res.status(404).json({ success: false, message: 'Notification not found' });
  if (!notification.isRead) {
    notification.isRead = true;
    notification.readAt = new Date().toISOString();
  }
  res.json({ success: true, message: 'Notification marked as read', data: { notification } });
});

app.delete('/api/notifications/read', auth, (req, res) => {
  let deleted = 0;
  for (let i = notifications.length - 1; i >= 0; i -= 1) {
    if (notifications[i].recipient === req.user._id && notifications[i].isRead) {
      notifications.splice(i, 1);
      deleted += 1;
    }
  }
  res.json({ success: true, message: 'Read notifications deleted', data: { deletedCount: deleted } });
});

app.delete('/api/notifications/:id', auth, (req, res) => {
  const index = notifications.findIndex(n => n._id === req.params.id && n.recipient === req.user._id);
  if (index === -1) return res.status(404).json({ success: false, message: 'Notification not found' });
  if (!notifications[index].isRead) {
    return res.status(400).json({ success: false, message: 'Read the notification before deleting it' });
  }
  notifications.splice(index, 1);
  res.json({ success: true, message: 'Notification deleted' });
});

// ---------------------------------------------------------------- leave requests
app.get('/api/leave-requests', auth, (req, res) => {
  let list = [...leaveRequests];
  if (req.user.role === 'teacher' && req.user.teacher) {
    list = list.filter(l => l.teacher._id === req.user.teacher._id);
  }
  list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ success: true, data: { requests: list, total: list.length } });
});

app.post('/api/leave-requests', auth, (req, res) => {
  const { leaveType, startDate, endDate, reason, document } = req.body || {};
  const teacher = req.user.teacher;
  if (!teacher) return res.status(403).json({ success: false, message: 'Only teachers can submit leave requests' });
  if (!startDate || !endDate || !reason) {
    return res.status(400).json({ success: false, message: 'Start date, end date and reason are required' });
  }
  if (new Date(endDate) < new Date(startDate)) {
    return res.status(400).json({ success: false, message: 'End date cannot be before the start date' });
  }
  const totalDays = Math.round((new Date(endDate) - new Date(startDate)) / 864e5) + 1;
  const request = {
    _id: id('l'),
    teacher: { _id: teacher._id, fullName: teacher.fullName, teacherId: teacher.teacherId, department: teacher.department },
    leaveType: leaveType || 'OTHER',
    startDate,
    endDate,
    reason,
    totalDays,
    status: 'PENDING',
    document: document && document.dataUrl ? {
      name: String(document.name || 'supporting-document').slice(0, 120),
      type: String(document.type || 'application/octet-stream'),
      size: Number(document.size) || 0,
      dataUrl: document.dataUrl,
      uploadedAt: new Date().toISOString(),
    } : null,
    createdAt: new Date().toISOString(),
    reviewedAt: null,
    reviewedBy: null,
  };
  leaveRequests.push(request);
  notifyManagers(
    'LEAVE_REQUESTED',
    'New leave request',
    `${teacher.fullName} requested ${totalDays} day(s) of ${request.leaveType.toLowerCase()} leave starting ${new Date(startDate).toLocaleDateString()}.`
  );
  res.status(201).json({ success: true, message: 'Leave request submitted', data: { request } });
});

app.get('/api/leave-requests/:id/document', auth, (req, res) => {
  const request = leaveRequests.find(l => l._id === req.params.id);
  if (!request) return res.status(404).json({ success: false, message: 'Leave request not found' });
  if (req.user.role === 'teacher' && request.teacher._id !== req.user.teacher?._id) {
    return res.status(403).json({ success: false, message: 'You cannot access this document' });
  }
  if (!request.document?.dataUrl) {
    return res.status(404).json({ success: false, message: 'No document attached to this request' });
  }
  const match = /^data:([^;]+);base64,(.+)$/.exec(request.document.dataUrl);
  if (!match) return res.status(400).json({ success: false, message: 'Invalid document data' });
  res.setHeader('Content-Type', match[1]);
  res.setHeader('Content-Disposition', `inline; filename="${request.document.name.replace(/"/g, '')}"`);
  res.send(Buffer.from(match[2], 'base64'));
});

const applyApprovedLeave = (request) => {
  const start = new Date(request.startDate);
  const end = new Date(request.endDate);
  for (const day = new Date(start); day <= end; day.setDate(day.getDate() + 1)) {
    const weekday = day.getDay();
    if (weekday === 0 || weekday === 6) continue;
    const existing = attendanceRecords.find(r =>
      r.teacher._id === request.teacher._id && todayKey(new Date(r.date)) === todayKey(day)
    );
    if (existing) {
      if (existing.status !== 'PRESENT' && existing.status !== 'LATE') {
        existing.status = 'ON_LEAVE';
        existing.leaveRequestId = request._id;
      }
    } else {
      attendanceRecords.push({
        _id: id('r'),
        teacher: { ...request.teacher },
        sessionType: 'MORNING',
        date: new Date(day).toISOString(),
        checkIn: null,
        checkOut: null,
        status: 'ON_LEAVE',
        workingDuration: '0h 0m',
        leaveRequestId: request._id,
        createdAt: new Date(day).toISOString(),
      });
    }
  }
};

app.patch('/api/leave-requests/:id', auth, requireRole('admin', 'head_teacher'), (req, res) => {
  const request = leaveRequests.find(l => l._id === req.params.id);
  if (!request) return res.status(404).json({ success: false, message: 'Leave request not found' });
  const { status, rejectionReason } = req.body || {};
  if (status) request.status = status;
  if (rejectionReason) request.rejectionReason = rejectionReason;
  request.reviewedAt = new Date().toISOString();
  request.reviewedBy = { name: req.user.fullName || req.user.email };

  const teacherUser = users.find(u => u.teacher && u.teacher._id === request.teacher._id);
  if (status === 'APPROVED') {
    applyApprovedLeave(request);
    notifyUser(teacherUser, 'LEAVE_APPROVED', 'Leave approved', `Your ${request.leaveType.toLowerCase()} leave from ${new Date(request.startDate).toLocaleDateString()} to ${new Date(request.endDate).toLocaleDateString()} was approved. Attendance has been updated.`);
  } else if (status === 'REJECTED') {
    notifyUser(teacherUser, 'LEAVE_REJECTED', 'Leave rejected', rejectionReason || 'Your leave request was rejected by the reviewer.');
  }

  res.json({ success: true, message: 'Leave request updated', data: { request } });
});

// ---------------------------------------------------------------- performance
const monthKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

const elapsedWorkingDays = (month) => {
  const [year, monthIndex] = month.split('-').map(Number);
  const now = new Date();
  const isCurrentMonth = year === now.getFullYear() && monthIndex === now.getMonth() + 1;
  const lastDay = isCurrentMonth
    ? now.getDate()
    : new Date(year, monthIndex, 0).getDate();
  let count = 0;
  for (let day = 1; day <= lastDay; day += 1) {
    const weekday = new Date(year, monthIndex - 1, day).getDay();
    if (weekday !== 0 && weekday !== 6) count += 1;
  }
  return Math.max(count, 1);
};

const computePerformance = (teacher, month) => {
  const records = attendanceRecords.filter(r =>
    r.teacher._id === teacher._id && monthKey(new Date(r.date)) === month
  );
  const present = records.filter(r => r.status === 'PRESENT').length;
  const late = records.filter(r => r.status === 'LATE').length;
  const onLeave = records.filter(r => r.status === 'ON_LEAVE').length;
  const absent = records.filter(r => r.status === 'ABSENT').length;
  const pendingReview = records.filter(r => r.status === 'PENDING_REVIEW').length;
  const workingDays = elapsedWorkingDays(month);
  const unexcusedAbsences = absent + Math.max(0, workingDays - present - late - onLeave - absent);
  const punctualityScore = present + late > 0 ? Math.round((present / (present + late)) * 100) : 100;
  const attendanceRate = Math.min(100, Math.round(((present + late + onLeave) / workingDays) * 100));
  const reliability = Math.max(0, 100 - unexcusedAbsences * 10);
  const overallScore = Math.max(0, Math.min(100, Math.round(
    attendanceRate * 0.5 + punctualityScore * 0.3 + reliability * 0.2
  )));
  return {
    teacher: {
      _id: teacher._id,
      fullName: teacher.fullName,
      teacherId: teacher.teacherId,
      department: teacher.department,
    },
    month,
    workingDays,
    presentDays: present,
    lateDays: late,
    leaveDays: onLeave,
    absentDays: absent,
    unexcusedAbsences,
    pendingReviewDays: pendingReview,
    attendanceRate,
    punctualityScore,
    overallScore,
    grade: overallScore >= 90 ? 'A' : overallScore >= 80 ? 'B' : overallScore >= 70 ? 'C' : overallScore >= 60 ? 'D' : 'F',
  };
};

app.get('/api/performance', auth, (req, res) => {
  const month = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : monthKey(new Date());
  if (req.user.role === 'teacher') {
    const result = req.user.teacher ? computePerformance(req.user.teacher, month) : null;
    return res.json({ success: true, data: { month, teacher: result, teachers: result ? [result] : [] } });
  }
  let list = approvedTeachers();
  if (req.query.department) list = list.filter(t => t.departmentId === req.query.department);
  const rows = list.map(t => computePerformance(t, month)).sort((a, b) => b.overallScore - a.overallScore);
  const average = rows.length ? Math.round(rows.reduce((sum, r) => sum + r.overallScore, 0) / rows.length) : 0;
  res.json({
    success: true,
    data: {
      month,
      teachers: rows,
      summary: {
        averageScore: average,
        topPerformer: rows[0] || null,
        needsSupport: rows.filter(r => r.overallScore < 70).length,
        totalTeachers: rows.length,
      },
    },
  });
});

// ---------------------------------------------------------------- reports
app.get('/api/reports', auth, requireRole('admin', 'head_teacher'), (req, res) => {
  const type = ['daily', 'weekly', 'monthly'].includes(req.query.type) ? req.query.type : 'weekly';
  const now = new Date();
  let start = new Date(now);
  let end = new Date(now);
  if (req.query.start && req.query.end) {
    start = new Date(req.query.start);
    end = new Date(req.query.end);
  } else if (type === 'weekly') {
    start.setDate(start.getDate() - 6);
  } else if (type === 'monthly') {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
  }
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);

  let list = attendanceRecords.filter(r => {
    const date = new Date(r.date);
    return date >= start && date <= end;
  });
  if (req.query.department) {
    list = list.filter(r => r.teacher.department?._id === req.query.department);
  }
  if (req.query.teacherId) {
    list = list.filter(r => r.teacher._id === req.query.teacherId);
  }

  const count = (status) => list.filter(r => r.status === status).length;
  const totals = {
    records: list.length,
    present: count('PRESENT'),
    late: count('LATE'),
    absent: count('ABSENT'),
    onLeave: count('ON_LEAVE'),
    pendingReview: count('PENDING_REVIEW'),
  };
  totals.attendanceRate = totals.records
    ? Math.round(((totals.present + totals.late + totals.onLeave) / totals.records) * 100)
    : 0;
  totals.lateRate = totals.present + totals.late
    ? Math.round((totals.late / (totals.present + totals.late)) * 100)
    : 0;

  const statusKey = {
    PRESENT: 'present',
    LATE: 'late',
    ABSENT: 'absent',
    ON_LEAVE: 'onLeave',
    PENDING_REVIEW: 'pendingReview',
  };

  const teacherMap = new Map();
  list.forEach((record) => {
    const key = record.teacher._id;
    if (!teacherMap.has(key)) {
      teacherMap.set(key, {
        teacher: record.teacher,
        present: 0, late: 0, absent: 0, onLeave: 0, pendingReview: 0, total: 0,
      });
    }
    const row = teacherMap.get(key);
    row.total += 1;
    if (statusKey[record.status]) row[statusKey[record.status]] += 1;
  });
  const teacherRows = [...teacherMap.values()].map((row) => ({
    ...row,
    attendanceRate: row.total ? Math.round(((row.present + row.late + row.onLeave) / row.total) * 100) : 0,
  })).sort((a, b) => b.attendanceRate - a.attendanceRate);

  const trendMap = new Map();
  list.forEach((record) => {
    const key = todayKey(new Date(record.date));
    if (!trendMap.has(key)) trendMap.set(key, { date: key, present: 0, late: 0, absent: 0, onLeave: 0 });
    const row = trendMap.get(key);
    if (statusKey[record.status]) row[statusKey[record.status]] += 1;
  });
  const trend = [...trendMap.values()].sort((a, b) => a.date.localeCompare(b.date));

  res.json({
    success: true,
    data: {
      type,
      range: { start: start.toISOString(), end: end.toISOString() },
      totals,
      teachers: teacherRows,
      trend,
      generatedAt: new Date().toISOString(),
    },
  });
});

// ---------------------------------------------------------------- emergency alerts
const emergencyAlerts = [];

app.get('/api/emergency-alerts', auth, (req, res) => {
  const list = [...emergencyAlerts].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({
    success: true,
    data: {
      alerts: list,
      activeCount: list.filter(a => a.status === 'ACTIVE').length,
    },
  });
});

app.post('/api/emergency-alerts', auth, requireRole('admin', 'head_teacher'), (req, res) => {
  const { title, message, severity } = req.body || {};
  if (!title || !message) {
    return res.status(400).json({ success: false, message: 'Title and message are required' });
  }
  const alert = {
    _id: id('em'),
    title: String(title).slice(0, 120),
    message: String(message).slice(0, 600),
    severity: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(severity) ? severity : 'HIGH',
    status: 'ACTIVE',
    createdBy: { name: req.user.fullName || req.user.email, role: req.user.role },
    createdAt: new Date().toISOString(),
    resolvedAt: null,
  };
  emergencyAlerts.push(alert);
  users.forEach((u) => {
    addNotification(u, 'EMERGENCY', `Emergency: ${alert.title}`, alert.message);
  });
  res.status(201).json({ success: true, message: 'Emergency alert broadcast', data: { alert } });
});

app.patch('/api/emergency-alerts/:id/resolve', auth, requireRole('admin', 'head_teacher'), (req, res) => {
  const alert = emergencyAlerts.find(a => a._id === req.params.id);
  if (!alert) return res.status(404).json({ success: false, message: 'Alert not found' });
  alert.status = 'RESOLVED';
  alert.resolvedAt = new Date().toISOString();
  alert.resolvedBy = req.user.fullName || req.user.email;
  res.json({ success: true, message: 'Alert resolved', data: { alert } });
});

// ---------------------------------------------------------------- fraud detection
app.get('/api/fraud-alerts', auth, requireRole('admin', 'head_teacher'), (req, res) => {
  const geo = schoolSettings.geofence || { radiusMeters: 250 };
  const flags = [];

  attendanceRecords.slice(-400).forEach((record) => {
    const verification = record.verification;
    if (record.status === 'PENDING_REVIEW' || record.pendingReview) {
      flags.push({
        _id: `fraud-${record._id}`,
        type: 'UNVERIFIED_OFFLINE_ATTENDANCE',
        severity: 'HIGH',
        teacher: record.teacher,
        message: 'Offline attendance could not be verified and is pending review.',
        createdAt: record.createdAt,
        recordId: record._id,
      });
      return;
    }
    if (verification?.accuracy && verification.accuracy > 100) {
      flags.push({
        _id: `fraud-acc-${record._id}`,
        type: 'LOW_GPS_ACCURACY',
        severity: 'MEDIUM',
        teacher: record.teacher,
        message: `GPS accuracy was ${verification.accuracy} m at check-in.`,
        createdAt: record.createdAt,
        recordId: record._id,
      });
    }
    if (verification?.distanceMeters != null && geo.radiusMeters) {
      const ratio = verification.distanceMeters / geo.radiusMeters;
      if (ratio > 0.8) {
        flags.push({
          _id: `fraud-edge-${record._id}`,
          type: 'BORDERLINE_GEOFENCE',
          severity: 'LOW',
          teacher: record.teacher,
          message: `Check-in was ${verification.distanceMeters} m away (${Math.round(ratio * 100)}% of the allowed radius).`,
          createdAt: record.createdAt,
          recordId: record._id,
        });
      }
    }
  });

  const failures = new Map();
  scanAttempts.forEach((attempt) => {
    if (!attempt.teacher) return;
    const entry = failures.get(attempt.teacher._id) || { teacher: attempt.teacher, count: 0, lastAt: attempt.createdAt, types: [] };
    entry.count += 1;
    entry.lastAt = attempt.createdAt;
    entry.types = [...new Set([...entry.types, attempt.type])];
    failures.set(attempt.teacher._id, entry);
  });
  failures.forEach((entry) => {
    if (entry.count >= 3) {
      flags.push({
        _id: `fraud-fail-${entry.teacher._id}`,
        type: 'REPEATED_FAILED_SCANS',
        severity: entry.count >= 6 ? 'HIGH' : 'MEDIUM',
        teacher: entry.teacher,
        message: `${entry.count} failed attendance attempts (${entry.types.join(', ')}).`,
        createdAt: entry.lastAt,
      });
    }
  });

  flags.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({
    success: true,
    data: {
      flags,
      summary: {
        total: flags.length,
        high: flags.filter(f => f.severity === 'HIGH').length,
        medium: flags.filter(f => f.severity === 'MEDIUM').length,
        low: flags.filter(f => f.severity === 'LOW').length,
      },
    },
  });
});

// ---------------------------------------------------------------- digital staff ID
const staffIdToken = (teacher) => jwt.sign(
  { staffId: teacher.teacherId, teacherRecordId: teacher._id, name: teacher.fullName },
  JWT_SECRET,
  { expiresIn: '365d' }
);

app.get('/api/staff-id/verify', auth, (req, res) => {
  try {
    const payload = jwt.verify(req.query.token, JWT_SECRET);
    const teacher = teachers.find(t => t._id === payload.teacherRecordId);
    if (!teacher) throw new Error('missing');
    res.json({
      success: true,
      data: {
        valid: teacher.status === 'APPROVED',
        teacher: {
          _id: teacher._id,
          fullName: teacher.fullName,
          teacherId: teacher.teacherId,
          department: teacher.department,
          status: teacher.status,
        },
      },
    });
  } catch (error) {
    res.status(400).json({ success: false, message: 'Invalid or expired staff ID card' });
  }
});

app.get('/api/staff-id/me', auth, requireRole('teacher'), (req, res) => {
  const teacher = req.user.teacher;
  if (!teacher) return res.status(404).json({ success: false, message: 'Teacher profile not found' });
  res.json({
    success: true,
    data: {
      teacher,
      qrToken: staffIdToken(teacher),
      issuedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 365 * 864e5).toISOString(),
    },
  });
});

app.get('/api/staff-id/:teacherRecordId', auth, requireRole('admin', 'head_teacher'), (req, res) => {
  const teacher = teachers.find(t => t._id === req.params.teacherRecordId);
  if (!teacher) return res.status(404).json({ success: false, message: 'Teacher not found' });
  res.json({
    success: true,
    data: {
      teacher,
      qrToken: staffIdToken(teacher),
      issuedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 365 * 864e5).toISOString(),
    },
  });
});

// ---------------------------------------------------------------- automatic reminders
setInterval(() => {
  if (!activeSession) return;
  const checkedIn = new Set(activeSession.checkIns.map(c => c.teacher._id));
  approvedTeachers()
    .filter(t => !checkedIn.has(t._id))
    .forEach((teacher) => {
      notifyUser(
        userForTeacher(teacher),
        'ATTENDANCE_REMINDER',
        'Attendance reminder',
        `The ${activeSession.type.toLowerCase()} session is still open and you have not checked in.`
      );
    });
}, 10 * 60 * 1000);

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'Demo server is running', timestamp: new Date().toISOString() });
});

app.use((req, res) => {
  res.status(404).json({ success: false, message: `Demo route not found: ${req.method} ${req.originalUrl}` });
});

const server = app.listen(PORT, () => {
  console.log(`Demo API running on http://localhost:${PORT}`);
  console.log('Accounts:');
  console.log('  admin@school.edu   / Admin@123');
  console.log('  head@school.edu    / Head@123');
  console.log('  teacher@school.edu / Teacher@123  (TCH100)');
});

module.exports = server;
