import React, { useState, useEffect, useCallback } from 'react';
import { performanceAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Award, TrendingUp, Clock, CalendarCheck, AlertTriangle, Star } from 'lucide-react';

const gradeStyles = {
  A: 'bg-green-100 text-green-800',
  B: 'bg-blue-100 text-blue-800',
  C: 'bg-amber-100 text-amber-800',
  D: 'bg-orange-100 text-orange-800',
  F: 'bg-red-100 text-red-800',
};

const ScoreRing = ({ score }) => {
  const color = score >= 80 ? 'var(--ds-secondary-500)' : score >= 70 ? 'var(--ds-amber-600)' : 'var(--ds-red-600)';
  return (
    <div
      className="w-28 h-28 rounded-full flex items-center justify-center"
      style={{ background: `conic-gradient(${color} ${score * 3.6}deg, var(--ds-gray-200) 0deg)` }}
    >
      <div className="w-20 h-20 rounded-full bg-white flex flex-col items-center justify-center">
        <span className="text-2xl font-bold text-gray-900">{score}</span>
        <span className="text-xs text-gray-500">/ 100</span>
      </div>
    </div>
  );
};

export default function Performance() {
  const { user } = useAuth();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchPerformance = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await performanceAPI.get({ month });
      setData(response.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load performance data');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    fetchPerformance();
  }, [fetchPerformance]);

  const isTeacher = user?.role === 'teacher';
  const teacherRow = data?.teacher;

  return (
    <div className="space-y-6">
      <div className="page-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">Attendance Performance</h1>
          <p className="page-subtitle">
            {isTeacher ? 'Your punctuality, attendance and reliability score' : 'School-wide attendance performance overview'}
          </p>
        </div>
        <input
          type="month"
          value={month}
          max={new Date().toISOString().slice(0, 7)}
          onChange={(e) => setMonth(e.target.value)}
          className="input w-full sm:w-48"
          aria-label="Performance month"
        />
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700">{error}</div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent"></div>
        </div>
      ) : isTeacher ? (
        teacherRow ? (
          <>
            <div className="card">
              <div className="card-body flex flex-col sm:flex-row items-center gap-8">
                <ScoreRing score={teacherRow.overallScore} />
                <div className="flex-1 text-center sm:text-left">
                  <div className="flex items-center justify-center sm:justify-start gap-3">
                    <h2 className="text-xl font-bold text-gray-900">{teacherRow.teacher.fullName}</h2>
                    <span className={`badge ${gradeStyles[teacherRow.grade]}`}>Grade {teacherRow.grade}</span>
                  </div>
                  <p className="text-sm text-gray-500 mt-1">
                    {teacherRow.teacher.teacherId} · {teacherRow.teacher.department?.name || 'No department'} · {month}
                  </p>
                  <p className="text-sm text-gray-600 mt-3">
                    {teacherRow.overallScore >= 90
                      ? 'Excellent reliability. Keep it up.'
                      : teacherRow.overallScore >= 75
                        ? 'Good performance. Improving punctuality will raise your score.'
                        : 'Your score needs attention. Review absences and late arrivals with your head teacher.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Attendance rate', value: `${teacherRow.attendanceRate}%`, icon: CalendarCheck, tone: 'text-green-600 bg-green-50' },
                { label: 'Punctuality', value: `${teacherRow.punctualityScore}%`, icon: Clock, tone: 'text-blue-600 bg-blue-50' },
                { label: 'Approved leave', value: `${teacherRow.leaveDays} day(s)`, icon: TrendingUp, tone: 'text-indigo-600 bg-indigo-50' },
                { label: 'Unexcused absences', value: teacherRow.unexcusedAbsences, icon: AlertTriangle, tone: 'text-red-600 bg-red-50' },
              ].map((item) => (
                <div key={item.label} className="card">
                  <div className="card-body">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.tone}`}>
                      <item.icon className="w-5 h-5" />
                    </div>
                    <p className="text-sm text-gray-500 mt-3">{item.label}</p>
                    <p className="text-2xl font-bold text-gray-900">{item.value}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-semibold text-gray-900">Score breakdown</h3>
              </div>
              <div className="card-body space-y-4">
                {[
                  ['Attendance (50%)', teacherRow.attendanceRate],
                  ['Punctuality (30%)', teacherRow.punctualityScore],
                  ['Reliability (20%)', Math.max(0, 100 - teacherRow.unexcusedAbsences * 10)],
                ].map(([label, value]) => (
                  <div key={label}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-600">{label}</span>
                      <span className="font-medium text-gray-900">{value}%</span>
                    </div>
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-primary-600" style={{ width: `${Math.min(100, value)}%` }} />
                    </div>
                  </div>
                ))}
                <p className="text-xs text-gray-500 pt-2">
                  Based on {teacherRow.workingDays} working day(s), {teacherRow.presentDays} present, {teacherRow.lateDays} late, {teacherRow.leaveDays} on leave and {teacherRow.unexcusedAbsences} unexcused absence(s) in {month}.
                </p>
              </div>
            </div>
          </>
        ) : (
          <div className="card card-body text-center text-gray-500 py-12">No performance data available yet.</div>
        )
      ) : data ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card">
              <div className="card-body">
                <div className="w-10 h-10 rounded-xl bg-primary-50 flex items-center justify-center">
                  <Award className="w-5 h-5 text-primary-600" />
                </div>
                <p className="text-sm text-gray-500 mt-3">Average score</p>
                <p className="text-2xl font-bold text-gray-900">{data.summary.averageScore}</p>
              </div>
            </div>
            <div className="card">
              <div className="card-body">
                <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
                  <Star className="w-5 h-5 text-green-600" />
                </div>
                <p className="text-sm text-gray-500 mt-3">Top performer</p>
                <p className="text-lg font-bold text-gray-900 truncate">
                  {data.summary.topPerformer?.teacher?.fullName || '—'}
                </p>
                <p className="text-xs text-gray-500">
                  {data.summary.topPerformer ? `${data.summary.topPerformer.overallScore}/100` : ''}
                </p>
              </div>
            </div>
            <div className="card">
              <div className="card-body">
                <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                </div>
                <p className="text-sm text-gray-500 mt-3">Needs support</p>
                <p className="text-2xl font-bold text-gray-900">{data.summary.needsSupport}</p>
                <p className="text-xs text-gray-500">teachers below 70</p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="text-lg font-semibold text-gray-900">Teacher scores · {month}</h3>
            </div>
            <div className="card-body p-0">
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Teacher</th>
                      <th>Department</th>
                      <th>Attendance</th>
                      <th>Punctuality</th>
                      <th>Late</th>
                      <th>Leave</th>
                      <th>Unexcused</th>
                      <th>Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.teachers.map((row) => (
                      <tr key={row.teacher._id}>
                        <td>
                          <p className="font-medium">{row.teacher.fullName}</p>
                          <p className="text-xs text-gray-500">{row.teacher.teacherId}</p>
                        </td>
                        <td>{row.teacher.department?.name || '—'}</td>
                        <td>{row.attendanceRate}%</td>
                        <td>{row.punctualityScore}%</td>
                        <td>{row.lateDays}</td>
                        <td>{row.leaveDays}</td>
                        <td className={row.unexcusedAbsences > 0 ? 'text-red-600 font-medium' : ''}>
                          {row.unexcusedAbsences}
                        </td>
                        <td>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold w-8">{row.overallScore}</span>
                            <span className={`badge ${gradeStyles[row.grade]}`}>{row.grade}</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {data.teachers.length === 0 && (
                      <tr>
                        <td colSpan={8} className="text-center py-10 text-gray-500">No teachers found</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
