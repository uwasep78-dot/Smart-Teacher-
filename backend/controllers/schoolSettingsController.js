const SchoolSettings = require('../models/SchoolSettings');
const AuditLog = require('../models/AuditLog');

exports.getSchoolSettings = async (req, res) => {
  try {
    const settings = await SchoolSettings.findOne();
    
    res.json({
      success: true,
      data: { settings }
    });
  } catch (error) {
    console.error('Get school settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch school settings'
    });
  }
};

exports.getBasicSettings = async (req, res) => {
  try {
    const settings = await SchoolSettings.findOne();

    res.json({
      success: true,
      data: {
        settings: settings ? {
          schoolName: settings.schoolName,
          schoolCode: settings.schoolCode,
          logo: settings.logo,
          timezone: settings.timezone,
          workingDays: settings.workingDays,
          morningSession: settings.morningSession,
          afternoonSession: settings.afternoonSession,
          academicYear: settings.academicYear,
          geofence: settings.geofence
        } : null
      }
    });
  } catch (error) {
    console.error('Get basic school settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch school settings'
    });
  }
};

exports.updateSchoolSettings = async (req, res) => {
  try {
    const {
      schoolName,
      schoolCode,
      address,
      phone,
      email,
      logo,
      workingDays,
      morningSession,
      afternoonSession,
      timezone,
      isActive,
      academicYear,
      geofence,
      notificationPreferences,
      security
    } = req.body;
    
    let settings = await SchoolSettings.findOne();
    
    if (!settings) {
      settings = await SchoolSettings.create({
        schoolName,
        schoolCode: schoolCode?.toUpperCase(),
        address,
        phone,
        email,
        logo,
        workingDays,
        morningSession,
        afternoonSession,
        timezone,
        isActive,
        academicYear,
        geofence,
        notificationPreferences,
        security
      });
    } else {
      if (schoolName) settings.schoolName = schoolName;
      if (schoolCode) settings.schoolCode = schoolCode.toUpperCase();
      if (address !== undefined) settings.address = address;
      if (phone !== undefined) settings.phone = phone;
      if (email !== undefined) settings.email = email;
      if (logo !== undefined) settings.logo = logo;
      if (workingDays) settings.workingDays = workingDays;
      if (morningSession) settings.morningSession = { ...settings.morningSession.toObject(), ...morningSession };
      if (afternoonSession) settings.afternoonSession = { ...settings.afternoonSession.toObject(), ...afternoonSession };
      if (timezone) settings.timezone = timezone;
      if (isActive !== undefined) settings.isActive = isActive;
      if (academicYear) settings.academicYear = { ...settings.academicYear.toObject(), ...academicYear };
      if (geofence) {
        settings.geofence = {
          ...settings.geofence.toObject(),
          ...geofence,
          latitude: geofence.latitude != null ? Number(geofence.latitude) : settings.geofence.latitude,
          longitude: geofence.longitude != null ? Number(geofence.longitude) : settings.geofence.longitude,
          radiusMeters: geofence.radiusMeters != null ? Number(geofence.radiusMeters) : settings.geofence.radiusMeters
        };
      }
      if (notificationPreferences) {
        settings.notificationPreferences = {
          ...settings.notificationPreferences.toObject(),
          ...notificationPreferences
        };
      }
      if (security) {
        settings.security = { ...settings.security.toObject(), ...security };
      }
      
      await settings.save();
    }
    
    await AuditLog.create({
      user: req.user._id,
      action: 'SCHOOL_SETTINGS_UPDATED',
      resource: 'SchoolSettings',
      resourceId: settings._id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    
    res.json({
      success: true,
      message: 'School settings updated successfully',
      data: { settings }
    });
  } catch (error) {
    console.error('Update school settings error:', error);
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'School code already exists'
      });
    }
    res.status(500).json({
      success: false,
      message: 'Failed to update school settings'
    });
  }
};