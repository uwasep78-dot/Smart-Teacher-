const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const Teacher = require('../models/Teacher');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');

const generateTokens = (userId) => {
  const accessToken = jwt.sign(
    { id: userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN }
  );
  
  const refreshToken = jwt.sign(
    { id: userId },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN }
  );
  
  return { accessToken, refreshToken };
};

const setTokenCookies = (res, accessToken, refreshToken) => {
  const isProduction = process.env.NODE_ENV === 'production';
  
  res.cookie('token', accessToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
  
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    maxAge: 30 * 24 * 60 * 60 * 1000
  });
};

const clearTokenCookies = (res) => {
  res.clearCookie('token');
  res.clearCookie('refreshToken');
};

exports.register = async (req, res) => {
  try {
    const { fullName, teacherId, email, phone, department, subject, password } = req.body;
    
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Email already registered'
      });
    }
    
    const existingTeacher = await Teacher.findOne({ teacherId: teacherId.toUpperCase() });
    if (existingTeacher) {
      return res.status(400).json({
        success: false,
        message: 'Teacher ID already registered'
      });
    }
    
    const user = await User.create({
      email,
      password,
      role: 'teacher'
    });
    
    const teacher = await Teacher.create({
      user: user._id,
      teacherId: teacherId.toUpperCase(),
      fullName,
      phone,
      department,
      subject,
      status: 'PENDING_APPROVAL'
    });
    
    const admins = await User.find({ role: 'admin' });
    for (const admin of admins) {
      await Notification.create({
        recipient: admin._id,
        type: 'GENERAL',
        title: 'New Teacher Registration',
        message: `Teacher ${fullName} (${teacherId}) has registered and is pending approval.`,
        relatedEntity: {
          entityType: 'Teacher',
          entityId: teacher._id
        }
      });
    }
    
    await AuditLog.create({
      user: user._id,
      action: 'TEACHER_REGISTERED',
      resource: 'Teacher',
      resourceId: teacher._id,
      details: { email, teacherId },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    
    res.status(201).json({
      success: true,
      message: 'Registration successful. Your account is pending administrator approval.',
      data: {
        teacherId: teacher.teacherId,
        status: teacher.status
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Registration failed'
    });
  }
};

exports.login = async (req, res) => {
  try {
    const { identifier, password, rememberMe } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email/Teacher ID and password are required'
      });
    }

    let user = null;
    if (String(identifier).includes('@')) {
      user = await User.findOne({ email: String(identifier).toLowerCase() }).select('+password');
    } else {
      const teacher = await Teacher.findOne({ teacherId: String(identifier).toUpperCase() });
      if (teacher) {
        user = await User.findById(teacher.user).select('+password');
      }
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }
    
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }
    
    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Account is deactivated'
      });
    }
    
    if (user.role === 'teacher') {
      const teacher = await Teacher.findOne({ user: user._id });
      if (!teacher || teacher.status !== 'APPROVED') {
        return res.status(403).json({
          success: false,
          message: teacher ? `Your account is ${teacher.status.toLowerCase().replace('_', ' ')}` : 'Teacher profile not found'
        });
      }
    }
    
    user.lastLogin = new Date();
    await user.save();
    
    const { accessToken, refreshToken } = generateTokens(user._id);
    
    user.refreshToken = refreshToken;
    await user.save();
    
    if (rememberMe) {
      setTokenCookies(res, accessToken, refreshToken);
    }
    
    await AuditLog.create({
      user: user._id,
      action: 'USER_LOGIN',
      resource: 'User',
      resourceId: user._id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    
    const userData = user.toJSON();
    if (user.role === 'teacher') {
      const teacher = await Teacher.findOne({ user: user._id }).populate('department');
      userData.teacher = teacher;
    }
    
    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: userData,
        accessToken: rememberMe ? undefined : accessToken,
        refreshToken: rememberMe ? undefined : refreshToken
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed'
    });
  }
};

exports.logout = async (req, res) => {
  try {
    if (req.user) {
      req.user.refreshToken = undefined;
      await req.user.save();
      
      await AuditLog.create({
        user: req.user._id,
        action: 'USER_LOGOUT',
        resource: 'User',
        resourceId: req.user._id,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });
    }
    
    clearTokenCookies(res);
    
    res.json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      success: false,
      message: 'Logout failed'
    });
  }
};

exports.refreshToken = async (req, res) => {
  try {
    const refreshToken = req.cookies.refreshToken || req.body.refreshToken;
    
    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: 'Refresh token not provided'
      });
    }
    
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const user = await User.findById(decoded.id).select('+refreshToken');
    
    if (!user || user.refreshToken !== refreshToken) {
      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token'
      });
    }
    
    const { accessToken: newAccessToken, refreshToken: newRefreshToken } = generateTokens(user._id);
    
    user.refreshToken = newRefreshToken;
    await user.save();
    
    setTokenCookies(res, newAccessToken, newRefreshToken);
    
    res.json({
      success: true,
      data: {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken
      }
    });
  } catch (error) {
    console.error('Refresh token error:', error);
    clearTokenCookies(res);
    res.status(401).json({
      success: false,
      message: 'Invalid or expired refresh token'
    });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.json({
        success: true,
        message: 'If the email exists, a reset link will be sent'
      });
    }
    
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
    
    user.passwordResetToken = resetTokenHash;
    user.passwordResetExpires = Date.now() + 10 * 60 * 1000;
    await user.save({ validateBeforeSave: false });
    
    await AuditLog.create({
      user: user._id,
      action: 'PASSWORD_RESET_REQUESTED',
      resource: 'User',
      resourceId: user._id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    
    res.json({
      success: true,
      message: 'If the email exists, a reset link will be sent',
      data: process.env.NODE_ENV === 'development' ? { resetToken } : {}
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process password reset request'
    });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;
    
    const resetTokenHash = crypto.createHash('sha256').update(token).digest('hex');
    
    const user = await User.findOne({
      passwordResetToken: resetTokenHash,
      passwordResetExpires: { $gt: Date.now() }
    });
    
    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset token'
      });
    }
    
    user.password = password;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    user.refreshToken = undefined;
    await user.save();
    
    await AuditLog.create({
      user: user._id,
      action: 'PASSWORD_RESET',
      resource: 'User',
      resourceId: user._id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    
    clearTokenCookies(res);
    
    res.json({
      success: true,
      message: 'Password reset successful'
    });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({
      success: false,
      message: 'Password reset failed'
    });
  }
};

exports.getMe = async (req, res) => {
  try {
    const user = req.user.toJSON();
    
    if (user.role === 'teacher') {
      const teacher = await Teacher.findOne({ user: req.user._id }).populate('department');
      user.teacher = teacher;
    }
    
    res.json({
      success: true,
      data: { user }
    });
  } catch (error) {
    console.error('Get me error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get user data'
    });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { fullName, phone, subject, address, emergencyContact } = req.body;
    
    const teacher = await Teacher.findOne({ user: req.user._id });
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher profile not found'
      });
    }
    
    if (fullName) teacher.fullName = fullName;
    if (phone) teacher.phone = phone;
    if (subject) teacher.subject = subject;
    if (address) teacher.address = address;
    if (emergencyContact) teacher.emergencyContact = emergencyContact;
    
    await teacher.save();
    
    await AuditLog.create({
      user: req.user._id,
      action: 'PROFILE_UPDATED',
      resource: 'Teacher',
      resourceId: teacher._id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    
    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: { teacher }
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile'
    });
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    const user = await User.findById(req.user._id).select('+password');
    
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }
    
    user.password = newPassword;
    user.refreshToken = undefined;
    await user.save();
    
    clearTokenCookies(res);
    
    await AuditLog.create({
      user: user._id,
      action: 'PASSWORD_CHANGED',
      resource: 'User',
      resourceId: user._id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    
    res.json({
      success: true,
      message: 'Password changed successfully. Please log in again.'
    });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to change password'
    });
  }
};

exports.uploadProfilePicture = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }
    
    const teacher = await Teacher.findOne({ user: req.user._id });
    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher profile not found'
      });
    }
    
    teacher.profilePicture = req.file.path;
    await teacher.save();
    
    res.json({
      success: true,
      message: 'Profile picture uploaded successfully',
      data: { profilePicture: teacher.profilePicture }
    });
  } catch (error) {
    console.error('Upload profile picture error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to upload profile picture'
    });
  }
};