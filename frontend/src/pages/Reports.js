import React, { useState, useEffect, useCallback } from 'react';
import { reportAPI, departmentAPI, teacherAPI } from '../services/api';
import { FileSpreadsheet, FileText, BarChart3, Users, AlertTriangle, CalendarCheck, Search, Calendar, Clock } from 'lucide-react';
import { format } from 'date-fns';

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const TYPE_LABELS = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', individual: 'Individual' };

const TYPE_CONFIG = {
  daily: { icon: Calendar, color: 'bg-primary-50 text-primary-700 border-primary-100' },
  weekly: { icon: BarChart3, color: 'bg-secondary-50 text-secondary-700 border-secondary-100' },
  monthly: { icon: Clock, color: 'bg-amber-50 text-amber-700 border-amber-100' },
  individual: { icon: Users, color: 'bg-blue-50 text-blue-700 border-blue-100' },
};

export default function Reports() {
  const [type, setType] = useState('weekly');
  const [department, setDepartment] = useState('');
  const [departments, setDepartments] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [teacherId, setTeacherId] = useState('');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    departmentAPI.getAll({ limit: 100 })
      .then((res) => setDepartments(res.data?.data?.departments || []))
      .catch(() => {});
    teacherAPI.getAll({ limit: 200, status: 'APPROVED' })
      .then((res) => setTeachers(res.data?.data?.teachers || []))
      .catch(() => {});
  }, []);

  const fetchReport = useCallback(async () => {
    if (type === 'individual' && !teacherId) {
      setData(null);
      setError('');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const params = { type, department: department || undefined };
      if (teacherId) params.teacherId = teacherId;
      if (search && !teacherId) params.search = search;
      if (startDate && endDate) {
        params.start = startDate;
        params.end = endDate;
      }
      if (status) params.status = status;
      const response = await reportAPI.get(params);
      setData(response.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate report');
    } finally {
      setLoading(false);
    }
  }, [type, department, teacherId, search, startDate, endDate, status]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const rangeLabel = data?.range
    ? `${format(new Date(data.range.start), 'MMM d, yyyy')} – ${format(new Date(data.range.end), 'MMM d, yyyy')}`
    : '';

  const buildTableHtml = () => {
    const rows = (data?.teachers || []).map(row => `
      <tr>
        <td>${escapeHtml(row.teacher.fullName)}</td>
        <td>${escapeHtml(row.teacher.teacherId)}</td>
        <td>${escapeHtml(row.teacher.department?.name || '-')}</td>
        <td>${row.present}</td>
        <td>${row.late}</td>
        <td>${row.absent}</td>
        <td>${row.onLeave}</td>
        <td>${row.pendingReview || 0}</td>
        <td>${row.attendanceRate}%</td>
      </tr>
    `).join('');

    return `
      <table border="1" cellspacing="0" cellpadding="6">
        <thead>
          <tr>
            <th>Teacher</th><th>Staff ID</th><th>Department</th>
            <th>Present</th><th>Late</th><th>Absent</th><th>On leave</th><th>Pending review</th><th>Attendance</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  };

  const exportExcel = () => {
    if (!data) return;
    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
      <head><meta charset="utf-8" /></head>
      <body>
        <h2>${TYPE_LABELS[data.type]} Attendance Report</h2>
        <p>${rangeLabel}</p>
        <table border="1" cellspacing="0" cellpadding="6">
          <tr><td><b>Records</b></td><td>${data.totals.records}</td><td><b>Present</b></td><td>${data.totals.present}</td></tr>
          <tr><td><b>Late</b></td><td>${data.totals.late}</td><td><b>Absent</b></td><td>${data.totals.absent}</td></tr>
          <tr><td><b>On leave</b></td><td>${data.totals.onLeave}</td><td><b>Attendance rate</b></td><td>${data.totals.attendanceRate}%</td></tr>
        </table>
        <br />${buildTableHtml()}
      </body></html>
    `;
    const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `attendance-${data.type}-report-${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const exportPdf = () => {
    if (!data) return;
    const win = window.open('', '_blank');
    if (!win) {
      window.alert('Allow pop-ups to export the PDF report.');
      return;
    }
    win.document.write(`
      <html>
      <head>
        <title>${TYPE_LABELS[data.type]} Attendance Report</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 32px; color: #111827; }
          h1 { font-size: 22px; margin-bottom: 4px; }
          p.meta { color: #6b7280; margin-top: 0; }
          table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
          th, td { border: 1px solid #d1d5db; padding: 7px 8px; text-align: left; }
          th { background: #f3f4f6; }
          .summary { display: flex; gap: 24px; margin-top: 16px; font-size: 13px; }
          .summary div { background: #f9fafb; border: 1px solid #e5e7eb; padding: 10px 14px; border-radius: 8px; }
          .summary b { display: block; font-size: 18px; }
          @media print { body { padding: 0; } }
        </style>
      </head>
      <body>
        <h1>${TYPE_LABELS[data.type]} Attendance Report</h1>
        <p class="meta">${rangeLabel} · Generated ${format(new Date(data.generatedAt), "MMM d, yyyy 'at' h:mm a")}</p>
        <div class="summary">
          <div>Records <b>${data.totals.records}</b></div>
          <div>Present <b>${data.totals.present}</b></div>
          <div>Late <b>${data.totals.late}</b></div>
          <div>Absent <b>${data.totals.absent}</b></div>
          <div>On leave <b>${data.totals.onLeave}</b></div>
          <div>Attendance <b>${data.totals.attendanceRate}%</b></div>
        </div>
        ${buildTableHtml()}
        <script>window.onload = () => { window.print(); };</script>
      </body>
      </html>
    `);
    win.document.close();
  };

  const maxTrend = Math.max(1, ...(data?.trend || []).map(t => t.present + t.late + t.absent + t.onLeave));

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
          <h1 className="page-title">Attendance Reports</h1>
          <p className="page-subtitle">Daily, weekly and monthly attendance analytics with export</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={exportExcel} className="btn-secondary flex items-center gap-2 px-5 py-2.5 text-sm font-medium" disabled={!data}>
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel
          </button>
          <button onClick={exportPdf} className="btn-primary flex items-center gap-2 px-5 py-2.5 text-sm font-medium" disabled={!data}>
            <FileText className="w-4 h-4" />
            Export PDF
          </button>
        </div>
      </div>

      {error && <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700">{error}</div>}

      {/* Filters */}
      <div className="card overflow-hidden">
        <div className="card-body p-5 space-y-5">
          <div className="flex flex-wrap rounded-xl border border-gray-200 overflow-hidden">
            {Object.entries(TYPE_LABELS).map(([value, label]) => {
              const cfg = TYPE_CONFIG[value];
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setType(value)}
                  className={`px-4 py-2 text-sm font-medium transition-colors ${
                    type === value
                      ? `${cfg.color} bg-opacity-20`
                      : 'bg-white text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="reportDepartment" className="label">Department</label>
              <select
                id="reportDepartment"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="input w-full sm:w-56"
              >
                <option value="">All departments</option>
                {departments.map((dept) => (
                  <option key={dept._id} value={dept._id}>{dept.name}</option>
                ))}
              </select>
            </div>
            <div className="relative">
              <label htmlFor="reportTeacher" className="label">Teacher</label>
              <select
                id="reportTeacher"
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                className="input"
              >
                <option value="">All teachers</option>
                {teachers.map((teacher) => (
                  <option key={teacher._id} value={teacher._id}>
                    {teacher.fullName} ({teacher.teacherId})
                  </option>
                ))}
              </select>
            </div>
            <div className="relative">
              <label htmlFor="reportSearch" className="label">Search teacher</label>
              <Search className="absolute left-3 top-[38px] w-4 h-4 text-gray-400" />
              <input
                type="text"
                id="reportSearch"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input pl-9"
                placeholder="Name or staff ID"
                disabled={!!teacherId}
              />
            </div>
            <div>
              <label htmlFor="reportStart" className="label">From date</label>
              <input
                type="date"
                id="reportStart"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label htmlFor="reportEnd" className="label">To date</label>
              <input
                type="date"
                id="reportEnd"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="input"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-48">
              <label htmlFor="reportStatus" className="label">Status</label>
              <select
                id="reportStatus"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="input"
              >
                <option value="">All statuses</option>
                <option value="PRESENT">Present</option>
                <option value="LATE">Late</option>
                <option value="ABSENT">Absent</option>
                <option value="ON_LEAVE">On Leave</option>
                <option value="PENDING_REVIEW">Pending Review</option>
              </select>
            </div>
            {(startDate || endDate) && (
              <button
                type="button"
                onClick={() => { setStartDate(''); setEndDate(''); }}
                className="btn btn-sm border border-gray-300 text-gray-600"
              >
                Clear date range
              </button>
            )}
            {type === 'individual' && !teacherId && (
              <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Select a teacher to generate an individual report.
              </p>
            )}
          </div>
        </div>
      </div>

      {data ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Records', value: data.totals.records, icon: Users, tone: 'bg-primary-50 text-primary-700 border-primary-100' },
              { label: 'Present', value: data.totals.present, icon: CalendarCheck, tone: 'bg-secondary-50 text-secondary-700 border-secondary-100' },
              { label: 'Late arrivals', value: data.totals.late, icon: AlertTriangle, tone: 'bg-amber-50 text-amber-700 border-amber-100' },
              { label: 'Attendance rate', value: `${data.totals.attendanceRate}%`, icon: BarChart3, tone: 'bg-blue-50 text-blue-700 border-blue-100' },
            ].map((item) => (
              <div key={item.label} className="card p-5 border-l-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-gray-500 uppercase tracking-wide font-semibold">{item.label}</p>
                    <p className="text-3xl font-bold text-gray-900 mt-1">{item.value}</p>
                  </div>
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${item.tone}`}>
                    <item.icon className="w-5 h-5" />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="card overflow-hidden">
            <div className="card-header flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">Attendance Trend</h3>
              <span className="text-sm text-gray-500">{rangeLabel}</span>
            </div>
            <div className="card-body p-4">
              {data.trend.length === 0 ? (
                <p className="text-sm text-gray-500 py-8 text-center">No attendance records in this range.</p>
               ) : (
                 <>
                 <div className="flex items-end gap-2 h-48 overflow-x-auto pb-4">
                  {data.trend.map((day) => {
                    const total = day.present + day.late + day.absent + day.onLeave;
                    return (
                      <div key={day.date} className="flex flex-col items-center gap-2 min-w-[36px]" title={`${day.date}: ${day.present} present, ${day.late} late, ${day.absent} absent, ${day.onLeave} on leave`}>
                        <div className="w-7 flex flex-col justify-end h-32 bg-gray-100 rounded overflow-hidden">
                          <div className="bg-secondary-500" style={{ height: `${(day.present / maxTrend) * 100}%` }} />
                          <div className="bg-amber-500" style={{ height: `${(day.late / maxTrend) * 100}%` }} />
                          <div className="bg-blue-500" style={{ height: `${(day.onLeave / maxTrend) * 100}%` }} />
                          <div className="bg-red-500" style={{ height: `${(day.absent / maxTrend) * 100}%` }} />
                        </div>
                        <span className="text-[10px] text-gray-500">{format(new Date(day.date), 'M/d')}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-4 mt-4 text-xs text-gray-600">
                  <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-secondary-500" /> Present</span>
                  <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-amber-500" /> Late</span>
                  <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-blue-500" /> On leave</span>
                  <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-red-500" /> Absent</span>
                 </div>
                 </>
               )}
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="card-header">
              <h3 className="text-lg font-semibold text-gray-900">Per-teacher Breakdown</h3>
            </div>
            <div className="card-body p-0">
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Teacher</th>
                      <th>Department</th>
                      <th className="text-center">Present</th>
                      <th className="text-center">Late</th>
                      <th className="text-center">Absent</th>
                      <th className="text-center">On leave</th>
                      <th className="text-center">Pending</th>
                      <th className="text-center">Attendance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.teachers.map((row) => (
                      <tr key={row.teacher._id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-primary-50 flex items-center justify-center flex-shrink-0">
                              <Users className="w-4 h-4 text-primary-500" />
                            </div>
                            <div>
                              <p className="font-medium text-gray-900 text-sm">{row.teacher.fullName}</p>
                              <p className="text-xs text-gray-500">{row.teacher.teacherId}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-700">{row.teacher.department?.name || '—'}</td>
                        <td className="px-4 py-3 text-center font-medium text-secondary-700">{row.present}</td>
                        <td className="px-4 py-3 text-center font-medium text-amber-700">{row.late}</td>
                        <td className="px-4 py-3 text-center font-medium text-red-700">{row.absent}</td>
                        <td className="px-4 py-3 text-center font-medium text-blue-700">{row.onLeave}</td>
                        <td className="px-4 py-3 text-center font-medium text-gray-700">{row.pendingReview || 0}</td>
                        <td className="px-4 py-3 text-center font-bold">{row.attendanceRate}%</td>
                      </tr>
                    ))}
                    {data.teachers.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-6 py-12 text-center text-gray-500">No records in this range</td>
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
