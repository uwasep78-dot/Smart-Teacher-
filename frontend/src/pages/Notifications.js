import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { notificationAPI } from '../services/api';
import {
  Bell, CheckCircle, XCircle, Clock, Shield, GraduationCap,
  AlertCircle, ChevronLeft, ChevronRight, Trash2, Check, Mail,
  User, Calendar,
} from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';

const NOTIFICATION_TYPES = {
  ATTENDANCE_CHECK_IN: { icon: CheckCircle, color: 'text-secondary-600', bg: 'bg-secondary-100', label: 'Check-in' },
  ATTENDANCE_CHECK_OUT: { icon: Clock, color: 'text-primary-600', bg: 'bg-primary-100', label: 'Check-out' },
  LATE_ARRIVAL: { icon: AlertCircle, color: 'text-amber-600', bg: 'bg-amber-100', label: 'Late Arrival' },
  ACCOUNT_APPROVED: { icon: Shield, color: 'text-secondary-600', bg: 'bg-secondary-100', label: 'Account Approved' },
  ACCOUNT_REJECTED: { icon: XCircle, color: 'text-red-600', bg: 'bg-red-100', label: 'Account Rejected' },
  LEAVE_APPROVED: { icon: CheckCircle, color: 'text-secondary-600', bg: 'bg-secondary-100', label: 'Leave Approved' },
  LEAVE_REJECTED: { icon: XCircle, color: 'text-red-600', bg: 'bg-red-100', label: 'Leave Rejected' },
  SESSION_STARTED: { icon: GraduationCap, color: 'text-primary-600', bg: 'bg-primary-100', label: 'Session Started' },
  SESSION_ENDED: { icon: Clock, color: 'text-gray-600', bg: 'bg-gray-100', label: 'Session Ended' },
  GENERAL: { icon: Bell, color: 'text-gray-600', bg: 'bg-gray-100', label: 'General' },
};

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [filter, setFilter] = useState('all');
  const [unreadCount, setUnreadCount] = useState(0);
  const [actionId, setActionId] = useState(null);

  const fetchNotifications = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const params = { page: pagination.page, limit: pagination.limit };
      if (filter === 'unread') params.isRead = false;
      if (filter === 'read') params.isRead = true;

      const response = await notificationAPI.getAll(params);
      const data = response.data.data || {};
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
      setPagination(prev => ({
        ...prev,
        total: data.pagination?.totalItems ?? 0,
        totalPages: Math.max(1, data.pagination?.totalPages ?? 1),
      }));
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
      setNotifications([]);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [pagination.page, pagination.limit, filter]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleFilterChange = (value) => {
    setFilter(value);
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handlePageChange = (page) => {
    setPagination(prev => ({ ...prev, page }));
  };

  const markAsRead = async (notificationId) => {
    setActionId(notificationId);
    try {
      await notificationAPI.markRead(notificationId);
      setNotifications(prev => prev.map(n =>
        n._id === notificationId ? { ...n, isRead: true, readAt: new Date().toISOString() } : n
      ));
      setUnreadCount(prev => Math.max(0, prev - 1));
      if (filter !== 'all') {
        await fetchNotifications(true);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to mark notification as read');
    } finally {
      setActionId(null);
    }
  };

  const markAllAsRead = async () => {
    setActionId('all');
    try {
      await notificationAPI.markAllRead();
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true, readAt: n.readAt || new Date().toISOString() })));
      setUnreadCount(0);
      if (filter !== 'all') {
        await fetchNotifications(true);
      }
      toast.success('All notifications marked as read');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to mark notifications as read');
    } finally {
      setActionId(null);
    }
  };

  const deleteNotification = async (notification) => {
    if (!notification.isRead) {
      toast.error('Read the notification before deleting it');
      return;
    }
    if (!window.confirm('Delete this notification?')) return;

    setActionId(notification._id);
    try {
      await notificationAPI.delete(notification._id);
      if (notifications.length === 1 && pagination.page > 1) {
        setPagination(prev => ({ ...prev, page: prev.page - 1 }));
      } else {
        await fetchNotifications(true);
      }
      toast.success('Notification deleted');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete notification');
    } finally {
      setActionId(null);
    }
  };

  const deleteReadNotifications = async () => {
    if (!window.confirm('Delete all read notifications?')) return;

    setActionId('read');
    try {
      const response = await notificationAPI.deleteRead();
      const deleted = response.data.data?.deletedCount || 0;
      if (pagination.page === 1) {
        await fetchNotifications(true);
      }
      setPagination(prev => ({ ...prev, page: 1 }));
      toast.success(`${deleted} read notification${deleted === 1 ? '' : 's'} deleted`);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete read notifications');
    } finally {
      setActionId(null);
    }
  };

  const getTypeConfig = (type) => {
    return NOTIFICATION_TYPES[type] || NOTIFICATION_TYPES.GENERAL;
  };

  const readCount = Math.max(0, pagination.total - unreadCount);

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
          <h1 className="page-title">Notifications</h1>
          <p className="page-subtitle">Stay updated with your attendance and account activities</p>
        </div>
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button onClick={markAllAsRead} className="btn-secondary flex items-center gap-2 px-5 py-2.5 text-sm font-medium" disabled={actionId === 'all'}>
              <Check className="w-4 h-4" />
              Mark All Read
            </button>
          )}
          {readCount > 0 && (
            <button onClick={deleteReadNotifications} className="btn-danger flex items-center gap-2 px-5 py-2.5 text-sm font-medium" disabled={actionId === 'read'}>
              <Trash2 className="w-4 h-4" />
              Delete Read
            </button>
          )}
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-5 border-l-4 border-l-primary-500">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Total</p>
          <p className="text-2xl font-bold text-gray-900">{pagination.total}</p>
        </div>
        <div className="card p-5 border-l-4 border-l-amber-500">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Unread</p>
          <p className="text-2xl font-bold text-amber-700">{unreadCount}</p>
        </div>
        <div className="card p-5 border-l-4 border-l-secondary-500">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Read</p>
          <p className="text-2xl font-bold text-secondary-700">{readCount}</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="card overflow-hidden">
        <div className="card-body p-0">
          <div className="border-b border-gray-100">
            <nav className="flex -mb-px" role="tablist">
              {[
                { value: 'all', label: 'All', count: pagination.total },
                { value: 'unread', label: 'Unread', count: unreadCount },
                { value: 'read', label: 'Read', count: readCount },
              ].map(tab => (
                <button
                  key={tab.value}
                  role="tab"
                  aria-selected={filter === tab.value}
                  onClick={() => handleFilterChange(tab.value)}
                  className={`px-6 py-4 border-b-2 font-medium text-sm transition-colors ${
                    filter === tab.value
                      ? 'border-primary-600 text-primary-700'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {tab.label}
                  <span className={`ml-3 px-2 py-0.5 rounded-full text-xs font-semibold ${
                    filter === tab.value
                      ? 'bg-primary-100 text-primary-700'
                      : 'bg-gray-100 text-gray-600'
                  }`}>{tab.count}</span>
                </button>
              ))}
            </nav>
          </div>

          {/* Notifications List */}
          <div className="divide-y divide-gray-100">
            {notifications.length > 0 ? (
              notifications.map((notification) => {
                const typeConfig = getTypeConfig(notification.type);
                const Icon = typeConfig.icon;
                const busy = actionId === notification._id;

                return (
                  <div
                    key={notification._id}
                    className={`p-5 hover:bg-gray-50 transition-colors border-l-4 ${
                      !notification.isRead ? 'border-primary-500 bg-primary-50/50' : 'border-transparent'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${typeConfig.bg}`}>
                        <Icon className={`w-5 h-5 ${typeConfig.color}`} />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <h4 className={`font-medium text-gray-900 ${!notification.isRead ? 'font-semibold' : ''}`}>
                              {notification.title}
                            </h4>
                            <p className="text-sm text-gray-600 mt-1">{notification.message}</p>
                          </div>

                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className="text-xs text-gray-400 whitespace-nowrap">
                              {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                            </span>
                            {!notification.isRead ? (
                              <button
                                onClick={() => markAsRead(notification._id)}
                                disabled={busy}
                                className="p-1.5 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors disabled:opacity-50"
                                aria-label="Mark as read"
                                title="Mark as read"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                            ) : (
                              <button
                                onClick={() => deleteNotification(notification)}
                                disabled={busy}
                                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                                aria-label="Delete notification"
                                title="Delete notification"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-4 mt-2">
                          <span className="text-xs text-gray-400">
                            {format(new Date(notification.createdAt), "MMMM d, yyyy 'at' h:mm a")}
                          </span>
                          {notification.relatedEntity && (
                            <span className="text-xs text-gray-400">
                              • {notification.relatedEntity.entityType}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-center py-16">
                <Bell className="w-16 h-16 text-gray-300 mx-auto mb-6" />
                <h3 className="text-lg font-medium text-gray-900 mb-1">No notifications</h3>
                <p className="text-gray-500">{filter === 'unread' ? 'All caught up!' : 'No notifications found'}</p>
              </div>
            )}

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between">
                <p className="text-sm text-gray-500">
                  Showing {((pagination.page - 1) * pagination.limit) + 1} to{' '}
                  {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} notifications
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handlePageChange(pagination.page - 1)}
                    disabled={pagination.page === 1}
                    className="btn btn-sm border border-gray-300 px-3 py-2 flex items-center gap-1"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handlePageChange(pagination.page + 1)}
                    disabled={pagination.page >= pagination.totalPages}
                    className="btn btn-sm border border-gray-300 px-3 py-2 flex items-center gap-1"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
