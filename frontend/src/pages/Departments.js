import React, { useState, useEffect } from 'react';
import { departmentAPI, teacherAPI } from '../services/api';
import {
  Plus,
  Edit,
  Trash2,
  Search,
  Users,
  Building2,
  X,
} from 'lucide-react';

export default function Departments() {
  const [departments, setDepartments] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    description: '',
    headTeacher: '',
    isActive: true,
  });
  const [modalError, setModalError] = useState('');
  const [modalLoading, setModalLoading] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [deptsRes, teachersRes] = await Promise.all([
        departmentAPI.getAll({ page: pagination.page, limit: pagination.limit, search }),
        teacherAPI.getAll({ limit: 100, status: 'APPROVED' }),
      ]);
      
      setDepartments(deptsRes.data.data.departments);
      setPagination(prev => ({
        ...prev,
        total: deptsRes.data.data.pagination.totalItems,
        totalPages: deptsRes.data.data.pagination.totalPages,
      }));
      setTeachers(teachersRes.data.data.teachers);
    } catch (error) {
      console.error('Failed to fetch departments:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [pagination.page, search]);

  const handleSearchChange = (value) => {
    setSearch(value);
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handlePageChange = (page) => {
    setPagination(prev => ({ ...prev, page }));
  };

  const openCreateModal = () => {
    setEditingDept(null);
    setFormData({ name: '', code: '', description: '', headTeacher: '', isActive: true });
    setModalError('');
    setShowModal(true);
  };

  const openEditModal = (dept) => {
    setEditingDept(dept);
    setFormData({
      name: dept.name,
      code: dept.code,
      description: dept.description || '',
      headTeacher: dept.headTeacher?._id || '',
      isActive: dept.isActive,
    });
    setModalError('');
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingDept(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setModalLoading(true);

    try {
      const submitData = {
        ...formData,
        code: formData.code.toUpperCase(),
        headTeacher: formData.headTeacher || null,
      };

      if (editingDept) {
        await departmentAPI.update(editingDept._id, submitData);
      } else {
        await departmentAPI.create(submitData);
      }

      closeModal();
      fetchData();
    } catch (error) {
      setModalError(error.response?.data?.message || 'Failed to save department');
    } finally {
      setModalLoading(false);
    }
  };

  const handleDelete = async (deptId) => {
    if (!window.confirm('Are you sure you want to delete this department?')) return;

    try {
      await departmentAPI.delete(deptId);
      fetchData();
    } catch (error) {
      window.alert(error.response?.data?.message || 'Failed to delete department');
    }
  };

  if (loading && departments.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="page-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">Departments</h1>
          <p className="page-subtitle">Manage school departments and head teachers</p>
        </div>
        <button onClick={openCreateModal} className="btn-primary">
          <Plus className="w-5 h-5 mr-2" />
          Add Department
        </button>
      </div>

      {/* Search */}
      <div className="card">
        <div className="card-body">
          <div className="flex items-center gap-4 max-w-md">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search departments..."
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="input pl-10"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Departments Table */}
      <div className="card">
        <div className="card-body p-0">
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Code</th>
                  <th>Head Teacher</th>
                  <th>Teachers</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {departments.length > 0 ? (
                  departments.map((dept) => (
                    <tr key={dept._id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
                            <Building2 className="w-5 h-5 text-primary-600" />
                          </div>
                          <div>
                            <p className="font-medium">{dept.name}</p>
                            {dept.description && (
                              <p className="text-xs text-gray-500 truncate max-w-xs">{dept.description}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="font-mono text-sm font-medium">{dept.code}</td>
                      <td>
                        {dept.headTeacher ? (
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-secondary-100 flex items-center justify-center">
                              <Users className="w-4 h-4 text-secondary-600" />
                            </div>
                            <span>{dept.headTeacher.fullName}</span>
                          </div>
                        ) : (
                          <span className="text-gray-400">Not assigned</span>
                        )}
                      </td>
                      <td>{dept.teacherCount || 0}</td>
                      <td>
                        <span className={dept.isActive ? 'badge badge-approved' : 'badge badge-pending'}>
                          {dept.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="text-gray-500">{(dept.createdAt && new Date(dept.createdAt).toLocaleDateString()) || 'N/A'}</td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => openEditModal(dept)}
                            className="btn btn-sm border border-gray-300 text-gray-600 hover:bg-gray-50"
                            title="Edit"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(dept._id)}
                            className="btn btn-sm border border-red-500 text-red-600 hover:bg-red-50"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-gray-500">
                      No departments found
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
                {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} departments
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handlePageChange(pagination.page - 1)}
                  disabled={pagination.page === 1}
                  className="btn btn-sm border border-gray-300"
                >
                  Previous
                </button>
                <button
                  onClick={() => handlePageChange(pagination.page + 1)}
                  disabled={pagination.page === pagination.totalPages}
                  className="btn btn-sm border border-gray-300"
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
            <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md">
              <div className="flex items-center justify-between p-6 border-b border-gray-100">
                <h3 className="text-lg font-semibold text-gray-900">
                  {editingDept ? 'Edit Department' : 'Add Department'}
                </h3>
                <button onClick={closeModal} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-5" noValidate>
                {modalError && (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm" role="alert">
                    {modalError}
                  </div>
                )}

                <div>
                  <label htmlFor="name" className="label">Department Name *</label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    className="input"
                    required
                    maxLength={100}
                  />
                </div>

                <div>
                  <label htmlFor="code" className="label">Department Code *</label>
                  <input
                    type="text"
                    id="code"
                    name="code"
                    value={formData.code}
                    onChange={(e) => setFormData(prev => ({ ...prev, code: e.target.value.toUpperCase() }))}
                    className="input"
                    required
                    maxLength={10}
                    placeholder="e.g., CS, MATH, ENG"
                  />
                </div>

                <div>
                  <label htmlFor="description" className="label">Description</label>
                  <textarea
                    id="description"
                    name="description"
                    value={formData.description}
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    className="input min-h-[80px] resize-y"
                    maxLength={500}
                    rows={3}
                  />
                </div>

                <div>
                  <label htmlFor="headTeacher" className="label">Head Teacher</label>
                  <select
                    id="headTeacher"
                    name="headTeacher"
                    value={formData.headTeacher}
                    onChange={(e) => setFormData(prev => ({ ...prev, headTeacher: e.target.value }))}
                    className="input"
                  >
                    <option value="">None</option>
                    {teachers.map(teacher => (
                      <option key={teacher._id} value={teacher._id}>
                        {teacher.fullName} ({teacher.teacherId})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="isActive"
                    name="isActive"
                    checked={formData.isActive}
                    onChange={(e) => setFormData(prev => ({ ...prev, isActive: e.target.checked }))}
                    className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                  />
                  <label htmlFor="isActive" className="text-sm text-gray-700">Active</label>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                  <button type="button" onClick={closeModal} className="btn-secondary">
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary" disabled={modalLoading}>
                    {modalLoading ? 'Saving...' : (editingDept ? 'Update' : 'Create')}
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