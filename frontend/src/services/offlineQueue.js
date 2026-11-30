import { attendanceAPI } from './api';

const QUEUE_KEY = 'attendance.offlineQueue.v1';

export const readQueue = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
};

const writeQueue = (items) => {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent('attendance-queue-changed', { detail: { count: items.length } }));
};

export const queueCount = () => readQueue().length;

export const enqueueAttendance = ({ token, action, location, scannedAt }) => {
  const items = readQueue();
  const clientId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  items.push({
    clientId,
    token,
    action: action || 'check-in',
    location: location || null,
    scannedAt: scannedAt || new Date().toISOString(),
    queuedAt: new Date().toISOString(),
  });
  writeQueue(items);
  return items.length;
};

export const clearQueue = () => writeQueue([]);

export const syncOfflineQueue = async () => {
  const items = readQueue();
  if (!items.length) {
    return { synced: 0, pendingReview: 0, rejected: 0, total: 0 };
  }
  const response = await attendanceAPI.syncOffline(items);
  const results = response.data?.data?.results || [];
  const processed = new Set(results.map(r => r.clientId));
  const remaining = items.filter(item => !processed.has(item.clientId));
  writeQueue(remaining);

  if (remaining.length === 0 && 'serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'SYNC_OFFLINE_QUEUE' });
  }

  return {
    total: items.length,
    synced: results.filter(r => r.status === 'SYNCED').length,
    pendingReview: results.filter(r => r.status === 'PENDING_REVIEW').length,
    rejected: results.filter(r => r.status === 'REJECTED').length,
    results,
  };
};

export const registerBackgroundSync = async () => {
  if (!('serviceWorker' in navigator) || !('SyncManager' in window)) return false;
  try {
    const registration = await navigator.serviceWorker.ready;
    await registration.sync.register('sync-offline-attendance');
    return true;
  } catch (error) {
    return false;
  }
};
