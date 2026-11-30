import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { teacherAPI, departmentAPI, attendanceAPI, leaveAPI, performanceAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  Edit, CheckCircle, XCircle, PauseCircle, Trash2, ArrowLeft, Mail, Phone,
  Building2, BookOpen, Clock, User, Award, AlertCircle, ChevronRight,
  Shield, GraduationCap, Activity, Sparkles, Calendar,
} from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';

const STATUS_COLORS = {
  APPROVED: { bg: 'bg-secondary-50', border: 'border-secondary-100', text: 'text-secondary-700', icon: 'text-secondary-600', dot: 'bg-secondary-500', label: 'Active' },
  PENDING_APPROVAL: { bg: 'bg-amber-50', border: 'border-amber-100', text: 'text-amber-700', icon: 'text-amber-600', dot: 'bg-amber-500', label: 'Pending Approval' },
  REJECTED: { bg: 'bg-red-50', border: 'border-red-100', text: 'text-red-700', icon: 'text-red-600', dot: 'bg-red-500', label: 'Rejected' },
  SUSPENDED: { bg: 'bg-gray-50', border: 'border-gray-100', text: 'text-gray-700', icon: 'text-gray-600', dot: 'bg-gray-500', label: 'Suspended' },
};

const LEAVE_TYPE_COLORS = {
  SICK: { label: 'Sick Leave', bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-100' },
  PERSONAL: { label: 'Personal Leave', bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-100' },
  VACATION: { label: 'Vacation', bg: 'bg-secondary-50', text: 'text-secondary-700', border: 'border-secondary-100' },
  MATERNITY: { label: 'Maternity Leave', bg: 'bg-pink-50', text: 'text-pink-700', border: 'border-pink-100' },
  PATERNITY: { label: 'Paternity Leave', bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-100' },
  BEREAVEMENT: { label: 'Bereavement', bg: 'bg-gray-50', text: 'text-gray-700', border: 'border-gray-100' },
  OTHER: { label: 'Other', bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-100' },
};

export default function TeacherDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [teacher, setTeacher] = useState(null);
  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState([]);
  const [attendanceStats, setAttendanceStats] = useState({ present: 0, late: 0, absent: 0, leave: 0, rate: 0 });
  const [recentAttendance, setRecentAttendance] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [showEditModal, setShowEditModal] = useState(false);
  const [activeTab, setActiveTab] = useState('profile');
  const [formData, setFormData] = useState({});
  const [modalError, setModalError] = useState('');
  const [modalLoading, setModalLoading] = useState(false);

  const fetchTeacher = async () => {
    try {
      const [teacherRes, deptsRes, recordsRes, leaveRes, performanceRes] = await Promise.allSettled([
        teacherAPI.getById(id),
        departmentAPI.getAll({ isActive: true, limit: 100 }),
        attendanceAPI.getAll({ teacherId: id, limit: 200 }),
        leaveAPI.getAll({ limit: 100 }),
        performanceAPI.get({}),
      ]);

      if (teacherRes.status !== 'fulfilled') {
        throw teacherRes.reason;
      }

      const teacherData = teacherRes.value.data.data.teacher;
      setTeacher(teacherData);
      setDepartments(deptsRes.status === 'fulfilled' ? (deptsRes.value.data.data.departments || []) : []);

      setFormData({
        fullName: teacherData.fullName,
        teacherId: teacherData.teacherId,
        email: teacherData.user?.email || '',
        phone: teacherData.phone || '',
        department: teacherData.department?._id || '',
        subject: teacherData.subject || '',
        address: teacherData.address || '',
        emergencyContact: teacherData.emergencyContact || { name: '', phone: '', relationship: '' },
      });

      const records = recordsRes.status === 'fulfilled' ? (recordsRes.value.data.data.records || []) : [];
      const now = new Date();
      const monthRecords = records.filter((record) => {
        const date = new Date(record.date);
        return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
      });

      const performanceRows = performanceRes.status === 'fulfilled'
        ? (performanceRes.value.data.data.teachers || [])
        : [];
      const performanceRow = performanceRows
        .find((row) => String(row.teacher?._id) === String(id));

      setAttendanceStats({
        present: monthRecords.filter((r) => r.status === 'PRESENT').length,
        late: monthRecords.filter((r) => r.status === 'LATE').length,
        absent: monthRecords.filter((r) => r.status === 'ABSENT').length,
        leave: monthRecords.filter((r) => r.status === 'ON_LEAVE').length,
        rate: performanceRow?.attendanceRate
          ?? (monthRecords.length
            ? Math.round((monthRecords.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length / monthRecords.length) * 100)
            : 0),
      });

      setRecentAttendance(records.slice(0, 10).map((record) => ({
        date: record.date,
        checkIn: record.checkIn || '-',
        checkOut: record.checkOut || '-',
        status: record.status,
        duration: record.workingDuration || '0h 0m',
      })));

      setLeaveRequests(leaveRes.status === 'fulfilled'
        ? (leaveRes.value.data.data.requests || []).filter((request) => String(request.teacher?._id) === String(id))
        : []);
    } catch (error) {
      console.error('Failed to fetch teacher:', error);
      navigate('/teachers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchTeacher(); }, [id, navigate]);

  const handleAction = async (action) => {
    if (!window.confirm(`Are you sure you want to ${action.toLowerCase()} this teacher?`)) return;
    try {
      if (action === 'approve') await teacherAPI.approve(id);
      else if (action === 'reject') {
        const reason = window.prompt('Please provide a reason for rejection:');
        if (reason) await teacherAPI.reject(id, reason);
        else return;
      } else if (action === 'suspend') await teacherAPI.suspend(id);
      else if (action === 'reactivate') await teacherAPI.reactivate(id);
      else if (action === 'delete') await teacherAPI.delete(id);
      fetchTeacher();
    } catch (error) {
      window.alert(error.response?.data?.message || `Failed to ${action} teacher`);
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setModalLoading(true);
    try {
      const submitData = { ...formData };
      delete submitData.email;
      delete submitData.teacherId;
      await teacherAPI.update(id, submitData);
      setShowEditModal(false);
      fetchTeacher();
    } catch (error) {
      setModalError(error.response?.data?.message || 'Failed to update teacher');
    } finally { setModalLoading(false); }
  };

  const getStatusConfig = (status) => STATUS_COLORS[status] || STATUS_COLORS.APPROVED;
  const statusCfg = teacher ? getStatusConfig(teacher.status) : null;

  const getLeaveTypeInfo = (type) => LEAVE_TYPE_COLORS[type] || { label: type, bg: 'bg-gray-50', text: 'text-gray-700', border: 'border-gray-100' };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent" />
      </div>
    );
  }

  if (!teacher) {
    return (
      <div className="text-center py-16">
        <AlertCircle className="w-16 h-16 text-gray-300 mx-auto mb-6" />
        <h3 className="text-lg font-medium text-gray-900 mb-1">Teacher not found</h3>
        <button onClick={() => navigate('/teachers')} className="btn-primary mt-6">Back to Teachers</button>
      </div>
    );
  }

  const canEdit = ['admin', 'head_teacher'].includes(user.role);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();

  return (
    <div className="space-y-8">
      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary-900 to-primary-800 shadow-xl border border-primary-700/50">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-[-10%] right-[-10%] w-64 h-64 rounded-full bg-secondary-500/20 blur-[100px]" />
          <div className="absolute bottom-[-10%] left-[-10%] w-64 h-64 rounded-full bg-accent-500/10 blur-[100px]" />
        </div>
        <div className="relative p-8 sm:p-12">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-6">
            <div className="flex items-center gap-4">
              <button onClick={() => navigate('/teachers')} className="p-3 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors">
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="relative">
                <div className="w-20 h-20 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center overflow-hidden relative flex-shrink-0">
                  {teacher.profilePicture ? (
                    <img src={teacher.profilePicture} alt="Teacher" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <User className="w-10 h-10 text-white/90" />
                    </div>
                  )}
                  <span className="absolute -right-2 -bottom-2 w-8 h-8 rounded-full flex items-center justify-center ${statusCfg.bg} border border-white shadow-sm">
                    <span className="w-2.5 h-2.5 rounded-full ${statusCfg.dot}" />
                  </span>
                </div>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">{teacher.fullName}</h1>
                <p className="text-primary-100 text-sm font-medium mt-0.5">{teacher.teacherId}</p>
                <p className="text-primary-200/90 text-xs mt-1">{teacher.department?.name || 'No Department'} • {teacher.subject || 'No Subject'}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {canEdit && teacher.status === 'PENDING_APPROVAL' && (
                <>
                  <button onClick={() => handleAction('approve')} className="px-5 py-2.5 rounded-xl bg-secondary-600 hover:bg-secondary-700 text-white text-sm font-medium shadow-lg shadow-secondary-600/25 transition-colors flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    Approve
                  </button>
                  <button onClick={() => handleAction('reject')} className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-medium shadow-lg shadow-red-600/25 transition-colors flex items-center gap-2">
                    <XCircle className="w-4 h-4" />
                    Reject
                  </button>
                </>
              )}
              {canEdit && teacher.status === 'APPROVED' && (
                <button onClick={() => handleAction('suspend')} className="px-5 py-2.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 text-sm font-medium transition-colors flex items-center gap-2">
                  <PauseCircle className="w-4 h-4" />
                  Suspend
                </button>
              )}
              {canEdit && teacher.status === 'SUSPENDED' && (
                <button onClick={() => handleAction('reactivate')} className="px-5 py-2.5 rounded-xl bg-secondary-600 hover:bg-secondary-700 text-white text-sm font-medium transition-colors flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Reactivate
                </button>
              )}
              {canEdit && (
                <button onClick={() => setShowEditModal(true)} className="px-5 py-2.5 rounded-xl bg-white/10 border border-white/20 hover:bg-white/20 text-white text-sm font-medium transition-colors flex items-center gap-2">
                  <Edit className="w-4 h-4" />
                  Edit
                </button>
              )}
            </div>
          </div>

          {/* Status Pill */}
          <div className="flex items-center gap-3 px-6 py-3 bg-white/5 backdrop-blur-md rounded-xl border border-white/10">
            <div className={`w-3 h-3 rounded-full ${statusCfg.dot}`} />
            <span className={`font-semibold text-sm ${statusCfg.text}`}>{statusCfg.label}</span>
            {teacher.approvedAt && (
              <span className="text-xs text-primary-300/80">• Approved {formatDistanceToNow(new Date(teacher.approvedAt), { addSuffix: true })}</span>
            )}
          </div>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="card p-5 border-l-4 border-l-primary-500">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Attendance Rate</p>
          <p className="text-3xl font-bold text-gray-900">{attendanceStats.rate}%</p>
          <p className="text-xs text-gray-500 mt-1">of scheduled days this month</p>
        </div>
        <div className="card p-5 border-l-4 border-l-secondary-500">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Present This Month</p>
          <p className="text-3xl font-bold text-gray-900">{attendanceStats.present}</p>
          <p className="text-xs text-gray-500 mt-1">out of {daysInMonth} days</p>
        </div>
        <div className="card p-5 border-l-4 border-l-amber-500">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Late Arrivals</p>
          <p className="text-3xl font-bold text-gray-900">{attendanceStats.late}</p>
          <p className="text-xs text-gray-500 mt-1">after grace period</p>
        </div>
        <div className="card p-5 border-l-4 border-l-red-500">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Absent</p>
          <p className="text-3xl font-bold text-gray-900">{attendanceStats.absent}</p>
          <p className="text-xs text-gray-500 mt-1">no check-in recorded</p>
        </div>
        <div className="card p-5 border-l-4 border-l-blue-500">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">On Leave</p>
          <p className="text-3xl font-bold text-gray-900">{attendanceStats.leave}</p>
          <p className="text-xs text-gray-500 mt-1">approved leave days</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="card overflow-hidden">
        <div className="card-body p-0">
          <div className="border-b border-gray-100">
            <nav className="flex -mb-px" role="tablist">
              {[
                { id: 'profile', label: 'Profile', icon: User },
                { id: 'attendance', label: 'Attendance', icon: Activity },
                { id: 'leave', label: 'Leave Requests', icon: Calendar },
              ].map((tab) => (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-6 py-4 border-b-2 font-medium text-sm transition-colors ${
                    activeTab === tab.id
                      ? 'border-primary-600 text-primary-700'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <tab.icon className="w-4 h-4" />
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          {/* Profile Tab */}
          {activeTab === 'profile' && (
            <div className="p-8 space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider text-gray-500 mb-6">Personal Information</h3>
                  <div className="space-y-5">
                    {[1, 2, 3, 4, 5, 6].map((i) => null)}
                    <div className="flex items-center gap-4 px-4 py-3 rounded-xl bg-gray-50 border border-gray-100">
                      <User className="w-5 h-5 text-gray-400 flex-shrink-0" />
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Full Name</p>
                        <p className="font-medium text-gray-900">{teacher.fullName}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 px-4 py-3 rounded-xl bg-gray-50 border border-gray-100">
                      <Award className="w-5 h-5 text-gray-400 flex-shrink-0" />
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Teacher ID</p>
                        <p className="font-medium text-gray-900 font-mono">{teacher.teacherId}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 px-4 py-3 rounded-xl bg-gray-50 border border-gray-100">
                      <Mail className="w-5 h-5 text-gray-400 flex-shrink-0" />
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Email</p>
                        <p className="font-medium text-gray-900">{teacher.user?.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 px-4 py-3 rounded-xl bg-gray-50 border border-gray-100">
                      <Phone className="w-5 h-5 text-gray-400 flex-shrink-0" />
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Phone</p>
                        <p className="font-medium text-gray-900">{teacher.phone || 'Not provided'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 px-4 py-3 rounded-xl bg-gray-50 border border-gray-100">
                      <Building2 className="w-5 h-5 text-gray-400 flex-shrink-0" />
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Department</p>
                        <p className="font-medium text-gray-900">{teacher.department?.name || 'Not assigned'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 px-4 py-3 rounded-xl bg-gray-50 border border-gray-100">
                      <BookOpen className="w-5 h-5 text-gray-400 flex-shrink-0" />
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Subject</p>
                        <p className="font-medium text-gray-900">{teacher.subject || 'Not specified'}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-8">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider text-gray-500 mb-6">School & Employment</h3>
                    <div className="space-y-5">
                      <div className="flex items-center gap-4 px-4 py-3 rounded-xl bg-gray-50 border border-gray-100">
                        <GraduationCap className="w-5 h-5 text-gray-400 flex-shrink-0" />
                        <div>
                          <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Employment Status</p>
                          <p className="font-medium text-gray-900 capitalize">{teacher.status.replace('_', ' ').toLowerCase()}</p>
                        </div>
                        <div className="ml-auto">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusCfg.bg}`}>
                            <span className="w-2 h-2 rounded-full ${statusCfg.dot.replace('bg-', '')}" />
                            {statusCfg.label}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 px-4 py-3 rounded-xl bg-gray-50 border border-gray-100">
                        <Shield className="w-5 h-5 text-gray-400 flex-shrink-0" />
                        <div>
                          <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Role</p>
                          <p className="font-medium text-gray-900">{teacher.role || 'Teacher'}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 px-4 py-3 rounded-xl bg-gray-50 border border-gray-100">
                        <Clock className="w-5 h-5 text-gray-400 flex-shrink-0" />
                        <div>
                          <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Hire Date</p>
                          <p className="font-medium text-gray-900">{teacher.hireDate ? format(new Date(teacher.hireDate), 'MMMM d, yyyy') : 'N/A'}</p>
                        </div>
                      </div>
                      {teacher.approvedAt && (
                        <div className="flex items-center gap-4 px-4 py-3 rounded-xl bg-gray-50 border border-gray-100">
                          <CheckCircle className="w-5 h-5 text-gray-400 flex-shrink-0" />
                          <div>
                            <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Approved On</p>
                            <p className="font-medium text-gray-900">{format(new Date(teacher.approvedAt), 'MMMM d, yyyy')}</p>
                          </div>
                        </div>
                      )}
                      {teacher.rejectionReason && (
                        <div className="p-4 rounded-xl bg-red-50 border border-red-100">
                          <p className="text-xs text-red-700 font-semibold uppercase tracking-wide mb-2">Rejection Reason</p>
                          <p className="text-sm text-red-800">{teacher.rejectionReason}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider text-gray-500 mb-6">Emergency Contact</h3>
                    <div className="space-y-5">
                      <div className="flex items-center gap-4 px-4 py-3 rounded-xl bg-gray-50 border border-gray-100">
                        <User className="w-5 h-5 text-gray-400 flex-shrink-0" />
                        <div>
                          <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Contact Name</p>
                          <p className="font-medium text-gray-900">{teacher.emergencyContact?.name || 'Not provided'}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 px-4 py-3 rounded-xl bg-gray-50 border border-gray-100">
                        <Phone className="w-5 h-5 text-gray-400 flex-shrink-0" />
                        <div>
                          <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Contact Phone</p>
                          <p className="font-medium text-gray-900">{teacher.emergencyContact?.phone || 'Not provided'}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 px-4 py-3 rounded-xl bg-gray-50 border border-gray-100">
                        <Building2 className="w-5 h-5 text-gray-400 flex-shrink-0" />
                        <div>
                          <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Relationship</p>
                          <p className="font-medium text-gray-900">{teacher.emergencyContact?.relationship || 'Not provided'}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Attendance Tab */}
          {activeTab === 'attendance' && (
            <div className="p-8 space-y-8">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center p-5 rounded-2xl bg-secondary-50 border border-secondary-100">
                  <p className="text-xs text-secondary-700 uppercase tracking-wide font-semibold mb-2">Present</p>
                  <p className="text-3xl font-bold text-secondary-700">{attendanceStats.present}</p>
                </div>
                <div className="text-center p-5 rounded-2xl bg-amber-50 border border-amber-100">
                  <p className="text-xs text-amber-700 uppercase tracking-wide font-semibold mb-2">Late</p>
                  <p className="text-3xl font-bold text-amber-700">{attendanceStats.late}</p>
                </div>
                <div className="text-center p-5 rounded-2xl bg-red-50 border border-red-100">
                  <p className="text-xs text-red-700 uppercase tracking-wide font-semibold mb-2">Absent</p>
                  <p className="text-3xl font-bold text-red-700">{attendanceStats.absent}</p>
                </div>
                <div className="text-center p-5 rounded-2xl bg-blue-50 border border-blue-100">
                  <p className="text-xs text-blue-700 uppercase tracking-wide font-semibold mb-2">On Leave</p>
                  <p className="text-3xl font-bold text-blue-700">{attendanceStats.leave}</p>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-gray-100">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Date</th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Check-in</th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Check-out</th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Duration</th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {recentAttendance.length > 0 ? recentAttendance.map((record) => (
                      <tr key={record.date} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 font-medium text-gray-900">{format(new Date(record.date), 'MMM d, yyyy')}</td>
                        <td className="px-6 py-4 text-gray-700">{record.checkIn}</td>
                        <td className="px-6 py-4 text-gray-700">{record.checkOut}</td>
                        <td className="px-6 py-4 text-gray-600 font-mono text-xs">{record.duration}</td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            record.status === 'PRESENT' ? 'bg-secondary-100 text-secondary-700' :
                            record.status === 'LATE' ? 'bg-amber-100 text-amber-700' :
                            record.status === 'ABSENT' ? 'bg-red-100 text-red-700' :
                            record.status === 'ON_LEAVE' ? 'bg-blue-100 text-blue-700' :
                            'bg-gray-100 text-gray-700'
                          }`}>
                          {record.status.replace('_', ' ')}
                          </span>
                        </td>
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-gray-500">No attendance records found</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Leave Requests Tab */}
          {activeTab === 'leave' && (
            <div className="p-8 space-y-8">
              {leaveRequests.length > 0 ? (
                <div className="overflow-hidden rounded-2xl border border-gray-100">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50">
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Type</th>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Dates</th>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Days</th>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Reason</th>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                        <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Requested</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {leaveRequests.map((leave) => {
                        const info = getLeaveTypeInfo(leave.leaveType);
                        return (
                          <tr key={leave._id} className="hover:bg-gray-50 transition-colors">
                            <td className="px-6 py-4">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${info.bg} ${info.text} border ${info.border}`}>
                                {info.label}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-gray-900 font-medium">
                              {format(new Date(leave.startDate), 'MMM d')} - {format(new Date(leave.endDate), 'MMM d, yyyy')}
                            </td>
                            <td className="px-6 py-4 text-gray-700">{leave.totalDays} day(s)</td>
                            <td className="px-6 py-4 text-gray-700 max-w-xs truncate">{leave.reason}</td>
                            <td className="px-6 py-4">
                              <span className={`badge ${leave.status === 'APPROVED' ? 'badge-approved' : leave.status === 'REJECTED' ? 'badge-rejected' : 'badge-pending'}`}>
                                {leave.status.charAt(0) + leave.status.slice(1).toLowerCase()}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-gray-500 text-xs">{format(new Date(leave.createdAt), 'MMM d, yyyy')}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-16">
                  <Calendar className="w-16 h-16 text-gray-300 mx-auto mb-6" />
                  <h3 className="text-lg font-medium text-gray-900 mb-1">No Leave Requests</h3>
                  <p className="text-gray-500">This teacher has not submitted any leave requests.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Edit Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/50" onClick={() => setShowEditModal(false)} />
            <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between p-6 border-b border-gray-100 sticky top-0 bg-white z-10">
                <h3 className="text-lg font-semibold text-gray-900">Edit Teacher</h3>
                <button onClick={() => setShowEditModal(false)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleEditSubmit} className="p-6 space-y-5" noValidate>
                {modalError && (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700" role="alert">
                    {modalError}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="fullName" className="label">Full Name *</label>
                    <input
                      type="text"
                      id="fullName"
                      name="fullName"
                      value={formData.fullName}
                      onChange={(e) => setFormData(prev => ({ ...prev, fullName: e.target.value }))}
                      className="input"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="teacherId" className="label">Teacher ID</label>
                    <input
                      type="text"
                      id="teacherId"
                      value={formData.teacherId}
                      className="input bg-gray-50"
                      disabled
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="email" className="label">Email</label>
                    <input
                      type="email"
                      id="email"
                      value={formData.email}
                      className="input bg-gray-50"
                      disabled
                    />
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
                    <label htmlFor="department" className="label">Department</label>
                    <select
                      id="department"
                      name="department"
                      value={formData.department}
                      onChange={(e) => setFormData(prev => ({ ...prev, department: e.target.value }))}
                      className="input"
                    >
                      <option value="">Select Department</option>
                      {departments.map(dept => (
                        <option key={dept._id} value={dept._id}>{dept.name}</option>
                      ))}
                    </select>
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

                <div>
                  <label htmlFor="address" className="label">Address</label>
                  <textarea
                    id="address"
                    name="address"
                    value={formData.address}
                    onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                    className="input min-h-[80px] resize-y"
                    rows={2}
                  />
                </div>

                <div className="border-t border-gray-200 pt-4">
                  <h4 className="text-sm font-semibold text-gray-900 mb-3">Emergency Contact</h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div>
                      <label htmlFor="emergencyName" className="label">Name</label>
                      <input
                        type="text"
                        id="emergencyName"
                        name="emergencyContact.name"
                        value={formData.emergencyContact?.name || ''}
                        onChange={(e) => setFormData(prev => ({ ...prev, emergencyContact: { ...prev.emergencyContact, name: e.target.value } }))}
                        className="input"
                      />
                    </div>
                    <div>
                      <label htmlFor="emergencyPhone" className="label">Phone</label>
                      <input
                        type="tel"
                        id="emergencyPhone"
                        name="emergencyContact.phone"
                        value={formData.emergencyContact?.phone || ''}
                        onChange={(e) => setFormData(prev => ({ ...prev, emergencyContact: { ...prev.emergencyContact, phone: e.target.value } }))}
                        className="input"
                      />
                    </div>
                    <div>
                      <label htmlFor="emergencyRelationship" className="label">Relationship</label>
                      <input
                        type="text"
                        id="emergencyRelationship"
                        name="emergencyContact.relationship"
                        value={formData.emergencyContact?.relationship || ''}
                        onChange={(e) => setFormData(prev => ({ ...prev, emergencyContact: { ...prev.emergencyContact, relationship: e.target.value } }))}
                        className="input"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                  <button type="button" onClick={() => setShowEditModal(false)} className="btn-secondary px-6 py-2.5">
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary px-6 py-2.5" disabled={modalLoading}>
                    {modalLoading ? 'Saving...' : 'Save Changes'}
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
