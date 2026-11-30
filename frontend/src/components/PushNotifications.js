import React, { useEffect, useRef, useState } from 'react';
import { notificationAPI } from '../services/api';
import { BellRing } from 'lucide-react';

const LAST_SEEN_KEY = 'attendance.lastSeenNotificationId';

export default function PushNotifications() {
  const supported = typeof window !== 'undefined' && 'Notification' in window;
  const [permission, setPermission] = useState(supported ? Notification.permission : 'unsupported');
  const lastSeenRef = useRef(localStorage.getItem(LAST_SEEN_KEY));

  useEffect(() => {
    if (!supported) return undefined;

    const showThroughServiceWorker = async (notification) => {
      try {
        if (navigator.serviceWorker?.controller) {
          const registration = await navigator.serviceWorker.ready;
          await registration.showNotification(notification.title, {
            body: notification.message,
            icon: '/icons/icon-192.png',
            badge: '/icons/favicon-32x32.png',
            tag: notification._id,
            data: { url: '/notifications' },
          });
          return;
        }
        new Notification(notification.title, { body: notification.message, icon: '/icons/icon-192.png' });
      } catch (error) { /* notifications unavailable */ }
    };

    const poll = async () => {
      try {
        const response = await notificationAPI.getAll({ limit: 10 });
        const items = response.data?.data?.notifications || [];
        if (!items.length) return;
        const latest = items[0];
        if (!lastSeenRef.current) {
          lastSeenRef.current = latest._id;
          localStorage.setItem(LAST_SEEN_KEY, latest._id);
          return;
        }
        if (latest._id === lastSeenRef.current) return;

        const fresh = [];
        for (const item of items) {
          if (item._id === lastSeenRef.current) break;
          fresh.push(item);
        }
        lastSeenRef.current = latest._id;
        localStorage.setItem(LAST_SEEN_KEY, latest._id);

        if (Notification.permission === 'granted') {
          fresh.slice(0, 3).reverse().forEach(showThroughServiceWorker);
        }
      } catch (error) { /* offline or unauthenticated */ }
    };

    poll();
    const interval = setInterval(poll, 45000);
    return () => clearInterval(interval);
  }, [supported]);

  if (!supported || permission !== 'default') return null;

  const requestPermission = async () => {
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
    } catch (error) { /* noop */ }
  };

  return (
    <button
      type="button"
      onClick={requestPermission}
      className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
    >
      <BellRing className="w-5 h-5" />
      <span className="text-sm">Enable notifications</span>
    </button>
  );
}
