import React, { useState, useEffect, useRef, useCallback } from 'react';
import { attendanceAPI, sessionAPI, schoolSettingsAPI } from '../services/api';
import { QrCode, CheckCircle, XCircle, Clock, AlertCircle, Camera, RotateCcw, MapPin, RefreshCw, WifiOff, ShieldCheck, ShieldAlert, UploadCloud, Bell, ArrowLeft } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { getCurrentPosition, distanceMeters } from '../services/geo';
import { enqueueAttendance, syncOfflineQueue, queueCount, registerBackgroundSync } from '../services/offlineQueue';
import InstallApp from '../components/InstallApp';

export default function ScanAttendance() {
  const [scanning, setScanning] = useState(false);
  const [cameraPermission, setCameraPermission] = useState('prompt');
  const [scanResult, setScanResult] = useState(null);
  const [todayAttendance, setTodayAttendance] = useState(null);
  const [sessionInfo, setSessionInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [manualToken, setManualToken] = useState('');
  const [location, setLocation] = useState(null);
  const [locationError, setLocationError] = useState('');
  const [locating, setLocating] = useState(false);
  const [geofence, setGeofence] = useState(null);
  const [online, setOnline] = useState(navigator.onLine);
  const [queueSize, setQueueSize] = useState(queueCount());
  const [syncResult, setSyncResult] = useState(null);
  const [showInstall, setShowInstall] = useState(false);

  const scannerRef = useRef(null);
  const lastScannedToken = useRef(null);
  const handlerRef = useRef(null);

  const fetchTodayAttendance = useCallback(async () => {
    try {
      const [attendanceRes, sessionRes] = await Promise.allSettled([
        attendanceAPI.getToday(),
        sessionAPI.getCurrent(),
      ]);
      if (attendanceRes.status === 'fulfilled') {
        setTodayAttendance(attendanceRes.value.data.data.today || null);
      }
      if (sessionRes.status === 'fulfilled') {
        setSessionInfo(sessionRes.value.data.data || null);
      }
    } catch (error) {
      console.error('Failed to fetch attendance:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTodayAttendance();
  }, [fetchTodayAttendance]);

  useEffect(() => {
    schoolSettingsAPI.getBasic()
      .then((res) => setGeofence(res.data?.data?.settings?.geofence || null))
      .catch(() => {});
  }, []);

  const locate = useCallback(async (silent = false) => {
    setLocating(true);
    try {
      const position = await getCurrentPosition();
      setLocation(position);
      setLocationError('');
      return position;
    } catch (error) {
      if (!silent) setLocationError(error.message);
      return null;
    } finally {
      setLocating(false);
    }
  }, []);

  useEffect(() => {
    locate(true);
  }, [locate]);

  const syncNow = useCallback(async () => {
    if (!navigator.onLine || queueCount() === 0) return;
    try {
      const result = await syncOfflineQueue();
      setQueueSize(queueCount());
      setSyncResult(result);
      if (result.total > 0) await fetchTodayAttendance();
    } catch (error) {
      setSyncResult({ error: error.response?.data?.message || 'Could not sync offline attendance yet.' });
    }
  }, [fetchTodayAttendance]);

  useEffect(() => {
    const handleOnline = async () => {
      setOnline(true);
      await registerBackgroundSync();
      syncNow();
    };
    const handleOffline = () => setOnline(false);
    const handleQueueChange = (event) => setQueueSize(event.detail.count);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('attendance-queue-changed', handleQueueChange);
    if (navigator.onLine) syncNow();
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('attendance-queue-changed', handleQueueChange);
    };
  }, [syncNow]);

  const stopScanner = useCallback(async () => {
    const scanner = scannerRef.current;
    if (!scanner) return;
    scannerRef.current = null;
    try {
      await scanner.stop();
      scanner.clear();
    } catch (error) {
      console.error('Failed to stop scanner:', error);
    }
    setScanning(false);
  }, []);

  const startScanner = useCallback(async () => {
    if (scannerRef.current) return;
    const element = document.getElementById('qr-reader');
    if (!element) return;
    try {
      const scanner = new Html5Qrcode('qr-reader');
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 }, aspectRatio: 1.0 },
        (decodedText) => handlerRef.current?.(decodedText),
        () => {}
      );
      setScanning(true);
    } catch (error) {
      console.error('Failed to start scanner:', error);
      scannerRef.current = null;
      setCameraPermission('denied');
    }
  }, []);

  const processQRCode = useCallback(async (token) => {
    setSubmitting(true);
    setScanResult(null);
    let success = false;
    let coords = location;

    if (!coords) {
      coords = await locate();
      if (!coords) {
        setSubmitting(false);
        setScanResult({ success: false, message: 'Location is required for attendance. Allow location access and retry.' });
        return;
      }
    }

    const action = todayAttendance?.checkIn && !todayAttendance?.checkOut ? 'check-out' : 'check-in';
    const queueLocally = () => {
      const count = enqueueAttendance({ token, action, location: coords });
      setQueueSize(count);
      success = true;
      setScanResult({
        success: true,
        message: `You are offline. Attendance was saved on this device (${count} queued) and will sync when you reconnect.`,
      });
    };

    try {
      if (!navigator.onLine) {
        queueLocally();
      } else {
        const response = await attendanceAPI.scan(token, coords);
        const data = response.data.data || {};
        const distance = data.verification?.distanceMeters;
        success = true;
        setScanResult({
          success: true,
          message: `${data.message || (data.action === 'check-out' ? 'Check-out recorded successfully!' : 'Check-in recorded successfully!')}${distance != null ? ` Verified ${distance} m from school.` : ''}`,
        });
        await fetchTodayAttendance();
      }
    } catch (error) {
      if (!error.response) {
        queueLocally();
      } else {
        setScanResult({
          success: false,
          message: error.response?.data?.message || 'Failed to process attendance. Please try again.',
        });
      }
    } finally {
      setSubmitting(false);
      setTimeout(() => {
        setScanResult(null);
        if (cameraPermission === 'granted') {
          startScanner();
        }
      }, success ? 4000 : 2500);
    }
  }, [cameraPermission, fetchTodayAttendance, startScanner, location, locate, todayAttendance]);

  const handleDecoded = useCallback(async (decodedText) => {
    if (lastScannedToken.current === decodedText) return;
    lastScannedToken.current = decodedText;
    setTimeout(() => { lastScannedToken.current = null; }, 2000);
    await stopScanner();
    await processQRCode(decodedText);
  }, [processQRCode, stopScanner]);

  handlerRef.current = handleDecoded;

  useEffect(() => {
    if (cameraPermission === 'granted' && !scannerRef.current) {
      startScanner();
    }
  }, [cameraPermission, startScanner]);

  useEffect(() => () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (scanner) {
      scanner.stop().catch(() => {});
    }
  }, []);

  const requestCameraPermission = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      stream.getTracks().forEach(track => track.stop());
      setCameraPermission('granted');
    } catch (error) {
      console.error('Camera permission denied:', error);
      setCameraPermission('denied');
    }
  };

  const handleManualEntry = async (e) => {
    e.preventDefault();
    const token = manualToken.trim();
    if (!token) return;
    setManualToken('');
    await processQRCode(token);
  };

  const getStatusConfig = () => {
    if (!todayAttendance) return { label: 'Not Checked In', icon: Clock, color: 'text-gray-500', bg: 'bg-gray-100' };
    if (todayAttendance.checkIn && !todayAttendance.checkOut) {
      return { label: 'Checked In', icon: CheckCircle, color: 'text-secondary-600', bg: 'bg-secondary-100' };
    }
    if (todayAttendance.checkIn && todayAttendance.checkOut) {
      return { label: 'Completed', icon: CheckCircle, color: 'text-primary-600', bg: 'bg-primary-100' };
    }
    if (todayAttendance.status === 'ON_LEAVE') {
      return { label: 'On Leave', icon: AlertCircle, color: 'text-blue-600', bg: 'bg-blue-100' };
    }
    return { label: 'Not Checked In', icon: Clock, color: 'text-gray-500', bg: 'bg-gray-100' };
  };

  const statusConfig = getStatusConfig();
  const StatusIcon = statusConfig.icon;
  const distance = location && geofence
    ? distanceMeters(location.latitude, location.longitude, geofence.latitude, geofence.longitude)
    : null;
  const withinZone = geofence?.enabled === false || (distance != null && distance <= geofence.radiusMeters);
  const actionLabel = todayAttendance?.checkIn && !todayAttendance?.checkOut ? 'Check Out' : 'Check In';

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 sticky top-0 z-20">
        <div className="px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <ArrowLeft className="w-5 h-5 text-gray-500" />
              <div>
                <h1 className="text-lg font-bold text-gray-900">Scan Attendance</h1>
                <p className="text-xs text-gray-500">Scan the school QR code to record your attendance</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className={`w-2 h-2 rounded-full ${scanning ? 'bg-secondary-500 animate-pulse' : 'bg-gray-300'}`} />
              <span className="text-gray-600 font-medium">{scanning ? 'Scanner Active' : 'Scanner Inactive'}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 py-6">
        {/* Install App (mobile) */}
        <div className="sm:hidden mb-4">
          <InstallApp compact />
        </div>

        {/* Today's Status */}
        <div className="mb-6">
          <div className={`card p-5 ${statusConfig.bg}`}>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-white/50 flex items-center justify-center flex-shrink-0">
                <StatusIcon className={`w-7 h-7 ${statusConfig.color}`} />
              </div>
              <div className="flex-1">
                <p className="text-sm text-gray-500 uppercase tracking-wide font-semibold">Today's Status</p>
                <p className="text-xl font-bold text-gray-900">{statusConfig.label}</p>
                {todayAttendance?.checkIn && (
                  <div className="mt-2 text-sm">
                    <span className="text-gray-500">Check-in:</span> <span className="font-medium text-gray-900 ml-1">{todayAttendance.checkIn}</span>
                  </div>
                )}
                {todayAttendance?.checkOut && (
                  <div className="mt-1 text-sm">
                    <span className="text-gray-500">Check-out:</span> <span className="font-medium text-gray-900 ml-1">{todayAttendance.checkOut}</span>
                  </div>
                )}
              </div>
              <div className="text-right">
                <button
                  onClick={requestCameraPermission}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${
                    scanning
                      ? 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      : 'bg-primary-900 text-white hover:bg-primary-800 shadow-lg shadow-primary-900/25'
                  } disabled=${scanning ? 'true' : ''}
                `}
                  disabled={scanning}
                >
                  {scanning ? <Clock className="w-4 h-4 animate-spin" /> : <QrCode className="w-4 h-4" />}
                  {actionLabel}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Online / Offline Status */}
        <div className="mb-6 space-y-3">
          {!online && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
              <WifiOff className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-amber-800">You are offline</p>
                <p className="text-sm text-amber-700">Scans are saved on this device and verified when you reconnect.</p>
              </div>
            </div>
          )}
          {queueSize > 0 && (
            <div className="p-4 rounded-xl bg-primary-50 border border-primary-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <UploadCloud className="w-5 h-5 text-primary-600" />
                <p className="text-sm text-primary-800">{queueSize} attendance record(s) waiting to sync</p>
              </div>
              <button type="button" onClick={syncNow} className="btn-secondary btn-sm" disabled={!online}>Sync now</button>
            </div>
          )}
          {syncResult && syncResult.total > 0 && (
            <div className="p-4 rounded-xl bg-secondary-50 border border-secondary-200 text-sm text-secondary-800">
              Sync complete: {syncResult.synced} verified, {syncResult.pendingReview} pending review.
            </div>
          )}
          {syncResult?.error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">{syncResult.error}</div>
          )}
        </div>

        {/* School Zone Verification */}
        <div className="mb-6 card overflow-hidden">
          <div className="card-body">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${withinZone ? 'bg-secondary-100' : 'bg-amber-100'}`}>
                  {withinZone ? (
                    <ShieldCheck className="w-5 h-5 text-secondary-600" />
                  ) : (
                    <ShieldAlert className="w-5 h-5 text-amber-600" />
                  )}
                </div>
                <div>
                  <p className="font-medium text-gray-900">School-zone Verification</p>
                  {geofence?.enabled === false ? (
                    <p className="text-sm text-gray-500">GPS verification is disabled by the administrator.</p>
                  ) : location ? (
                    <>
                      <p className="text-sm text-gray-600">
                        {distance != null ? `${distance} m from ${geofence?.label || 'school'}` : 'Location acquired'}
                        {geofence ? ` · allowed ${geofence.radiusMeters} m` : ''}
                      </p>
                      <p className="text-xs text-gray-400 mt-1">Accuracy ±{Math.round(location.accuracy || 0)} m</p>
                    </>
                  ) : (
                    <p className="text-sm text-gray-500">
                      {locating ? 'Getting your location...' : locationError || 'Location not available yet.'}
                    </p>
                  )}
                </div>
              </div>
              <button type="button" onClick={() => locate()} className="btn-secondary btn-sm" disabled={locating}>
                <RefreshCw className={`w-3.5 h-3.5 mr-1 ${locating ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>
        </div>

        {/* Scan Result */}
        {scanResult && (
          <div className={`mb-6 p-4 rounded-xl ${scanResult.success ? 'bg-secondary-50 border border-secondary-200' : 'bg-red-50 border border-red-200'}`} role="alert">
            <div className="flex items-center gap-3">
              {scanResult.success ? (
                <CheckCircle className="w-6 h-6 text-secondary-600 flex-shrink-0" />
              ) : (
                <XCircle className="w-6 h-6 text-red-600 flex-shrink-0" />
              )}
              <div>
                <p className="font-medium">{scanResult.success ? 'Success' : 'Error'}</p>
                <p className="text-sm text-gray-600">{scanResult.message}</p>
              </div>
            </div>
          </div>
        )}

        {submitting && (
          <div className="mb-6 p-4 rounded-xl bg-primary-50 border border-primary-100 text-primary-700 text-sm flex items-center gap-2">
            <Clock className="w-4 h-4 animate-spin" />
            Verifying code…
          </div>
        )}

        {/* Scanner Area */}
        <div className="card overflow-hidden shadow-lg">
          {cameraPermission === 'denied' ? (
            <div className="p-8 text-center">
              <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
                <Camera className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">Camera Access Required</h3>
              <p className="text-gray-500 mb-6">Enable camera permissions in your browser to scan QR codes, or enter the session token below.</p>
              <button onClick={requestCameraPermission} className="btn-primary">
                <RotateCcw className="w-4 h-4 mr-2" />
                Retry Camera Access
              </button>
            </div>
          ) : cameraPermission === 'prompt' ? (
            <div className="p-8 text-center">
              <div className="w-16 h-16 mx-auto mb-4 bg-primary-100 rounded-full flex items-center justify-center">
                <QrCode className="w-8 h-8 text-primary-600" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">Scan QR Code</h3>
              <p className="text-gray-500 mb-6">Point your camera at the QR code displayed by your headteacher</p>
              <button onClick={requestCameraPermission} className="btn-primary">
                <Camera className="w-4 h-4 mr-2" />
                Start Scanning
              </button>
            </div>
          ) : (
            <div className="relative aspect-square bg-black overflow-hidden">
              <div id="qr-reader" className="w-full h-full" />
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="relative w-[260px] h-[260px]">
                  <div className="absolute -top-4 -left-4 w-8 h-8 border-4 border-primary-500 rounded-tl-lg" />
                  <div className="absolute -top-4 -right-4 w-8 h-8 border-4 border-primary-500 rounded-tr-lg" />
                  <div className="absolute -bottom-4 -left-4 w-8 h-8 border-4 border-primary-500 rounded-bl-lg" />
                  <div className="absolute -bottom-4 -right-4 w-8 h-8 border-4 border-primary-500 rounded-br-lg" />
                  <div className="absolute left-0 right-0 top-1/2 h-0.5 bg-primary-500 animate-pulse" />
                </div>
              </div>
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 text-white/90">
                <div className="w-2 h-2 bg-secondary-400 rounded-full animate-pulse" />
                <span className="text-sm font-medium">{scanning ? 'Scanning…' : 'Starting camera…'}</span>
              </div>
            </div>
          )}

          {/* Manual Entry Fallback */}
          <div className="p-5 border-t border-gray-100 bg-gray-50">
            <p className="text-sm text-gray-500 text-center mb-4">Having trouble scanning? Enter the session token manually</p>
            <form onSubmit={handleManualEntry} className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                  placeholder="Enter QR token"
                  className="input flex-1"
                  disabled={submitting}
                  maxLength={128}
                />
                <button
                  type="submit"
                  className="btn-primary whitespace-nowrap px-6"
                  disabled={submitting || !manualToken.trim()}
                >
                  Submit
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Session Info */}
        {sessionInfo && (
          <div className="mt-6 card overflow-hidden">
            <div className="card-header">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-primary-600" />
                Session Schedule
              </h3>
            </div>
            <div className="card-body space-y-3">
              {['morning', 'afternoon'].map((key) => {
                const session = sessionInfo[key];
                if (!session) return null;
                return (
                  <div key={key} className={`flex items-center justify-between p-3 rounded-xl ${session.active ? 'bg-primary-50 border border-primary-100' : 'bg-gray-50 border border-gray-100'}`}>
                    <div className="flex items-center gap-3">
                      <div className={`w-2 h-2 rounded-full ${session.active ? 'bg-primary-500' : 'bg-gray-300'}`} />
                      <span className="font-medium capitalize">{key} Session</span>
                    </div>
                    <span className="text-sm text-gray-500 font-mono">
                      {session.startTime} - {session.endTime}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Instructions */}
        <div className="mt-6 card bg-primary-50 border-primary-100 overflow-hidden">
          <div className="card-body">
            <h4 className="font-semibold text-primary-900 mb-2 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-primary-600" />
              Important Notes
            </h4>
            <ul className="text-sm text-primary-800 space-y-2">
              <li className="flex items-start gap-2">
                <span className="flex-shrink-0 mt-1.5 text-xs font-bold text-primary-600">•</span>
                QR codes refresh every 10 seconds — only scan the currently displayed code
              </li>
              <li className="flex items-start gap-2">
                <span className="flex-shrink-0 mt-1.5 text-xs font-bold text-primary-600">•</span>
                The same QR code is used for both check-in and check-out
              </li>
              <li className="flex items-start gap-2">
                <span className="flex-shrink-0 mt-1.5 text-xs font-bold text-primary-600">•</span>
                Make sure you're within school premises for location verification
              </li>
              <li className="flex items-start gap-2">
                <span className="flex-shrink-0 mt-1.5 text-xs font-bold text-primary-600">•</span>
                Check in before the grace period ends to avoid being marked late
              </li>
            </ul>
          </div>
        </div>
      </main>
    </div>
  );
}
