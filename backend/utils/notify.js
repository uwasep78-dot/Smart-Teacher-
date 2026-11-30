const Notification = require('../models/Notification');
const User = require('../models/User');
const Teacher = require('../models/Teacher');

const safeCreate = async (payload) => {
  try {
    await Notification.create(payload);
  } catch (error) {
    if (error.name !== 'ValidationError') {
      console.error('Notification error:', error.message);
    }
  }
};

const notifyUser = (userId, type, title, message, relatedEntity) => {
  if (!userId) return;
  return safeCreate({
    recipient: userId,
    type,
    title,
    message,
    relatedEntity
  });
};

const notifyManagers = async (type, title, message, relatedEntity) => {
  const managers = await User.find({ role: { $in: ['admin', 'head_teacher'] }, isActive: true }).select('_id');
  await Promise.all(managers.map((manager) => safeCreate({
    recipient: manager._id,
    type,
    title,
    message,
    relatedEntity
  })));
};

const notifyApprovedTeachers = async (type, title, message, relatedEntity) => {
  const teachers = await Teacher.find({ status: 'APPROVED' }).select('user');
  await Promise.all(teachers.map((teacher) => safeCreate({
    recipient: teacher.user,
    type,
    title,
    message,
    relatedEntity
  })));
};

module.exports = {
  notifyUser,
  notifyManagers,
  notifyApprovedTeachers
};
