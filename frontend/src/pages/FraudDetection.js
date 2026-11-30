import React, { useState, useEffect, useCallback } from 'react';
import { fraudAPI } from '../services/api';
import { ShieldAlert, ShieldCheck, RefreshCw, MapPin, WifiOff, ScanLine } from 'lucide-react';
import { format } from 'date-fns';

const typeIcons = {
  UNVERIFIED_OFFLINE_ATTENDANCE: WifiOff,
  LOW_GPS_ACCURACY: MapPin,
  BORDERLINE_GEOFENCE: MapPin,
  REPEATED_FAILED_SCANS: ScanLine,
};

const severityStyles = {
  HIGH: 'bg-red-100 text-red-800',
  MEDIUM: 'bg-amber-100 text-amber-800',
  LOW: 'bg-blue-100 text-blue-800',
};

export default function FraudDetection() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');

  const fetchFlags = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fraudAPI.getAlerts();
      setData(response.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load fraud detection data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFlags();
  }, [fetchFlags]);

  const flags = (data?.flags || []).filter(flag => !filter || flag.severity === filter);

  return (
    <div className="space-y-6">
      <div className="page-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">Attendance Fraud Detection</h1>
          <p className="page-subtitle">GPS anomalies, repeated failed scans and unverified offline records</p>
        </div>
        <button onClick={fetchFlags} className="btn-secondary" disabled={loading}>
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700">{error}</div>}

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent"></div>
        </div>
      ) : data ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              ['Total flags', data.summary.total, 'text-gray-900 bg-gray-100'],
              ['High risk', data.summary.high, 'text-red-800 bg-red-100'],
              ['Medium risk', data.summary.medium, 'text-amber-800 bg-amber-100'],
              ['Low risk', data.summary.low, 'text-blue-800 bg-blue-100'],
            ].map(([label, value, tone]) => (
              <div key={label} className="card">
                <div className="card-body">
                  <span className={`badge ${tone}`}>Risk</span>
                  <p className="text-sm text-gray-500 mt-3">{label}</p>
                  <p className="text-2xl font-bold text-gray-900">{value}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="card">
            <div className="card-header flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-lg font-semibold text-gray-900">Detected anomalies</h3>
              <select value={filter} onChange={(e) => setFilter(e.target.value)} className="input w-full sm:w-44">
                <option value="">All severities</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>
            </div>
            <div className="card-body p-0">
              {flags.length === 0 ? (
                <div className="text-center py-14">
                  <ShieldCheck className="w-12 h-12 text-green-500 mx-auto mb-3" />
                  <p className="font-medium text-gray-900">No suspicious activity</p>
                  <p className="text-sm text-gray-500 mt-1">All recent attendance records passed verification checks.</p>
                </div>
              ) : (
                <div className="table-container">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Risk</th>
                        <th>Teacher</th>
                        <th>Detection</th>
                        <th>Details</th>
                        <th>Detected</th>
                      </tr>
                    </thead>
                    <tbody>
                      {flags.map((flag) => {
                        const Icon = typeIcons[flag.type] || ShieldAlert;
                        return (
                          <tr key={flag._id}>
                            <td><span className={`badge ${severityStyles[flag.severity]}`}>{flag.severity}</span></td>
                            <td>
                              <p className="font-medium">{flag.teacher?.fullName || 'Unknown'}</p>
                              <p className="text-xs text-gray-500">{flag.teacher?.teacherId}</p>
                            </td>
                            <td>
                              <span className="inline-flex items-center gap-1.5 text-sm">
                                <Icon className="w-4 h-4 text-gray-500" />
                                {flag.type.replace(/_/g, ' ').toLowerCase()}
                              </span>
                            </td>
                            <td className="text-sm text-gray-600 max-w-md">{flag.message}</td>
                            <td className="text-sm text-gray-500">
                              {flag.createdAt ? format(new Date(flag.createdAt), 'MMM d, h:mm a') : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
