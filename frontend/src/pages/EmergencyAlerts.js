import React, { useState, useEffect, useCallback } from 'react';
import { emergencyAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Siren, CheckCircle, Send, AlertTriangle } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

const severityStyles = {
  LOW: 'bg-blue-50 border-blue-200 text-blue-800',
  MEDIUM: 'bg-amber-50 border-amber-200 text-amber-800',
  HIGH: 'bg-orange-50 border-orange-200 text-orange-800',
  CRITICAL: 'bg-red-50 border-red-200 text-red-800',
};

export default function EmergencyAlerts() {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState([]);
  const [activeCount, setActiveCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [form, setForm] = useState({ title: '', message: '', severity: 'HIGH' });

  const canBroadcast = ['admin', 'head_teacher'].includes(user?.role);

  const fetchAlerts = useCallback(async () => {
    try {
      const response = await emergencyAPI.getAll();
      setAlerts(response.data.data.alerts || []);
      setActiveCount(response.data.data.activeCount || 0);
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'Failed to load emergency alerts' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.message.trim()) return;
    setSending(true);
    setMessage({ type: '', text: '' });
    try {
      await emergencyAPI.create(form);
      setForm({ title: '', message: '', severity: 'HIGH' });
      setMessage({ type: 'success', text: 'Emergency alert broadcast to all users' });
      await fetchAlerts();
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'Failed to send alert' });
    } finally {
      setSending(false);
    }
  };

  const handleResolve = async (id) => {
    if (!window.confirm('Mark this emergency alert as resolved?')) return;
    try {
      await emergencyAPI.resolve(id);
      await fetchAlerts();
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'Failed to resolve alert' });
    }
  };

  const activeAlerts = alerts.filter(a => a.status === 'ACTIVE');

  return (
    <div className="space-y-6">
      <div className="page-header">
        <h1 className="page-title">Emergency Alerts</h1>
        <p className="page-subtitle">Broadcast urgent messages to every staff member instantly</p>
      </div>

      {message.text && (
        <div className={`p-4 rounded-lg border ${message.type === 'success' ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
          {message.text}
        </div>
      )}

      {activeCount > 0 && (
        <div className="rounded-xl border-2 border-red-300 bg-red-50 p-4 flex items-start gap-3">
          <Siren className="w-6 h-6 text-red-600 animate-pulse flex-shrink-0" />
          <div>
            <p className="font-bold text-red-800">{activeCount} active emergency alert(s)</p>
            <p className="text-sm text-red-700">Follow your school emergency procedure immediately.</p>
          </div>
        </div>
      )}

      {canBroadcast && (
        <div className="card">
          <div className="card-header">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Siren className="w-5 h-5 text-red-600" />
              Broadcast an alert
            </h3>
          </div>
          <form onSubmit={handleSubmit} className="card-body space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="md:col-span-2">
                <label htmlFor="emergencyTitle" className="label">Title *</label>
                <input
                  id="emergencyTitle"
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm(prev => ({ ...prev, title: e.target.value }))}
                  className="input"
                  placeholder="e.g. Fire alarm - evacuate building"
                  maxLength={120}
                  required
                />
              </div>
              <div>
                <label htmlFor="emergencySeverity" className="label">Severity</label>
                <select
                  id="emergencySeverity"
                  value={form.severity}
                  onChange={(e) => setForm(prev => ({ ...prev, severity: e.target.value }))}
                  className="input"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="emergencyMessage" className="label">Message *</label>
              <textarea
                id="emergencyMessage"
                value={form.message}
                onChange={(e) => setForm(prev => ({ ...prev, message: e.target.value }))}
                className="input min-h-[100px] resize-y"
                placeholder="Instructions for staff..."
                maxLength={600}
                required
              />
            </div>
            <div className="flex justify-end">
              <button type="submit" className="btn-danger" disabled={sending}>
                <Send className="w-4 h-4 mr-2" />
                {sending ? 'Sending...' : 'Broadcast Alert'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold text-gray-900">Alert history</h3>
        </div>
        <div className="card-body">
          {loading ? (
            <div className="flex justify-center py-10">
              <div className="animate-spin rounded-full h-10 w-10 border-4 border-primary-600 border-t-transparent"></div>
            </div>
          ) : alerts.length === 0 ? (
            <div className="text-center py-12">
              <AlertTriangle className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No emergency alerts have been broadcast.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {alerts.map((alert) => (
                <div key={alert._id} className={`rounded-xl border p-4 ${severityStyles[alert.severity] || severityStyles.HIGH}`}>
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="badge bg-white/70">{alert.severity}</span>
                        <span className={`badge ${alert.status === 'ACTIVE' ? 'bg-red-600 text-white' : 'bg-gray-200 text-gray-700'}`}>
                          {alert.status}
                        </span>
                      </div>
                      <p className="font-semibold mt-2">{alert.title}</p>
                      <p className="text-sm mt-1">{alert.message}</p>
                      <p className="text-xs mt-2 opacity-75">
                        {alert.createdBy?.name} · {formatDistanceToNow(new Date(alert.createdAt), { addSuffix: true })}
                      </p>
                    </div>
                    {canBroadcast && alert.status === 'ACTIVE' && (
                      <button onClick={() => handleResolve(alert._id)} className="btn-secondary btn-sm whitespace-nowrap">
                        <CheckCircle className="w-4 h-4 mr-1.5" />
                        Mark resolved
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {activeAlerts.length > 0 && !canBroadcast && (
        <p className="text-sm text-gray-500">If you are in danger, follow the school emergency procedure and contact your head teacher.</p>
      )}
    </div>
  );
}
