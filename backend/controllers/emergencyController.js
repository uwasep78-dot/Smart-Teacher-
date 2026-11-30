const EmergencyAlert = require('../models/EmergencyAlert');
const User = require('../models/User');
const { getSettings } = require('../utils/attendance');
const { notifyUser } = require('../utils/notify');

const serializeAlert = (alert) => {
  const value = alert.toObject ? alert.toObject() : alert;
  return {
    _id: value._id,
    title: value.title,
    message: value.message,
    severity: value.severity,
    status: value.status,
    createdBy: value.createdBy,
    createdAt: value.createdAt,
    resolvedAt: value.resolvedAt,
    resolvedBy: value.resolvedBy
  };
};

exports.getAlerts = async (req, res) => {
  try {
    const alerts = await EmergencyAlert.find()
      .populate('createdBy', 'email role')
      .populate('resolvedBy', 'email role')
      .sort({ createdAt: -1 })
      .limit(100);

    res.json({
      success: true,
      data: {
        alerts: alerts.map(serializeAlert),
        activeCount: alerts.filter((alert) => alert.status === 'ACTIVE').length
      }
    });
  } catch (error) {
    console.error('Get emergency alerts error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch emergency alerts' });
  }
};

exports.createAlert = async (req, res) => {
  try {
    const { title, message, severity } = req.body;
    if (!title || !message) {
      return res.status(400).json({ success: false, message: 'Title and message are required' });
    }

    const alert = await EmergencyAlert.create({
      title: String(title).slice(0, 120),
      message: String(message).slice(0, 600),
      severity: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(severity) ? severity : 'HIGH',
      status: 'ACTIVE',
      createdBy: req.user._id
    });

    const settings = await getSettings();
    if (settings?.notificationPreferences?.emergencyAlerts !== false) {
      const users = await User.find({ isActive: true }).select('_id');
      await Promise.all(users.map((user) => notifyUser(
        user._id,
        'EMERGENCY',
        `Emergency: ${alert.title}`,
        alert.message
      )));
    }

    const populated = await EmergencyAlert.findById(alert._id)
      .populate('createdBy', 'email role')
      .populate('resolvedBy', 'email role');

    res.status(201).json({
      success: true,
      message: 'Emergency alert broadcast',
      data: { alert: serializeAlert(populated) }
    });
  } catch (error) {
    console.error('Create emergency alert error:', error);
    res.status(500).json({ success: false, message: 'Failed to broadcast emergency alert' });
  }
};

exports.resolveAlert = async (req, res) => {
  try {
    const alert = await EmergencyAlert.findById(req.params.id);
    if (!alert) {
      return res.status(404).json({ success: false, message: 'Alert not found' });
    }

    alert.status = 'RESOLVED';
    alert.resolvedBy = req.user._id;
    alert.resolvedAt = new Date();
    await alert.save();

    const populated = await EmergencyAlert.findById(alert._id)
      .populate('createdBy', 'email role')
      .populate('resolvedBy', 'email role');

    res.json({ success: true, message: 'Alert resolved', data: { alert: serializeAlert(populated) } });
  } catch (error) {
    console.error('Resolve emergency alert error:', error);
    res.status(500).json({ success: false, message: 'Failed to resolve alert' });
  }
};
