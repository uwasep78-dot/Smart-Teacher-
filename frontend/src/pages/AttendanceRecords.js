import React, { useState, useEffect, useCallback } from 'react';
import { attendanceAPI, departmentAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  Search, Filter, Download, ChevronLeft, ChevronRight, Eye, X,
  Users, Clock, Calendar, FileSpreadsheet,
} from 'lucide-react';
import { format } from 'date-fns';

const EMPTY_FILTERS = {
  search: '',
  status: '',
  department: '',
  date: '',
  sessionType: '',
};

const STATUS_CONFIG = {
  PRESENT: { label: 'Present', bg: 'bg-secondary-100', text: 'text-secondary-700', dot: 'bg-secondary-500', icon: 'check' },
  LATE: { label: 'Late', bg: 'bg-amber-100', text: 'text-amber-700', dot: 'bg-amber-500', icon: 'clock' },
  ABSENT: { label: 'Absent', bg: 'bg-red-100', text: 'text-red-700', dot: 'bg-red-500', icon: 'x' },
  ON_LEAVE: { label: 'On Leave', bg: 'bg-blue-100', text: 'text-blue-700', dot: 'bg-blue-500', icon: 'calendar' },
  PENDING_REVIEW: { label: 'Review', bg: 'bg-gray-100', text: 'text-gray-700', dot: 'bg-gray-500', icon: 'alert' },
};

export default function AttendanceRecords() {
  const { user } = useAuth();
  const isTeacher = user?.role === 'teacher';
  const [records, setRecords] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 0, totalItems: 0, itemsPerPage: 20 });
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [query, setQuery] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [selected, setSelected] = useState(null);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      Object.entries(query).forEach(([key, value]) => {
        if (value) params[key] = value;
      });
      const response = await attendanceAPI.getAll(params);
      const data = response.data.data || {};
      setRecords(data.records || []);
      setPagination(data.pagination || {
        currentPage: page,
        totalPages: data.total ? Math.ceil(data.total / 20) : 0,
        totalItems: data.total || 0,
        itemsPerPage: 20,
      });
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch attendance records');
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [page, query]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  useEffect(() => {
    if (isTeacher) return;
    departmentAPI.getAll({ isActive: true, limit: 100 })
      .then((response) => setDepartments(response.data.data.departments || []))
      .catch(() => { /* department filter is optional */ });
  }, [isTeacher]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(filters);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [filters]);

  const handlePageChange = (nextPage) => {
    if (nextPage < 1 || (pagination.totalPages && nextPage > pagination.totalPages)) return;
    setPage(nextPage);
  };

  const handleExport = async () => {
    setExportLoading(true);
    try {
      const params = { limit: 500 };
      Object.entries(query).forEach(([key, value]) => {
        if (value) params[key] = value;
      });
      const response = await attendanceAPI.getAll(params);
      const rows = (response.data.data?.records || []).map((r) => [
        r.teacher?.teacherId || '',
        r.teacher?.fullName || '',
        r.teacher?.department?.name || '',
        r.date ? format(new Date(r.date), 'yyyy-MM-dd') : '',
        r.sessionType,
        r.checkIn || '',
        r.checkOut || '',
        r.status,
        r.source || '',
        r.workingDuration || '',
      ]);
      const csv = [
        ['Teacher ID', 'Name', 'Department', 'Date', 'Session', 'Check-in', 'Check-out', 'Status', 'Source', 'Duration'],
        ...rows,
      ].map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\n');

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `attendance-records-${format(new Date(), 'yyyy-MM-dd')}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.response?.data?.message || 'Export failed');
    } finally {
      setExportLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    const config = STATUS_CONFIG[status] || STATUS_CONFIG.PRESENT;
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold ${config.bg} ${config.text}`}>
        <span className="w-2 h-2 rounded-full ${config.dot}" />
        {config.label}
      </span>
    );
  };

  const clearFilters = () => {
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  const rangeStart = pagination.totalItems === 0 ? 0 : (pagination.currentPage - 1) * pagination.itemsPerPage + 1;
  const rangeEnd = Math.min(pagination.currentPage * pagination.itemsPerPage, pagination.totalItems);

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
          <h1 className="page-title">{isTeacher ? 'My Attendance' : 'Attendance Records'}</h1>
          <p className="page-subtitle">
            {isTeacher
              ? 'Your complete attendance history.'
              : 'Server-side filtered attendance history from the school database.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={handleExport} disabled={exportLoading || records.length === 0} className="btn-secondary flex items-center gap-2 px-5 py-2.5 text-sm font-medium">
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>
      )}

      {/* Filters */}
      <div className="card overflow-hidden">
        <div className="card-body p-5">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-medium text-gray-900 flex items-center gap-2">
              <Filter className="w-4 h-4" />
              Filters
            </h3>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="btn btn-sm border border-gray-300 flex items-center gap-2"
            >
              {showFilters ? 'Hide' : 'Show'} Filters
            </button>
          </div>

          <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 ${!showFilters ? 'hidden' : ''}`}>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search by name or ID..."
                value={filters.search}
                onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                className="input pl-10"
              />
            </div>
            <select
              value={filters.status}
              onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}
              className="input"
            >
              <option value="">All Status</option>
              <option value="PRESENT">Present</option>
              <option value="LATE">Late</option>
              <option value="ABSENT">Absent</option>
              <option value="ON_LEAVE">On Leave</option>
              <option value="PENDING_REVIEW">Pending Review</option>
            </select>
            {!isTeacher && (
              <select
                value={filters.department}
                onChange={(e) => setFilters((prev) => ({ ...prev, department: e.target.value }))}
                className="input"
              >
                <option value="">All Departments</option>
                {departments.map((dept) => (
                  <option key={dept._id} value={dept._id}>{dept.name}</option>
                ))}
              </select>
            )}
            <div>
              <input
                type="date"
                value={filters.date}
                onChange={(e) => setFilters((prev) => ({ ...prev, date: e.target.value }))}
                className="input"
                aria-label="Filter by date"
              />
            </div>
            <select
              value={filters.sessionType}
              onChange={(e) => setFilters((prev) => ({ ...prev, sessionType: e.target.value }))}
              className="input"
            >
              <option value="">All Sessions</option>
              <option value="MORNING">Morning</option>
              <option value="AFTERNOON">Afternoon</option>
            </select>
          </div>

          {Object.values(filters).some((value) => value) && (
            <button onClick={clearFilters} className="mt-4 btn btn-sm border border-gray-300">
              Clear All Filters
            </button>
          )}
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div className="card p-5 border-l-4 border-l-primary-500">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Total Records</p>
          <p className="text-2xl font-bold text-gray-900">{records.length}</p>
        </div>
        <div className="card p-5 border-l-4 border-l-secondary-500">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Present</p>
          <p className="text-2xl font-bold text-gray-900">{records.filter(r => r.status === 'PRESENT').length}</p>
        </div>
        <div className="card p-5 border-l-4 border-l-amber-500">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Late</p>
          <p className="text-2xl font-bold text-gray-900">{records.filter(r => r.status === 'LATE').length}</p>
        </div>
        <div className="card p-5 border-l-4 border-l-red-500">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Absent</p>
          <p className="text-2xl font-bold text-gray-900">{records.filter(r => r.status === 'ABSENT').length}</p>
        </div>
      </div>

      {/* Records Table */}
      <div className="card overflow-hidden">
        <div className="card-body p-0">
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  {!isTeacher && <th className="w-20">Teacher</th>}
                  {!isTeacher && <th className="font-mono text-sm w-16">Teacher ID</th>}
                  {!isTeacher && <th className="w-24">Department</th>}
                  <th>Date</th>
                  <th className="text-center">Session</th>
                  <th className="text-center">Check-in</th>
                  <th className="text-center">Check-out</th>
                  <th className="text-center">Status</th>
                  <th className="text-center">Duration</th>
                  <th className="text-right w-16">Details</th>
                </tr>
              </thead>
              <tbody>
                {records.length > 0 ? (
                  records.map((record) => (
                    <tr key={record._id} className="group hover:bg-gray-50 transition-colors">
                      {!isTeacher && (
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-primary-50 flex items-center justify-center flex-shrink-0">
                              <Users className="w-4 h-4 text-primary-500" />
                            </div>
                            <div>
                              <p className="font-medium text-gray-900 text-sm">{record.teacher?.fullName || 'Unknown'}</p>
                              <p className="text-xs text-gray-500">{record.teacher?.teacherId || '—'}</p>
                            </div>
                          </div>
                        </td>
                      )}
                      {!isTeacher && <td className="px-4 py-3 font-mono text-sm text-gray-700">{record.teacher?.teacherId || '—'}</td>}
                      {!isTeacher && <td className="px-4 py-3 text-gray-700">{record.teacher?.department?.name || 'N/A'}</td>}
                      <td className="px-4 py-3 font-medium text-gray-900">{format(new Date(record.date), 'MMM d, yyyy')}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold ${
                          record.sessionType === 'MORNING' ? 'bg-primary-100 text-primary-700 border border-primary-200' : 'bg-accent-100 text-accent-700 border border-accent-200'
                        }`}>
                          {record.sessionType.charAt(0) + record.sessionType.slice(1).toLowerCase()}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center text-gray-700">
                        {record.checkIn || <span className="text-gray-400">—</span>}
                      </td>
                      <td className="px-4 py-3 text-center text-gray-700">
                        {record.checkOut || <span className="text-gray-400">—</span>}
                      </td>
                      <td className="px-4 py-3 text-center">{getStatusBadge(record.status)}</td>
                      <td className="px-4 py-3 text-center text-gray-600 font-mono text-xs">{record.workingDuration || '0h 0m'}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setSelected(record)}
                          className="p-2 bg-gray-50 text-gray-600 rounded-lg hover:bg-gray-100 hover:text-gray-900 transition-colors" title="View details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={isTeacher ? 7 : 10} className="px-6 py-16 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <Clock className="w-12 h-12 text-gray-300 mx-auto" />
                        <p className="text-sm text-gray-500">No attendance records found</p>
                        <p className="text-xs text-gray-400">Try adjusting your filters</p>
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
                Showing {rangeStart} to {rangeEnd} of {pagination.totalItems} records
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handlePageChange(pagination.currentPage - 1)}
                  disabled={pagination.currentPage <= 1}
                  className="btn btn-sm border border-gray-300 px-3 py-2 flex items-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm text-gray-600 font-medium">
                  {pagination.currentPage} / {pagination.totalPages}
                </span>
                <button
                  onClick={() => handlePageChange(pagination.currentPage + 1)}
                  disabled={pagination.currentPage >= pagination.totalPages}
                  className="btn btn-sm border border-gray-300 px-3 py-2 flex items-center gap-1"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/50" onClick={() => setSelected(null)} />
            <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-lg p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Attendance Details</h3>
                  <p className="text-sm text-gray-500">
                    {selected.teacher?.fullName || 'Teacher'} • {format(new Date(selected.date), 'MMMM d, yyyy')}
                  </p>
                </div>
                <button onClick={() => setSelected(null)} className="p-1 text-gray-400 hover:text-gray-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-gray-500">Status</dt>
                  <dd className="mt-1">{getStatusBadge(selected.status)}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Session</dt>
                  <dd className="mt-1 font-medium text-gray-900">{selected.sessionType}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Check-in</dt>
                  <dd className="mt-1 font-medium text-gray-900">{selected.checkIn || '—'}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Check-out</dt>
                  <dd className="mt-1 font-medium text-gray-900">{selected.checkOut || '—'}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Working Duration</dt>
                  <dd className="mt-1 font-medium text-gray-900">{selected.workingDuration || '0h 0m'}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Source</dt>
                  <dd className="mt-1 font-medium text-gray-900">{selected.source || 'QR'}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Verification</dt>
                  <dd className="mt-1 font-medium text-gray-900">
                    {selected.verification?.method || 'QR'}
                    {selected.verification?.verified ? ' • verified' : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-gray-500">Distance from School</dt>
                  <dd className="mt-1 font-medium text-gray-900">
                    {typeof selected.verification?.distanceMeters === 'number'
                      ? `${selected.verification.distanceMeters} m`
                      : 'Not recorded'}
                  </dd>
                </div>
              </dl>

              {selected.pendingReview && (
                <div className="mt-5 p-4 rounded-xl bg-amber-50 border border-amber-200">
                  <p className="text-sm text-amber-800">
                    This record is awaiting headteacher review and is not counted as Present.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
