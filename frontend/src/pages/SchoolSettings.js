import React, { useState, useEffect } from 'react';
import { schoolSettingsAPI } from '../services/api';
import { getCurrentPosition } from '../services/geo';
import { Save, Clock, Calendar, CheckCircle, MapPin, ImagePlus, Bell, ShieldCheck, GraduationCap } from 'lucide-react';

const DAYS_OF_WEEK = [
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'
];

const WORKING_DAY_DEFAULTS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

export default function SchoolSettings() {
  const [settings, setSettings] = useState({
    schoolName: '',
    schoolCode: '',
    address: '',
    phone: '',
    email: '',
    logo: '',
    workingDays: WORKING_DAY_DEFAULTS,
    morningSession: {
      startTime: '08:00',
      endTime: '12:00',
      gracePeriod: 10,
      closingTime: '09:00',
    },
    afternoonSession: {
      startTime: '13:00',
      endTime: '17:00',
      gracePeriod: 10,
      closingTime: '14:00',
    },
    timezone: 'UTC',
    geofence: {
      enabled: true,
      label: 'Main Campus',
      latitude: 40.7128,
      longitude: -74.0060,
      radiusMeters: 250,
    },
    academicYear: {
      label: '2026/2027',
      startDate: '2026-09-01',
      endDate: '2027-06-30',
    },
    notificationPreferences: {
      attendanceReminders: true,
      lateArrivalAlerts: true,
      leaveRequestAlerts: true,
      emergencyAlerts: true,
      emailNotifications: false,
    },
    security: {
      sessionTimeoutMinutes: 480,
      maxLoginAttempts: 5,
      requireStrongPassword: true,
    },
    isActive: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const fetchSettings = async () => {
    try {
      const response = await schoolSettingsAPI.get();
      if (response.data.data.settings) {
        const loaded = response.data.data.settings;
        setSettings(prev => ({
          ...prev,
          ...loaded,
          geofence: { ...prev.geofence, ...(loaded.geofence || {}) },
          academicYear: { ...prev.academicYear, ...(loaded.academicYear || {}) },
          notificationPreferences: { ...prev.notificationPreferences, ...(loaded.notificationPreferences || {}) },
          security: { ...prev.security, ...(loaded.security || {}) },
        }));
      }
    } catch (error) {
      console.error('Failed to fetch settings:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setSettings(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleNestedChange = (section, field, value) => {
    setSettings(prev => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value,
      },
    }));
  };

  const handleWorkingDayChange = (day) => {
    setSettings(prev => ({
      ...prev,
      workingDays: prev.workingDays.includes(day)
        ? prev.workingDays.filter(d => d !== day)
        : [...prev.workingDays, day],
    }));
  };

  const handleLogoUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setMessage({ type: 'error', text: 'Please choose an image file for the school logo.' });
      return;
    }
    if (file.size > 1024 * 1024) {
      setMessage({ type: 'error', text: 'Logo must be smaller than 1 MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSettings(prev => ({ ...prev, logo: reader.result }));
      setMessage({ type: 'success', text: 'Logo selected. Save settings to apply.' });
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage({ type: '', text: '' });

    try {
      await schoolSettingsAPI.update(settings);
      setMessage({ type: 'success', text: 'Settings saved successfully!' });
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'Failed to save settings' });
    } finally {
      setSaving(false);
    }
  };

  const handleUseMyLocation = async () => {
    try {
      const position = await getCurrentPosition();
      setSettings(prev => ({
        ...prev,
        geofence: {
          ...prev.geofence,
          latitude: Number(position.latitude.toFixed(6)),
          longitude: Number(position.longitude.toFixed(6)),
        },
      }));
      setMessage({ type: 'success', text: 'Coordinates captured from this device. Save settings to apply.' });
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="page-header">
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle">School information, logo, attendance schedule, academic year, notifications and account security</p>
      </div>

      {message.text && (
        <div className={`p-4 rounded-lg ${message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`} role="alert">
          <div className="flex items-center gap-2">
            {message.type === 'success' ? (
              <CheckCircle className="w-5 h-5" />
            ) : (
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            )}
            <span>{message.text}</span>
          </div>
        </div>
      )}

      {/* School Information */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <svg className="w-5 h-5 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
            School Information
          </h3>
        </div>
        <div className="card-body space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 p-4 rounded-xl bg-gray-50 border border-gray-100">
            <div className="w-20 h-20 rounded-2xl bg-white border border-gray-200 flex items-center justify-center overflow-hidden flex-shrink-0">
              {settings.logo ? (
                <img src={settings.logo} alt="School logo" className="w-full h-full object-cover" />
              ) : (
                <GraduationCap className="w-9 h-9 text-primary-400" />
              )}
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-gray-900">School logo</p>
              <p className="text-xs text-gray-500 mt-0.5">Shown in the app header, sidebar and staff ID. PNG or JPG, up to 1 MB.</p>
              <div className="flex flex-wrap items-center gap-2 mt-3">
                <label className="btn-secondary cursor-pointer">
                  <ImagePlus className="w-4 h-4 mr-2" />
                  Upload logo
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                </label>
                {settings.logo && (
                  <button
                    type="button"
                    onClick={() => setSettings(prev => ({ ...prev, logo: '' }))}
                    className="btn btn-sm border border-gray-300 text-gray-600 hover:bg-gray-100"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label htmlFor="schoolName" className="label">School Name *</label>
              <input
                type="text"
                id="schoolName"
                name="schoolName"
                value={settings.schoolName}
                onChange={handleChange}
                className="input"
                placeholder="e.g., Lincoln High School"
              />
            </div>
            <div>
              <label htmlFor="schoolCode" className="label">School Code *</label>
              <input
                type="text"
                id="schoolCode"
                name="schoolCode"
                value={settings.schoolCode}
                onChange={handleChange}
                className="input"
                placeholder="e.g., LHS"
                maxLength={20}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label htmlFor="address" className="label">Address</label>
              <textarea
                id="address"
                name="address"
                value={settings.address}
                onChange={handleChange}
                className="input min-h-[80px] resize-y"
                rows={2}
                placeholder="School address"
              />
            </div>
            <div>
              <label htmlFor="phone" className="label">Phone</label>
              <input
                type="tel"
                id="phone"
                name="phone"
                value={settings.phone}
                onChange={handleChange}
                className="input"
                placeholder="+1 (555) 123-4567"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input
                type="email"
                id="email"
                name="email"
                value={settings.email}
                onChange={handleChange}
                className="input"
                placeholder="admin@school.edu"
              />
            </div>
            <div>
              <label htmlFor="timezone" className="label">Timezone</label>
              <select
                id="timezone"
                name="timezone"
                value={settings.timezone}
                onChange={handleChange}
                className="input"
              >
                <option value="UTC">UTC</option>
                <option value="America/New_York">Eastern Time (US)</option>
                <option value="America/Chicago">Central Time (US)</option>
                <option value="America/Denver">Mountain Time (US)</option>
                <option value="America/Los_Angeles">Pacific Time (US)</option>
                <option value="Europe/London">London</option>
                <option value="Europe/Paris">Paris</option>
                <option value="Asia/Tokyo">Tokyo</option>
                <option value="Asia/Shanghai">Shanghai</option>
                <option value="Asia/Dubai">Dubai</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="isActive" className="label">School Status</label>
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="isActive"
                name="isActive"
                checked={settings.isActive}
                onChange={handleChange}
                className="w-5 h-5 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
              />
              <label htmlFor="isActive" className="text-sm text-gray-700">School is active</label>
            </div>
          </div>
        </div>
      </div>

      {/* Working Days */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-primary-600" />
            Working Days
          </h3>
        </div>
        <div className="card-body">
          <p className="text-sm text-gray-500 mb-4">Select the days when school is in session</p>
          <div className="flex flex-wrap gap-3">
            {DAYS_OF_WEEK.map(day => (
              <label key={day} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.workingDays.includes(day)}
                  onChange={() => handleWorkingDayChange(day)}
                  className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                />
                <span className="text-sm font-medium text-gray-700">{day}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Academic Year */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-primary-600" />
            Academic Year
          </h3>
        </div>
        <div className="card-body">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <label htmlFor="academicYearLabel" className="label">Year Label</label>
              <input
                type="text"
                id="academicYearLabel"
                value={settings.academicYear?.label || ''}
                onChange={(e) => handleNestedChange('academicYear', 'label', e.target.value)}
                className="input"
                placeholder="2026/2027"
              />
            </div>
            <div>
              <label htmlFor="academicYearStart" className="label">Start Date</label>
              <input
                type="date"
                id="academicYearStart"
                value={settings.academicYear?.startDate?.slice(0, 10) || ''}
                onChange={(e) => handleNestedChange('academicYear', 'startDate', e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label htmlFor="academicYearEnd" className="label">End Date</label>
              <input
                type="date"
                id="academicYearEnd"
                value={settings.academicYear?.endDate?.slice(0, 10) || ''}
                onChange={(e) => handleNestedChange('academicYear', 'endDate', e.target.value)}
                className="input"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Morning Session */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary-600" />
            Morning Session
          </h3>
        </div>
        <div className="card-body space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
            <div>
              <label htmlFor="morningStart" className="label">Start Time</label>
              <input
                type="time"
                id="morningStart"
                value={settings.morningSession?.startTime || '08:00'}
                onChange={(e) => handleNestedChange('morningSession', 'startTime', e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label htmlFor="morningEnd" className="label">End Time</label>
              <input
                type="time"
                id="morningEnd"
                value={settings.morningSession?.endTime || '12:00'}
                onChange={(e) => handleNestedChange('morningSession', 'endTime', e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label htmlFor="morningGrace" className="label">Grace Period (minutes)</label>
              <input
                type="number"
                id="morningGrace"
                value={settings.morningSession?.gracePeriod || 10}
                onChange={(e) => handleNestedChange('morningSession', 'gracePeriod', parseInt(e.target.value) || 0)}
                className="input"
                min="0"
                max="120"
              />
            </div>
            <div>
              <label htmlFor="morningClosing" className="label">Closing Time</label>
              <input
                type="time"
                id="morningClosing"
                value={settings.morningSession?.closingTime || '09:00'}
                onChange={(e) => handleNestedChange('morningSession', 'closingTime', e.target.value)}
                className="input"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Afternoon Session */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary-600" />
            Afternoon Session
          </h3>
        </div>
        <div className="card-body space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
            <div>
              <label htmlFor="afternoonStart" className="label">Start Time</label>
              <input
                type="time"
                id="afternoonStart"
                value={settings.afternoonSession?.startTime || '13:00'}
                onChange={(e) => handleNestedChange('afternoonSession', 'startTime', e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label htmlFor="afternoonEnd" className="label">End Time</label>
              <input
                type="time"
                id="afternoonEnd"
                value={settings.afternoonSession?.endTime || '17:00'}
                onChange={(e) => handleNestedChange('afternoonSession', 'endTime', e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label htmlFor="afternoonGrace" className="label">Grace Period (minutes)</label>
              <input
                type="number"
                id="afternoonGrace"
                value={settings.afternoonSession?.gracePeriod || 10}
                onChange={(e) => handleNestedChange('afternoonSession', 'gracePeriod', parseInt(e.target.value) || 0)}
                className="input"
                min="0"
                max="120"
              />
            </div>
            <div>
              <label htmlFor="afternoonClosing" className="label">Closing Time</label>
              <input
                type="time"
                id="afternoonClosing"
                value={settings.afternoonSession?.closingTime || '14:00'}
                onChange={(e) => handleNestedChange('afternoonSession', 'closingTime', e.target.value)}
                className="input"
              />
            </div>
          </div>
        </div>
      </div>

      {/* GPS School Zone */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <MapPin className="w-5 h-5 text-primary-600" />
            GPS School Zone
          </h3>
        </div>
        <div className="card-body space-y-5">
          <p className="text-sm text-gray-500">Teachers must check in from inside this zone. Out-of-zone scans are rejected and logged.</p>
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="geofenceEnabled"
              checked={!!settings.geofence?.enabled}
              onChange={(e) => handleNestedChange('geofence', 'enabled', e.target.checked)}
              className="w-5 h-5 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
            />
            <label htmlFor="geofenceEnabled" className="text-sm text-gray-700">Require GPS school-zone verification for check-in</label>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label htmlFor="geofenceLabel" className="label">Zone Label</label>
              <input
                type="text"
                id="geofenceLabel"
                value={settings.geofence?.label || ''}
                onChange={(e) => handleNestedChange('geofence', 'label', e.target.value)}
                className="input"
                placeholder="Main Campus"
              />
            </div>
            <div>
              <label htmlFor="geofenceRadius" className="label">Allowed Radius (meters)</label>
              <input
                type="number"
                id="geofenceRadius"
                value={settings.geofence?.radiusMeters ?? 250}
                onChange={(e) => handleNestedChange('geofence', 'radiusMeters', parseInt(e.target.value, 10) || 0)}
                className="input"
                min="10"
                max="5000"
              />
            </div>
            <div>
              <label htmlFor="geofenceLat" className="label">Latitude</label>
              <input
                type="number"
                step="any"
                id="geofenceLat"
                value={settings.geofence?.latitude ?? ''}
                onChange={(e) => handleNestedChange('geofence', 'latitude', parseFloat(e.target.value))}
                className="input"
                placeholder="40.7128"
              />
            </div>
            <div>
              <label htmlFor="geofenceLng" className="label">Longitude</label>
              <input
                type="number"
                step="any"
                id="geofenceLng"
                value={settings.geofence?.longitude ?? ''}
                onChange={(e) => handleNestedChange('geofence', 'longitude', parseFloat(e.target.value))}
                className="input"
                placeholder="-74.0060"
              />
            </div>
          </div>
          <button type="button" onClick={handleUseMyLocation} className="btn-secondary">
            <MapPin className="w-4 h-4 mr-2" />
            Use my current location
          </button>
        </div>
      </div>

      {/* Notification Preferences */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Bell className="w-5 h-5 text-primary-600" />
            Notification Preferences
          </h3>
        </div>
        <div className="card-body space-y-3">
          {[
            { key: 'attendanceReminders', label: 'Attendance reminders', hint: 'Notify teachers when a session opens or a check-in is missing.' },
            { key: 'lateArrivalAlerts', label: 'Late arrival alerts', hint: 'Alert the headteacher when a teacher checks in late.' },
            { key: 'leaveRequestAlerts', label: 'Leave request alerts', hint: 'Notify managers of new leave requests and outcomes.' },
            { key: 'emergencyAlerts', label: 'Emergency alerts', hint: 'Deliver emergency broadcasts to all active users.' },
            { key: 'emailNotifications', label: 'Email notifications', hint: 'Also send selected notifications by email where configured.' },
          ].map((option) => (
            <label key={option.key} className="flex items-start gap-3 p-3 rounded-lg border border-gray-100 hover:bg-gray-50 cursor-pointer">
              <input
                type="checkbox"
                checked={!!settings.notificationPreferences?.[option.key]}
                onChange={(e) => handleNestedChange('notificationPreferences', option.key, e.target.checked)}
                className="mt-0.5 w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
              />
              <span>
                <span className="block text-sm font-medium text-gray-900">{option.label}</span>
                <span className="block text-xs text-gray-500 mt-0.5">{option.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Account Security */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-primary-600" />
            Account Security
          </h3>
        </div>
        <div className="card-body space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label htmlFor="sessionTimeout" className="label">Session timeout (minutes)</label>
              <input
                type="number"
                id="sessionTimeout"
                value={settings.security?.sessionTimeoutMinutes ?? 480}
                onChange={(e) => handleNestedChange('security', 'sessionTimeoutMinutes', parseInt(e.target.value, 10) || 0)}
                className="input"
                min="15"
                max="1440"
              />
            </div>
            <div>
              <label htmlFor="maxLoginAttempts" className="label">Maximum login attempts</label>
              <input
                type="number"
                id="maxLoginAttempts"
                value={settings.security?.maxLoginAttempts ?? 5}
                onChange={(e) => handleNestedChange('security', 'maxLoginAttempts', parseInt(e.target.value, 10) || 1)}
                className="input"
                min="3"
                max="20"
              />
            </div>
          </div>
          <label className="flex items-center gap-3 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={!!settings.security?.requireStrongPassword}
              onChange={(e) => handleNestedChange('security', 'requireStrongPassword', e.target.checked)}
              className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
            />
            Require strong passwords (uppercase, lowercase, number, minimum 8 characters)
          </label>
        </div>
      </div>

      {/* Save Button */}
      <div className="flex justify-end">
        <button
          onClick={handleSave}
          className="btn-primary"
          disabled={saving}
        >
          {saving ? (
            <span className="flex items-center gap-2">
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Saving...
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <Save className="w-5 h-5" />
              Save Settings
            </span>
          )}
        </button>
      </div>
    </div>
  );
}