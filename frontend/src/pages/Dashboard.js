import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { teacherAPI, schoolSettingsAPI, leaveAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import LiveQrPanel from '../components/LiveQrPanel';
import {
  Users,
  CheckCircle,
  Clock,
  XCircle,
  TrendingUp,
  ArrowRight,
  Sparkles,
  Activity,
  Building2,
  ShieldAlert,
  Calendar,
  UserPlus,
} from 'lucide-react';
import { format } from 'date-fns';

const emptyStats = {
  totalTeachers: 0,
  presentToday: 0,
  lateToday: 0,
  absentToday: 0,
  onLeaveToday: 0,
  pendingReviewToday: 0,
  pending: 0,
  attendanceRate: 0,
  byDepartment: [],
  trend: [],
  recentActivity: [],
};

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(emptyStats);
  const [schoolSettings, setSchoolSettings] = useState(null);
  const [pendingLeaves, setPendingLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchData = async (quiet = false) => {
    if (!quiet) setLoading(true);
    else setRefreshing(true);
    try {
      const [statsRes, settingsRes, leavesRes] = await Promise.allSettled([
        teacherAPI.getStats(),
        schoolSettingsAPI.get(),
        leaveAPI.getAll({ status: 'pending', limit: 5 }),
      ]);

      if (statsRes.status === 'fulfilled') {
        setStats({ ...emptyStats, ...(statsRes.value.data.data || {}) });
        setError('');
      } else {
        setError(statsRes.reason?.response?.data?.message || 'Unable to load live statistics');
      }

      if (settingsRes.status === 'fulfilled') {
        setSchoolSettings(settingsRes.value.data.data?.settings || null);
      }

      if (leavesRes.status === 'fulfilled') {
        setPendingLeaves(leavesRes.value.data.data?.leaves || []);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
    const timer = setInterval(() => fetchData(true), 30000);
    return () => clearInterval(timer);
  }, []);

  const statCards = [
    {
      name: 'Total Teachers',
      value: stats.totalTeachers,
      icon: Users,
      accent: 'bg-primary-50 text-primary-700 border-primary-100',
      iconBg: 'bg-primary-100',
      iconColor: 'text-primary-700',
      href: '/teachers',
      note: `${stats.pending || 0} pending approval`,
    },
    {
      name: 'Present Today',
      value: stats.presentToday,
      icon: CheckCircle,
      accent: 'bg-secondary-50 text-secondary-700 border-secondary-100',
      iconBg: 'bg-secondary-100',
      iconColor: 'text-secondary-700',
      href: '/attendance-records',
      note: 'On time check-ins',
    },
    {
      name: 'Late Today',
      value: stats.lateToday,
      icon: Clock,
      accent: 'bg-amber-50 text-amber-700 border-amber-100',
      iconBg: 'bg-amber-100',
      iconColor: 'text-amber-700',
      href: '/attendance-records',
      note: 'After grace period',
    },
    {
      name: 'Absent Today',
      value: stats.absentToday,
      icon: XCircle,
      accent: 'bg-red-50 text-red-700 border-red-100',
      iconBg: 'bg-red-100',
      iconColor: 'text-red-700',
      href: '/attendance-records',
      note: stats.absentToday === 0 ? 'Finalized after closing' : 'Finalized absences',
    },
    {
      name: 'Attendance %',
      value: `${stats.attendanceRate}%`,
      icon: TrendingUp,
      accent: 'bg-secondary-50 text-secondary-700 border-secondary-100',
      iconBg: 'bg-secondary-100',
      iconColor: 'text-secondary-700',
      href: '/reports',
      note: `${stats.onLeaveToday} on approved leave`,
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="dashboard-hero page-header flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="page-title">Overview</h1>
          <p className="page-subtitle">
            Welcome back, {user?.teacher?.fullName || user?.email}
            {schoolSettings?.schoolName ? ` • ${schoolSettings.schoolName}` : ''}. Live attendance for today,
            {' '}{format(new Date(), 'EEEE, MMMM d, yyyy')}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fetchData(true)}
            disabled={refreshing}
            className="btn-secondary text-sm"
          >
            {refreshing ? 'Refreshing...' : 'Refresh data'}
          </button>
          <Link to="/assistant" className="btn-primary text-sm">
            <Sparkles className="w-4 h-4 mr-2" />
            Ask AI
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">{error}</div>
      )}

      {/* Five live statistics from the database */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {statCards.map((stat) => (
          <Link key={stat.name} to={stat.href} className="stat-card border border-gray-100 hover:border-primary-200 hover:shadow-sm transition-all duration-200 group">
            <div className="flex items-start justify-between">
              <div>
                <p className="stat-label">{stat.name}</p>
                <p className="stat-value">{stat.value}</p>
                <p className="text-[11px] text-gray-400 mt-1 font-medium">{stat.note}</p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${stat.accent} group-hover:scale-105 transition-transform duration-200`}>
                <stat.icon className="w-5 h-5" />
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Live rotating QR */}
        <div className="lg:col-span-2">
          <LiveQrPanel />
        </div>

        {/* Recent attendance activity */}
        <div className="card">
          <div className="card-header flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Activity className="w-5 h-5 text-primary-600" />
              Recent Activity
            </h3>
            <Link to="/attendance-records" className="text-sm text-primary-600 hover:text-primary-700 font-medium">
              View all
              <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </div>
          <div className="card-body p-0">
            {stats.recentActivity?.length ? (
              <ul className="divide-y divide-gray-100">
                {stats.recentActivity.slice(0, 7).map((record) => (
                  <li key={record._id} className="flex items-center gap-3 px-5 py-3">
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${
                      record.status === 'LATE' ? 'bg-amber-100' : 'bg-secondary-100'
                    }`}>
                      {record.status === 'LATE'
                        ? <Clock className="w-4 h-4 text-amber-700" />
                        : <CheckCircle className="w-4 h-4 text-secondary-700" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {record.teacher?.fullName || 'Teacher'}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {record.teacher?.department?.name || 'No department'} • {record.sessionType === 'MORNING' ? 'Morning' : 'Afternoon'}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        record.status === 'LATE' ? 'bg-amber-100 text-amber-800' : 'bg-secondary-100 text-secondary-800'
                      }`}>{record.status}</span>
                      <p className="text-[11px] text-gray-500 mt-1 font-mono">{record.checkIn || '--:--'}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="px-5 py-10 text-center text-sm text-gray-500">
                No check-ins recorded yet today.
              </div>
            )}
          </div>
          {stats.pendingReviewToday > 0 && (
            <div className="border-t border-gray-100 px-5 py-3">
              <Link to="/fraud-detection" className="flex items-center gap-2 text-sm text-amber-700 font-medium hover:text-amber-800">
                <ShieldAlert className="w-4 h-4" />
                {stats.pendingReviewToday} scan(s) need review
                <ArrowRight className="w-4 h-4 ml-auto" />
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Pending leave requests */}
      <div className="card">
        <div className="card-header flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-primary-600" />
            Pending Leave Requests
          </h3>
          <Link to="/leave-requests" className="text-sm text-primary-600 hover:text-primary-700 font-medium">
            View all
            <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </Link>
        </div>
        <div className="card-body p-0">
          {pendingLeaves.length ? (
            <ul className="divide-y divide-gray-100">
              {pendingLeaves.map((leave) => (
                <li key={leave._id} className="flex items-center gap-3 px-5 py-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center flex-shrink-0">
                    <Calendar className="w-4 h-4 text-amber-700" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{leave.teacher?.fullName || 'Teacher'}</p>
                    <p className="text-xs text-gray-500 truncate">{leave.leaveType || 'Leave'} • {leave.startDate}</p>
                  </div>
                  <span className="badge badge-pending">Pending</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-5 py-10 text-center text-sm text-gray-500">
              No pending leave requests.
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs text-gray-400 mt-4">
        <GraduationCap className="w-4 h-4" />
        All figures are read directly from the attendance database and refresh automatically.
      </div>
    </div>
  );
}
