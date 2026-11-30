import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { attendanceAPI } from '../services/api';
import {
  CheckCircle,
  Clock,
  XCircle,
  Calendar,
  User,
  QrCode,
  FileText,
  TrendingUp,
  GraduationCap,
  ArrowRight,
} from 'lucide-react';
import { format } from 'date-fns';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';

export default function TeacherDashboard() {
  const { user } = useAuth();
  const [attendanceData, setAttendanceData] = useState({
    todayStatus: 'NOT_CHECKED_IN',
    checkInTime: null,
    checkOutTime: null,
    workingHours: 0,
    monthlyRate: 0,
    monthlyStats: { present: 0, late: 0, absent: 0, leave: 0 },
    recentHistory: [],
  });
  const [loading, setLoading] = useState(true);

  const fetchAttendanceData = async () => {
    try {
      const [todayRes, recordsRes] = await Promise.allSettled([
        attendanceAPI.getToday(),
        attendanceAPI.getAll({ limit: 100 }),
      ]);

      const today = todayRes.status === 'fulfilled' ? todayRes.value.data.data.today || {} : {};
      const records = recordsRes.status === 'fulfilled' ? recordsRes.value.data.data.records || [] : [];

      const hoursBetween = (start, end) => {
        if (!start || !end) return 0;
        const [sh, sm] = start.split(':').map(Number);
        const [eh, em] = end.split(':').map(Number);
        return Math.max(0, Math.round((((eh * 60 + em) - (sh * 60 + sm)) / 60) * 10) / 10);
      };

      const now = new Date();
      const monthRecords = records.filter(r => {
        const d = new Date(r.date);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      });
      const present = monthRecords.filter(r => r.status === 'PRESENT').length;
      const late = monthRecords.filter(r => r.status === 'LATE').length;
      const absent = monthRecords.filter(r => r.status === 'ABSENT').length;
      const leave = monthRecords.filter(r => r.status === 'ON_LEAVE').length;
      const counted = monthRecords.length;

      const todayStatus = today.checkIn
        ? 'PRESENT'
        : today.status === 'ON_LEAVE' ? 'ON_LEAVE' : 'NOT_CHECKED_IN';

      setAttendanceData({
        todayStatus,
        checkInTime: today.checkIn || null,
        checkOutTime: today.checkOut || null,
        workingHours: hoursBetween(today.checkIn, today.checkOut),
        monthlyRate: counted ? Math.round(((present + late) / counted) * 100) : 0,
        monthlyStats: { present, late, absent, leave },
        recentHistory: records.slice(0, 5).map(r => ({
          date: r.date,
          checkIn: r.checkIn || '-',
          checkOut: r.checkOut || '-',
          status: r.status,
          duration: r.workingDuration || '0h 0m',
        })),
      });
    } catch (error) {
      console.error('Failed to fetch attendance data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAttendanceData();
  }, []);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'PRESENT':
        return <span className="badge badge-present">Present</span>;
      case 'LATE':
        return <span className="badge badge-late">Late</span>;
      case 'ABSENT':
        return <span className="badge badge-absent">Absent</span>;
      case 'ON_LEAVE':
        return <span className="badge badge-leave">On Leave</span>;
      default:
        return <span className="badge badge-pending">Not Checked In</span>;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent"></div>
      </div>
    );
  }

  const todayStatus = attendanceData.todayStatus;
  const isCheckedIn = todayStatus !== 'NOT_CHECKED_IN' && todayStatus !== 'ABSENT' && todayStatus !== 'ON_LEAVE';
  const isCheckedOut = attendanceData.checkOutTime !== null;

  const statusConfig = {
    PRESENT: { color: 'bg-secondary-100', text: 'text-secondary-700', icon: CheckCircle, dot: 'bg-secondary-500' },
    LATE: { color: 'bg-amber-100', text: 'text-amber-700', icon: Clock, dot: 'bg-amber-500' },
    ABSENT: { color: 'bg-red-100', text: 'text-red-700', icon: XCircle, dot: 'bg-red-500' },
    ON_LEAVE: { color: 'bg-blue-100', text: 'text-blue-700', icon: Calendar, dot: 'bg-blue-500' },
    NOT_CHECKED_IN: { color: 'bg-gray-100', text: 'text-gray-500', icon: QrCode, dot: 'bg-gray-500' },
  };

  const cfg = statusConfig[todayStatus];
  const StatusIcon = cfg.icon;

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="dashboard-hero page-header flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="page-title">My Dashboard</h1>
          <p className="page-subtitle">Welcome back, {user?.teacher?.fullName || user?.email}. Track your attendance and view reports.</p>
        </div>
        <Link
          to="/scan-attendance"
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-primary-900 hover:bg-primary-800 text-white text-sm font-semibold shadow-lg shadow-primary-900/25 transition-all duration-200"
        >
          <QrCode className="w-5 h-5" />
          {isCheckedIn && !isCheckedOut ? 'Check Out' : 'Scan to Check In'}
        </Link>
      </div>

      {/* Today's Status Card */}
      <div className="card">
        <div className="card-body">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div className={`w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0 ${cfg.color}`}>
                <StatusIcon className="w-9 h-9" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Today's Status</p>
                <p className={`text-2xl font-bold text-gray-900 ${cfg.text}`}>{todayStatus.replace('_', ' ')}</p>
                <p className="text-sm text-gray-500 mt-1">
                  {todayStatus === 'NOT_CHECKED_IN' && 'Scan the QR code to check in'}
                  {todayStatus === 'PRESENT' && `Checked in at ${attendanceData.checkInTime || '-'}`}
                  {todayStatus === 'LATE' && `Checked in at ${attendanceData.checkInTime || '-'} (Late)`}
                  {todayStatus === 'ABSENT' && 'No check-in recorded'}
                  {todayStatus === 'ON_LEAVE' && 'Approved leave'}
                </p>
              </div>
            </div>

            <div className="hidden md:flex items-center gap-6 border-l border-gray-200">
              <div className="text-center">
                <p className="text-sm text-gray-500">Check-in Time</p>
                <p className="text-2xl font-bold text-gray-900">{attendanceData.checkInTime || '--:--'}</p>
              </div>
              <div className="text-center">
                <p className="text-sm text-gray-500">Check-out Time</p>
                <p className="text-2xl font-bold text-gray-900">{attendanceData.checkOutTime || '--:--'}</p>
              </div>
              <div className="text-center">
                <p className="text-sm text-gray-500">Working Hours</p>
                <p className="text-2xl font-bold text-gray-900">{attendanceData.workingHours > 0 ? `${attendanceData.workingHours}h` : '0h'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">Working Hours Today</p>
              <p className="stat-value">{attendanceData.workingHours > 0 ? `${attendanceData.workingHours}h` : '0h'}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-primary-50 flex items-center justify-center">
              <Clock className="w-5 h-5 text-primary-700" />
            </div>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">Monthly Attendance</p>
              <p className="stat-value">{attendanceData.monthlyRate}%</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-secondary-50 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-secondary-700" />
            </div>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">Days Present</p>
              <p className="stat-value">{attendanceData.monthlyStats.present}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-secondary-50 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-secondary-700" />
            </div>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">Late Arrivals</p>
              <p className="stat-value">{attendanceData.monthlyStats.late}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
              <Clock className="w-5 h-5 text-amber-700" />
            </div>
          </div>
        </div>
      </div>

      {/* Monthly Chart & Recent History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Attendance Chart */}
        <div className="card">
          <div className="card-header">
            <h3 className="text-lg font-semibold text-gray-900">This Month</h3>
          </div>
          <div className="card-body p-4">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={[
                  { name: 'Present', value: attendanceData.monthlyStats.present, color: '#4caf50' },
                  { name: 'Late', value: attendanceData.monthlyStats.late, color: '#f59e0b' },
                  { name: 'Absent', value: attendanceData.monthlyStats.absent, color: '#ef4444' },
                  { name: 'Leave', value: attendanceData.monthlyStats.leave, color: '#3b82f6' },
                ]}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12, fill: '#6b7280' }}
                    axisLine={{ stroke: '#e5e7eb' }}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#6b7280' }}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#fff',
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px',
                      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                    }}
                  />
                  <Bar dataKey="value">
                    <Cell key="cell-1" fill="#4caf50" />
                    <Cell key="cell-2" fill="#f59e0b" />
                    <Cell key="cell-3" fill="#ef4444" />
                    <Cell key="cell-4" fill="#3b82f6" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Recent History */}
        <div className="card">
          <div className="card-header flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900">Recent History</h3>
            <Link to="/attendance-records" className="text-sm text-primary-600 hover:text-primary-700 font-medium">
              View All
              <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </div>
          <div className="card-body p-0">
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Check-in</th>
                    <th>Check-out</th>
                    <th>Status</th>
                    <th>Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {attendanceData.recentHistory.map((record, index) => (
                    <tr key={index}>
                      <td className="font-medium">{format(new Date(record.date), 'MMM d')}</td>
                      <td>{record.checkIn}</td>
                      <td>{record.checkOut}</td>
                      <td>{getStatusBadge(record.status)}</td>
                      <td className="text-gray-600">{record.duration}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold text-gray-900">Quick Actions</h3>
        </div>
        <div className="card-body">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link to="/scan-attendance" className="p-4 bg-primary-50 rounded-2xl border border-primary-100 hover:bg-primary-100 hover:border-primary-200 transition-colors text-center">
              <div className="w-12 h-12 bg-primary-100 rounded-xl flex items-center justify-center mx-auto mb-3">
                <QrCode className="w-6 h-6 text-primary-700" />
              </div>
              <h4 className="font-medium text-gray-900">Scan Attendance</h4>
              <p className="text-sm text-gray-500 mt-1">Check in or out</p>
            </Link>

            <Link to="/attendance-records" className="p-4 bg-gray-50 rounded-2xl border border-gray-100 hover:bg-gray-100 hover:border-gray-200 transition-colors text-center">
              <div className="w-12 h-12 bg-secondary-50 rounded-xl flex items-center justify-center mx-auto mb-3">
                <FileText className="w-6 h-6 text-secondary-700" />
              </div>
              <h4 className="font-medium text-gray-900">View History</h4>
              <p className="text-sm text-gray-500 mt-1">Full attendance records</p>
            </Link>

            <Link to="/leave-requests" className="p-4 bg-gray-50 rounded-2xl border border-gray-100 hover:bg-gray-100 hover:border-gray-200 transition-colors text-center">
              <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center mx-auto mb-3">
                <Calendar className="w-6 h-6 text-blue-700" />
              </div>
              <h4 className="font-medium text-gray-900">Leave Requests</h4>
              <p className="text-sm text-gray-500 mt-1">Submit or view requests</p>
            </Link>

            <Link to="/profile" className="p-4 bg-gray-50 rounded-2xl border border-gray-100 hover:bg-gray-100 hover:border-gray-200 transition-colors text-center">
              <div className="w-12 h-12 bg-primary-50 rounded-xl flex items-center justify-center mx-auto mb-3">
                <User className="w-6 h-6 text-primary-700" />
              </div>
              <h4 className="font-medium text-gray-900">My Profile</h4>
              <p className="text-sm text-gray-500 mt-1">Update your information</p>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
