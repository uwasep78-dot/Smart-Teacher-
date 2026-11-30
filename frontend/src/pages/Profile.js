import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { teacherAPI } from '../services/api';
import { useNavigate } from 'react-router-dom';
import {
  User, Camera, Mail, Phone, BookOpen, MapPin, Lock, Eye, EyeOff,
  Save, AlertCircle, Shield, GraduationCap, Clock, ChevronRight,
} from 'lucide-react';

export default function Profile() {
  const { user, updateProfile, changePassword } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState({
    fullName: '', phone: '', subject: '', address: '',
    emergencyContact: { name: '', phone: '', relationship: '' },
    profilePicture: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('profile');
  const [message, setMessage] = useState({ type: '', text: '' });

  const [passwordData, setPasswordData] = useState({
    currentPassword: '', newPassword: '', confirmPassword: '',
  });
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);

  const fetchProfile = async () => {
    try {
      if (user?.role !== 'teacher') {
        setProfile(prev => ({ ...prev, fullName: user?.fullName || user?.email || '' }));
        return;
      }

      const response = await teacherAPI.getById(user.teacher._id);
      const teacher = response.data.data.teacher;
      setProfile({
        fullName: teacher.fullName,
        phone: teacher.phone || '',
        subject: teacher.subject || '',
        address: teacher.address || '',
        emergencyContact: teacher.emergencyContact || { name: '', phone: '', relationship: '' },
        profilePicture: teacher.profilePicture || '',
      });
    } catch (error) {
      console.error('Failed to fetch profile:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProfile(); }, [user]);

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    if (name.startsWith('emergencyContact.')) {
      const field = name.replace('emergencyContact.', '');
      setProfile(prev => ({
        ...prev,
        emergencyContact: { ...prev.emergencyContact, [field]: value },
      }));
    } else {
      setProfile(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage({ type: '', text: '' });

    const result = await updateProfile(profile);
    if (result.success) {
      setMessage({ type: 'success', text: 'Profile updated successfully!' });
    } else {
      setMessage({ type: 'error', text: result.message || 'Failed to update profile' });
    }
    setSaving(false);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setMessage({ type: 'error', text: 'New passwords do not match' });
      return;
    }

    if (passwordData.newPassword.length < 8) {
      setMessage({ type: 'error', text: 'New password must be at least 8 characters' });
      return;
    }

    setPasswordLoading(true);

    try {
      const result = await changePassword(passwordData.currentPassword, passwordData.newPassword);
      if (result.success) {
        setMessage({ type: 'success', text: 'Password changed successfully. Please log in again.' });
        setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
        setTimeout(() => navigate('/login'), 2000);
      } else {
        setMessage({ type: 'error', text: result.message });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to change password' });
    } finally {
      setPasswordLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="page-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">My Profile</h1>
          <p className="page-subtitle">Manage your personal information and account settings</p>
        </div>
      </div>

      {message.text && (
        <div className={`p-4 rounded-xl ${message.type === 'success' ? 'bg-secondary-50 text-secondary-700 border border-secondary-200' : 'bg-red-50 text-red-700 border border-red-200'}`} role="alert">
          <div className="flex items-center gap-3">
            {message.type === 'success' ? (
              <Shield className="w-5 h-5 text-secondary-600 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        </div>
      )}

      {/* Profile Card */}
      <div className="card overflow-hidden shadow-sm">
        <div className="card-body">
          {/* Tabs */}
          <div className="border-b border-gray-100 mb-6">
            <nav className="flex gap-8" role="tablist">
              <button
                role="tab"
                aria-selected={activeTab === 'profile'}
                onClick={() => setActiveTab('profile')}
                className={`flex items-center gap-2 py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === 'profile'
                    ? 'border-primary-600 text-primary-700'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <User className="w-4 h-4" />
                Profile Information
              </button>
              <button
                role="tab"
                aria-selected={activeTab === 'password'}
                onClick={() => setActiveTab('password')}
                className={`flex items-center gap-2 py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === 'password'
                    ? 'border-primary-600 text-primary-700'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <Lock className="w-4 h-4" />
                Change Password
              </button>
            </nav>
          </div>

          {/* Profile Tab */}
          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-8" noValidate>
              {/* Profile Picture */}
              <div className="flex items-center gap-6">
                <div className="relative">
                  <div className="w-24 h-24 rounded-2xl bg-primary-50 flex items-center justify-center overflow-hidden border border-primary-100">
                    {profile.profilePicture ? (
                      <img src={profile.profilePicture} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-12 h-12 text-primary-600" />
                    )}
                  </div>
                  <label className="absolute bottom-0 right-0 w-9 h-9 bg-primary-600 rounded-full flex items-center justify-center cursor-pointer hover:bg-primary-700 transition-colors shadow-lg">
                    <Camera className="w-4 h-4 text-white" />
                    <input type="file" accept="image/*" className="sr-only" />
                  </label>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Profile Picture</h3>
                  <p className="text-sm text-gray-500">Click the camera icon to upload a new photo</p>
                </div>
              </div>

              <div className="border-t border-gray-100 pt-6 space-y-8">
                {/* Personal Information */}
                <div>
                  <h4 className="text-sm font-semibold text-gray-900 uppercase tracking-wider text-gray-500 mb-4 flex items-center gap-2">
                    <User className="w-4 h-4" />
                    Personal Information
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="fullName" className="label">Full Name *</label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                        <input
                          type="text"
                          id="fullName"
                          name="fullName"
                          value={profile.fullName}
                          onChange={handleProfileChange}
                          className="input pl-10"
                          required
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="email" className="label">Email</label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                        <input
                          type="email"
                          id="email"
                          value={user?.email || ''}
                          className="input pl-10 bg-gray-50"
                          disabled
                        />
                      </div>
                      <p className="text-xs text-gray-500 mt-1">Email cannot be changed</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-0">
                    <div>
                      <label htmlFor="phone" className="label">Phone Number</label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                        <input
                          type="tel"
                          id="phone"
                          name="phone"
                          value={profile.phone}
                          onChange={handleProfileChange}
                          className="input pl-10"
                          placeholder="+1 (555) 123-4567"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="subject" className="label">Subject / Specialization</label>
                      <div className="relative">
                        <BookOpen className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                        <input
                          type="text"
                          id="subject"
                          name="subject"
                          value={profile.subject}
                          onChange={handleProfileChange}
                          className="input pl-10"
                          placeholder="e.g., Mathematics, Physics"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-0">
                    <label htmlFor="address" className="label">Address</label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
                      <textarea
                        id="address"
                        name="address"
                        value={profile.address}
                        onChange={handleProfileChange}
                        className="input pl-10 min-h-[96px] resize-y"
                        rows={2}
                        placeholder="Your residential address"
                      />
                    </div>
                  </div>
                </div>

                {/* Emergency Contact */}
                <div>
                  <h4 className="text-sm font-semibold text-gray-900 uppercase tracking-wider text-gray-500 mb-4 flex items-center gap-2">
                    <Shield className="w-4 h-4" />
                    Emergency Contact
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div>
                      <label htmlFor="emergencyName" className="label">Name</label>
                      <input
                        type="text"
                        id="emergencyName"
                        name="emergencyContact.name"
                        value={profile.emergencyContact?.name || ''}
                        onChange={handleProfileChange}
                        className="input"
                        placeholder="Contact person name"
                      />
                    </div>
                    <div>
                      <label htmlFor="emergencyPhone" className="label">Phone</label>
                      <input
                        type="tel"
                        id="emergencyPhone"
                        name="emergencyContact.phone"
                        value={profile.emergencyContact?.phone || ''}
                        onChange={handleProfileChange}
                        className="input"
                        placeholder="+1 (555) 123-4567"
                      />
                    </div>
                    <div>
                      <label htmlFor="emergencyRelationship" className="label">Relationship</label>
                      <input
                        type="text"
                        id="emergencyRelationship"
                        name="emergencyContact.relationship"
                        value={profile.emergencyContact?.relationship || ''}
                        onChange={handleProfileChange}
                        className="input"
                        placeholder="e.g., Spouse, Parent, Sibling"
                      />
                    </div>
                  </div>
                </div>

                {/* School Information (Read-only) */}
                <div className="bg-primary-50 rounded-2xl p-5 border border-primary-100">
                  <h4 className="text-sm font-semibold text-gray-900 uppercase tracking-wider text-gray-500 mb-3 flex items-center gap-2">
                    <GraduationCap className="w-4 h-4" />
                    School Information
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Teacher ID</p>
                      <p className="font-medium text-gray-900 font-mono">{user?.teacher?.teacherId || 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Department</p>
                      <p className="font-medium text-gray-900">{user?.teacher?.department?.name || 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Status</p>
                      <p className="font-medium text-gray-900 capitalize">{user?.teacher?.status?.toLowerCase().replace('_', ' ') || 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Hire Date</p>
                      <p className="font-medium text-gray-900">{user?.teacher?.hireDate ? new Date(user.teacher.hireDate).toLocaleDateString() : 'N/A'}</p>
                    </div>
                  </div>
                </div>

                {/* Save Button */}
                <div className="flex justify-end pt-4 border-t border-gray-100">
                  <button type="submit" className="btn-primary px-8 py-2.5 flex items-center gap-2" disabled={saving}>
                    {saving ? (
                      <span className="flex items-center gap-2">
                        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        Saving...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2"><Save className="w-4 h-4" /> Save Changes</span>
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Password Tab */}
          {activeTab === 'password' && (
            <form onSubmit={handleChangePassword} className="space-y-5 max-w-md" noValidate>
              <div>
                <label htmlFor="currentPassword" className="label">Current Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type={showCurrentPassword ? 'text' : 'password'}
                    id="currentPassword"
                    name="currentPassword"
                    value={passwordData.currentPassword}
                    onChange={(e) => setPasswordData(prev => ({ ...prev, currentPassword: e.target.value }))}
                    className="input pl-10"
                    required
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showCurrentPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="newPassword" className="label">New Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    id="newPassword"
                    name="newPassword"
                    value={passwordData.newPassword}
                    onChange={(e) => setPasswordData(prev => ({ ...prev, newPassword: e.target.value }))}
                    className="input pl-10"
                    required
                    minLength={8}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showNewPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-1">At least 8 characters with uppercase, lowercase, number & special character</p>
              </div>

              <div>
                <label htmlFor="confirmPassword" className="label">Confirm New Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    id="confirmPassword"
                    name="confirmPassword"
                    value={passwordData.confirmPassword}
                    onChange={(e) => setPasswordData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                    className="input pl-10"
                    required
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end pt-4 border-t border-gray-100">
                <button type="submit" className="btn-primary px-8 py-2.5 flex items-center gap-2" disabled={passwordLoading}>
                  {passwordLoading ? (
                    <span className="flex items-center gap-2">
                      <Clock className="w-4 h-4 animate-spin" />
                      Changing...
                    </span>
                  ) : (
                    <span className="flex items-center gap-2"><Lock className="w-4 h-4" /> Change Password</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
