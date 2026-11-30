import React, { useState, useEffect } from 'react';
import { teacherAPI, departmentAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  Search, Filter, Plus, Edit, Trash2, CheckCircle, XCircle,
  PauseCircle, UserPlus, KeyRound, X, User, Bell, Mail, Phone,
} from 'lucide-react';
import { format } from 'date-fns';

export default function Teachers() {
  const { user } = useAuth();
  const canManage = ['admin', 'head_teacher'].includes(user?.role);
  const [teachers, setTeachers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [filters, setFilters] = useState({ search: '', status: '', department: '' });
  const [showModal, setShowModal] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState(null);
  const [formData, setFormData] = useState({
    fullName: '', teacherId: '', email: '', phone: '', department: '',
    subject: '', password: '', confirmPassword: '',
  });
  const [modalError, setModalError] = useState('');
  const [modalLoading, setModalLoading] = useState(false);
  const [resetTarget, setResetTarget] = useState(null);
  const [resetForm, setResetForm] = useState({ password: '', confirmPassword: '' });
  const [resetError, setResetError] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [teachersRes, deptsRes] = await Promise.all([
        teacherAPI.getAll({ page: pagination.page, limit: pagination.limit, ...filters }),
        departmentAPI.getAll({ isActive: true, limit: 100 }),
      ]);
      setTeachers(teachersRes.data.data.teachers);
      setPagination(prev => ({
        ...prev,
        total: teachersRes.data.data.pagination.totalItems,
        totalPages: teachersRes.data.data.pagination.totalPages,
      }));
      setDepartments(deptsRes.data.data.departments);
    } catch (error) {
      console.error('Failed to fetch teachers:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [pagination.page, filters]);

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handlePageChange = (page) => {
    setPagination(prev => ({ ...prev, page }));
  };

  const openCreateModal = () => {
    setEditingTeacher(null);
    setFormData({ fullName: '', teacherId: '', email: '', phone: '', department: '', subject: '', password: '', confirmPassword: '' });
    setModalError('');
    setShowModal(true);
  };

  const openEditModal = (teacher) => {
    setEditingTeacher(teacher);
    setFormData({
      fullName: teacher.fullName, teacherId: teacher.teacherId,
      email: teacher.user?.email || '', phone: teacher.phone || '',
      department: teacher.department?._id || '', subject: teacher.subject || '',
      password: '', confirmPassword: '',
    });
    setModalError('');
    setShowModal(true);
  };

  const closeModal = () => { setShowModal(false); setEditingTeacher(null); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setModalLoading(true);
    try {
      if (!editingTeacher && formData.password !== formData.confirmPassword) {
        setModalError('Passwords do not match');
        setModalLoading(false);
        return;
      }
      const submitData = { ...formData };
      if (!editingTeacher) { delete submitData.confirmPassword; }
      else {
        if (!submitData.password) delete submitData.password;
        delete submitData.confirmPassword;
      }
      if (editingTeacher) {
        await teacherAPI.update(editingTeacher._id, submitData);
      } else {
        await teacherAPI.create(submitData);
      }
      closeModal();
      fetchData();
    } catch (error) {
      setModalError(error.response?.data?.message || 'Failed to save teacher');
    } finally { setModalLoading(false); }
  };

  const handleAction = async (teacherId, action) => {
    if (!window.confirm(`Are you sure you want to ${action} this teacher?`)) return;
    try {
      if (action === 'approve') await teacherAPI.approve(teacherId);
      else if (action === 'reject') {
        const reason = window.prompt('Please provide a reason for rejection:');
        if (reason) await teacherAPI.reject(teacherId, reason);
        else return;
      } else if (action === 'suspend') await teacherAPI.suspend(teacherId);
      else if (action === 'reactivate') await teacherAPI.reactivate(teacherId);
      else if (action === 'delete') await teacherAPI.delete(teacherId);
      fetchData();
    } catch (error) {
      window.alert(error.response?.data?.message || `Failed to ${action} teacher`);
    }
  };

  const openResetModal = (teacher) => {
    setResetTarget(teacher);
    setResetForm({ password: '', confirmPassword: '' });
    setResetError('');
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    if (resetForm.password !== resetForm.confirmPassword) {
      setResetError('Passwords do not match');
      return;
    }
    setResetLoading(true);
    setResetError('');
    try {
      await teacherAPI.resetPassword(resetTarget._id, resetForm.password);
      setResetTarget(null);
    } catch (error) {
      setResetError(error.response?.data?.message || 'Failed to reset password');
    } finally { setResetLoading(false); }
  };

  const getStatusBadge = (status) => {
    const config = {
      APPROVED: { label: 'Approved', badge: 'badge-approved', icon: CheckCircle, color: 'text-secondary-600 bg-secondary-100' },
      PENDING_APPROVAL: { label: 'Pending', badge: 'badge-pending', icon: Clock, color: 'text-amber-600 bg-amber-100' },
      REJECTED: { label: 'Rejected', badge: 'badge-rejected', icon: XCircle, color: 'text-red-600 bg-red-100' },
      SUSPENDED: { label: 'Suspended', badge: 'badge-absent', icon: PauseCircle, color: 'text-gray-600 bg-gray-100' },
    };
    const c = config[status] || { label: status, badge: 'badge-pending', icon: User, color: 'text-gray-600 bg-gray-100' };
    const Icon = c.icon;
    return (
      <span className={`badge ${c.badge} flex items-center gap-1.5`}>
        <Icon className="w-3 h-3" />
        {c.label}
      </span>
    );
  };

  const getActionButtons = (teacher) => {
    if (!canManage) return null;
    switch (teacher.status) {
      case 'PENDING_APPROVAL':
        return (
          <div className="flex items-center gap-2">
            <button onClick={() => handleAction(teacher._id, 'approve')} className="p-2 bg-secondary-50 text-secondary-600 rounded-lg hover:bg-secondary-100 transition-colors" title="Approve">
              <CheckCircle className="w-4 h-4" />
            </button>
            <button onClick={() => handleAction(teacher._id, 'reject')} className="p-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors" title="Reject">
              <XCircle className="w-4 h-4" />
            </button>
          </div>
        );
      case 'APPROVED':
        return (
          <div className="flex items-center gap-2">
            <button onClick={() => handleAction(teacher._id, 'suspend')} className="p-2 bg-amber-50 text-amber-600 rounded-lg hover:bg-amber-100 transition-colors" title="Suspend">
              <PauseCircle className="w-4 h-4" />
            </button>
            <button onClick={() => openEditModal(teacher)} className="p-2 bg-primary-50 text-primary-600 rounded-lg hover:bg-primary-100 transition-colors" title="Edit">
              <Edit className="w-4 h-4" />
            </button>
          </div>
        );
      case 'SUSPENDED':
        return (
          <div className="flex items-center gap-2">
            <button onClick={() => handleAction(teacher._id, 'reactivate')} className="p-2 bg-secondary-50 text-secondary-600 rounded-lg hover:bg-secondary-100 transition-colors" title="Reactivate">
              <CheckCircle className="w-4 h-4" />
            </button>
            <button onClick={() => openEditModal(teacher)} className="p-2 bg-primary-50 text-primary-600 rounded-lg hover:bg-primary-100 transition-colors" title="Edit">
              <Edit className="w-4 h-4" />
            </button>
          </div>
        );
      case 'REJECTED':
        return (
          <button onClick={() => openEditModal(teacher)} className="p-2 bg-primary-50 text-primary-600 rounded-lg hover:bg-primary-100 transition-colors" title="Edit">
            <Edit className="w-4 h-4" />
          </button>
        );
      default: return null;
    }
  };

  if (loading && teachers.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="page-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">Manage Teachers</h1>
          <p className="page-subtitle">Create, edit, and manage teacher accounts</p>
        </div>
        {canManage && (
          <button onClick={openCreateModal} className="btn-primary px-6 py-2.5">
            <Plus className="w-5 h-5 mr-2" />
            Add Teacher
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card overflow-hidden">
        <div className="card-body p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search by name or ID..."
                value={filters.search}
                onChange={(e) => handleFilterChange('search', e.target.value)}
                className="input pl-10"
              />
            </div>
            <select
              value={filters.status}
              onChange={(e) => handleFilterChange('status', e.target.value)}
              className="input"
            >
              <option value="">All Status</option>
              <option value="APPROVED">Approved</option>
              <option value="PENDING_APPROVAL">Pending</option>
              <option value="REJECTED">Rejected</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
            <select
              value={filters.department}
              onChange={(e) => handleFilterChange('department', e.target.value)}
              className="input"
            >
              <option value="">All Departments</option>
              {departments.map(dept => (
                <option key={dept._id} value={dept._id}>{dept.name}</option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setFilters({ search: '', status: '', department: '' })}
                className="btn-secondary flex-1"
              >
                <Filter className="w-4 h-4 mr-2" />
                Clear
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Teachers Table */}
      <div className="card overflow-hidden">
        <div className="card-body p-0">
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th className="w-12">Photo</th>
                  <th>Teacher</th>
                  <th className="font-mono text-sm">Teacher ID</th>
                  <th>Email</th>
                  <th>Department</th>
                  <th>Subject</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {teachers.length > 0 ? (
                  teachers.map((teacher) => (
                    <tr key={teacher._id} className="group">
                      <td>
                        <div className="w-10 h-10 rounded-full bg-primary-50 flex items-center justify-center overflow-hidden flex-shrink-0">
                          {teacher.profilePicture ? (
                            <img src={teacher.profilePicture} alt="Teacher" className="w-full h-full object-cover" />
                          ) : (
                            <UserPlus className="w-5 h-5 text-primary-500" />
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="flex items-center gap-3">
                          <div>
                            <p className="font-medium text-gray-900">{teacher.fullName}</p>
                            <p className="text-xs text-gray-500">{teacher.user?.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="font-mono text-sm text-gray-700">{teacher.teacherId}</td>
                      <td>{teacher.user?.email}</td>
                      <td>{teacher.department?.name || 'N/A'}</td>
                      <td>{teacher.subject || '-'}</td>
                      <td>{getStatusBadge(teacher.status)}</td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {getActionButtons(teacher)}
                          {canManage && teacher.status !== 'PENDING_APPROVAL' && (
                            <button
                              onClick={() => openResetModal(teacher)}
                              className="p-2 bg-gray-50 text-gray-600 rounded-lg hover:bg-gray-100 transition-colors" title="Reset password"
                            >
                              <KeyRound className="w-4 h-4" />
                            </button>
                          )}
                          {canManage && teacher.status !== 'PENDING_APPROVAL' && (
                            <button
                              onClick={() => handleAction(teacher._id, 'delete')}
                              className="p-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors" title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="text-center py-12">
                      <div className="flex flex-col items-center gap-3">
                        <User className="w-12 h-12 text-gray-300" />
                        <p className="text-sm text-gray-500">No teachers found</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between">
              <p className="text-sm text-gray-500">
                Showing {((pagination.page - 1) * pagination.limit) + 1} to{' '}
                {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} teachers
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handlePageChange(pagination.page - 1)}
                  disabled={pagination.page === 1}
                  className="btn btn-sm border border-gray-300 px-3 py-2"
                >
                  Previous
                </button>
                <button
                  onClick={() => handlePageChange(pagination.page + 1)}
                  disabled={pagination.page >= pagination.totalPages}
                  className="btn btn-sm border border-gray-300 px-3 py-2"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/50" onClick={closeModal} />
            <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between p-6 border-b border-gray-100 sticky top-0 bg-white z-10">
                <h3 className="text-lg font-semibold text-gray-900">
                  {editingTeacher ? 'Edit Teacher' : 'Add New Teacher'}
                </h3>
                <button onClick={closeModal} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-5" noValidate>
                {modalError && (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700" role="alert">
                    {modalError}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="fullName" className="label">Full Name *</label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        type="text"
                        id="fullName"
                        name="fullName"
                        value={formData.fullName}
                        onChange={(e) => setFormData(prev => ({ ...prev, fullName: e.target.value }))}
                        className="input pl-10"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="teacherId" className="label">Teacher ID {editingTeacher ? '' : '(optional)'}</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        type="text"
                        id="teacherId"
                        name="teacherId"
                        value={formData.teacherId}
                        onChange={(e) => setFormData(prev => ({ ...prev, teacherId: e.target.value.toUpperCase() }))}
                        className="input pl-10"
                        placeholder={editingTeacher ? '' : 'Auto-generated if left blank'}
                        disabled={editingTeacher}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="email" className="label">Email *</label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        type="email"
                        id="email"
                        name="email"
                        value={formData.email}
                        onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                        className="input pl-10"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="phone" className="label">Phone</label>
                    <input
                      type="tel"
                      id="phone"
                      name="phone"
                      value={formData.phone}
                      onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                      className="input"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="department" className="label">Department *</label>
                    <div className="relative">
                      <Bell className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <select
                        id="department"
                        name="department"
                        value={formData.department}
                        onChange={(e) => setFormData(prev => ({ ...prev, department: e.target.value }))}
                        className="input pl-10"
                        required
                      >
                        <option value="">Select Department</option>
                        {departments.map(dept => (
                          <option key={dept._id} value={dept._id}>{dept.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="subject" className="label">Subject</label>
                    <input
                      type="text"
                      id="subject"
                      name="subject"
                      value={formData.subject}
                      onChange={(e) => setFormData(prev => ({ ...prev, subject: e.target.value }))}
                      className="input"
                    />
                  </div>
                </div>

                {!editingTeacher && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="password" className="label">Password *</label>
                      <input
                        type="password"
                        id="password"
                        name="password"
                        value={formData.password}
                        onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                        className="input"
                        required
                        minLength={8}
                      />
                    </div>
                    <div>
                      <label htmlFor="confirmPassword" className="label">Confirm Password *</label>
                      <input
                        type="password"
                        id="confirmPassword"
                        name="confirmPassword"
                        value={formData.confirmPassword}
                        onChange={(e) => setFormData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                        className="input"
                        required
                      />
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                  <button type="button" onClick={closeModal} className="btn-secondary px-6 py-2.5">
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary px-6 py-2.5" disabled={modalLoading}>
                    {modalLoading ? 'Saving...' : (editingTeacher ? 'Update' : 'Create')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
      {resetTarget && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/50" onClick={() => setResetTarget(null)} />
            <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Reset Password</h3>
                  <p className="text-sm text-gray-500 mt-1">
                    {resetTarget.fullName} • {resetTarget.teacherId}
                  </p>
                </div>
                <button onClick={() => setResetTarget(null)} className="p-1 text-gray-400 hover:text-gray-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleResetSubmit} className="mt-5 space-y-4" noValidate>
                {resetError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">{resetError}</div>
                )}
                <div>
                  <label htmlFor="resetPassword" className="label">New password</label>
                  <input
                    type="password"
                    id="resetPassword"
                    value={resetForm.password}
                    onChange={(e) => setResetForm(prev => ({ ...prev, password: e.target.value }))}
                    className="input"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="resetConfirm" className="label">Confirm new password</label>
                  <input
                    type="password"
                    id="resetConfirm"
                    value={resetForm.confirmPassword}
                    onChange={(e) => setResetForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                    className="input"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </div>
                <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
                  <button type="button" onClick={() => setResetTarget(null)} className="btn-secondary px-6 py-2.5">
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary px-6 py-2.5" disabled={resetLoading}>
                    {resetLoading ? 'Updating...' : 'Reset password'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
