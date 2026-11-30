import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { sessionAPI } from '../services/api';
import { QrCode, Play, Square, Clock, RefreshCw, Users, ShieldCheck, BellRing } from 'lucide-react';
import toast from 'react-hot-toast';

export default function LiveQrPanel() {
  const [session, setSession] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await sessionAPI.getCurrent();
      setSession(response.data.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load the attendance session');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const poll = setInterval(load, 1500);
    const tick = setInterval(() => setNow(Date.now()), 250);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [load]);

  const changeSession = async (action, type) => {
    setBusy(true);
    try {
      if (action === 'start') {
        await sessionAPI.start(type);
        toast.success(`${type === 'MORNING' ? 'Morning' : 'Afternoon'} session started`);
      } else if (action === 'stop') {
        if (!window.confirm('Close this session? Teachers without a check-in will be marked absent.')) {
          setBusy(false);
          return;
        }
        await sessionAPI.stop();
        toast.success('Session closed and absences finalized');
      } else {
        const response = await sessionAPI.remind();
        toast.success(response.data.message || 'Reminder sent');
      }
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Session action failed');
    } finally {
      setBusy(false);
    }
  };

  const secondsLeft = session?.expiresAt
    ? Math.max(0, Math.ceil((new Date(session.expiresAt).getTime() - now) / 1000))
    : 0;
  const progress = Math.min(100, (secondsLeft / 10) * 100);

  const qrCode = useMemo(() => (
    <QRCodeSVG
      value={session?.token || ''}
      size={200}
      level="H"
      marginSize={2}
      bgColor="#ffffff"
      fgColor="#0f172a"
      title="Live attendance QR code"
    />
  ), [session?.token]);

  if (loading && !session) {
    return (
      <div className="card">
        <div className="card-body h-64 flex items-center justify-center">
          <div className="animate-spin rounded-full h-10 w-10 border-4 border-primary-600 border-t-transparent" />
        </div>
      </div>
    );
  }

  return (
    <div className="card overflow-hidden shadow-sm border border-gray-100">
      <div className="card-header flex items-center justify-between gap-3 px-6 py-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <QrCode className="w-5 h-5 text-primary-600" />
            Live Attendance QR
          </h3>
          <p className="text-sm text-gray-500 mt-0.5">
            A new secure token is issued by the server every 10 seconds.
          </p>
        </div>
        <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold ${
          session?.active ? 'bg-secondary-100 text-secondary-800' : 'bg-gray-100 text-gray-600'
        }`}>
          <span className={`w-2 h-2 rounded-full ${session?.active ? 'bg-secondary-500 animate-pulse' : 'bg-gray-400'}`} />
          {session?.active ? `${session.type === 'MORNING' ? 'Morning' : 'Afternoon'} LIVE` : 'INACTIVE'}
        </span>
      </div>

      <div className="card-body p-6">
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">{error}</div>
        )}

        {session?.active ? (
          <div className="flex flex-col items-center">
            <div className="relative p-4 bg-white rounded-3xl border-2 border-primary-100 shadow-sm mb-4">
              {qrCode}
              <div className="absolute inset-x-4 bottom-2 flex justify-center">
                <span className="px-2.5 py-0.5 rounded-full bg-primary-900 text-white text-[10px] font-semibold tracking-wide uppercase">
                  Refreshes in {secondsLeft}s
                </span>
              </div>
            </div>

            <div className="w-full max-w-xs mb-4">
              <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden mb-2">
                <div
                  className="h-full bg-primary-600 transition-all duration-300 ease-linear"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-[10px] text-gray-400 text-center uppercase tracking-wide">
                Token expires and rotates automatically
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 w-full mb-4">
              <div className="rounded-xl bg-primary-50 border border-primary-100 p-3 text-center">
                <Users className="w-4 h-4 mx-auto text-primary-600" />
                <p className="text-lg font-bold text-gray-900 mt-1">{session.checkIns?.length || 0}</p>
                <p className="text-[10px] text-gray-500 uppercase tracking-wide">Checked in</p>
              </div>
              <div className="rounded-xl bg-secondary-50 border border-secondary-100 p-3 text-center">
                <Clock className="w-4 h-4 mx-auto text-secondary-600" />
                <p className="text-lg font-bold text-gray-900 mt-1">
                  {session.startedAt ? new Date(session.startedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : '--:--'}
                </p>
                <p className="text-[10px] text-gray-500 uppercase tracking-wide">Started</p>
              </div>
              <div className="rounded-xl bg-gray-50 border border-gray-100 p-3 text-center">
                <RefreshCw className="w-4 h-4 mx-auto text-primary-600" />
                <p className="text-lg font-bold text-gray-900 mt-1">10s</p>
                <p className="text-[10px] text-gray-500 uppercase tracking-wide">Rotation</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 w-full mb-4">
              <button
                type="button"
                onClick={() => changeSession('remind')}
                disabled={busy}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
              >
                <BellRing className="w-4 h-4" />
                Remind missing
              </button>
              <button
                type="button"
                onClick={() => changeSession('stop')}
                disabled={busy}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-700 disabled:opacity-60"
              >
                <Square className="w-4 h-4" />
                Close session
              </button>
            </div>

            {session.checkIns?.length > 0 && (
              <div className="w-full mb-4">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Latest check-ins</p>
                <ul className="space-y-1 max-h-32 overflow-y-auto pr-1">
                  {[...session.checkIns].reverse().slice(0, 5).map((entry) => (
                    <li key={entry._id} className="flex items-center justify-between text-sm py-1.5 border-b border-gray-50 last:border-0">
                      <span className="text-gray-800 truncate">{entry.teacher?.fullName || 'Teacher'}</span>
                      <span className="flex items-center gap-2 flex-shrink-0">
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          entry.status === 'LATE' ? 'bg-amber-100 text-amber-800' : 'bg-secondary-100 text-secondary-800'
                        }`}>{entry.action || entry.status}</span>
                        <span className="text-xs text-gray-500 font-mono">{entry.time}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <div className="py-6 text-center">
            <div className="flex items-center justify-center gap-3 p-4 rounded-xl bg-primary-50 border border-primary-100 mb-6">
              <QrCode className="w-10 h-10 text-primary-600 flex-shrink-0" />
              <div className="text-left">
                <h4 className="font-semibold text-gray-900">No live session</h4>
                <p className="text-sm text-gray-600 mt-1">
                  Start a session to display a rotating QR code.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => changeSession('start', 'MORNING')}
                disabled={busy}
                className="flex items-center gap-3 p-4 rounded-xl border border-gray-200 hover:border-primary-300 hover:bg-primary-50 transition-colors text-left disabled:opacity-60"
              >
                <div className="w-10 h-10 rounded-xl bg-accent-100 flex items-center justify-center">
                  <Play className="w-5 h-5 text-accent-700" />
                </div>
                <div className="text-left">
                  <p className="font-semibold text-gray-900">Start Morning</p>
                  <p className="text-xs text-gray-500">
                    {session?.morning?.startTime} – {session?.morning?.endTime}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => changeSession('start', 'AFTERNOON')}
                disabled={busy}
                className="flex items-center gap-3 p-4 rounded-xl border border-gray-200 hover:border-primary-300 hover:bg-primary-50 transition-colors text-left disabled:opacity-60"
              >
                <div className="w-10 h-10 rounded-xl bg-accent-100 flex items-center justify-center">
                  <Play className="w-5 h-5 text-accent-700" />
                </div>
                <div className="text-left">
                  <p className="font-semibold text-gray-900">Start Afternoon</p>
                  <p className="text-xs text-gray-500">
                    {session?.afternoon?.startTime} – {session?.afternoon?.endTime}
                  </p>
                </div>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
