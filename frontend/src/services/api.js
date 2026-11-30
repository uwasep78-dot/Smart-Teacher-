import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      try {
        const refreshToken = localStorage.getItem('refreshToken');
        if (refreshToken) {
          const response = await axios.post(`${API_BASE_URL}/auth/refresh`, { refreshToken });
          const { accessToken, refreshToken: newRefreshToken } = response.data.data;
          
          localStorage.setItem('accessToken', accessToken);
          localStorage.setItem('refreshToken', newRefreshToken);
          
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }
    
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  refreshToken: (refreshToken) => api.post('/auth/refresh', { refreshToken }),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (token, password) => api.post('/auth/reset-password', { token, password }),
  getMe: () => api.get('/auth/me'),
  updateProfile: (data) => api.put('/auth/profile', data),
  changePassword: (data) => api.put('/auth/change-password', data),
};

export const teacherAPI = {
  getAll: (params) => api.get('/teachers', { params }),
  getById: (id) => api.get(`/teachers/${id}`),
  getStats: () => api.get('/teachers/stats'),
  create: (data) => api.post('/teachers', data),
  approve: (id) => api.put(`/teachers/${id}/approve`),
  reject: (id, reason) => api.put(`/teachers/${id}/reject`, { reason }),
  suspend: (id) => api.put(`/teachers/${id}/suspend`),
  reactivate: (id) => api.put(`/teachers/${id}/reactivate`),
  update: (id, data) => api.put(`/teachers/${id}`, data),
  delete: (id) => api.delete(`/teachers/${id}`),
  resetPassword: (id, password) => api.put(`/teachers/${id}/reset-password`, { newPassword: password }),
};

export const attendanceAPI = {
  getAll: (params) => api.get('/attendance/records', { params }),
  getToday: () => api.get('/attendance/today'),
  scan: (token, location) => api.post('/attendance/scan', { token, location }),
  syncOffline: (items) => api.post('/attendance/offline-sync', { items }),
};

export const sessionAPI = {
  getCurrent: () => api.get('/sessions/current'),
  start: (type) => api.post('/sessions/start', { type }),
  stop: () => api.post('/sessions/stop'),
  remind: () => api.post('/sessions/remind'),
};

export const leaveAPI = {
  getAll: (params) => api.get('/leave-requests', { params }),
  create: (data) => api.post('/leave-requests', data),
  updateStatus: (id, data) => api.patch(`/leave-requests/${id}`, data),
  getDocument: (id) => api.get(`/leave-requests/${id}/document`, { responseType: 'blob' }),
  remindPending: () => api.post('/leave-requests/remind-pending'),
};

export const performanceAPI = {
  get: (params) => api.get('/performance', { params }),
};

export const reportAPI = {
  get: (params) => api.get('/reports', { params }),
};

export const emergencyAPI = {
  getAll: () => api.get('/emergency-alerts'),
  create: (data) => api.post('/emergency-alerts', data),
  resolve: (id) => api.patch(`/emergency-alerts/${id}/resolve`),
};

export const fraudAPI = {
  getAlerts: () => api.get('/fraud-alerts'),
};

export const staffIdAPI = {
  getMine: () => api.get('/staff-id/me'),
  getForTeacher: (id) => api.get(`/staff-id/${id}`),
  verify: (token) => api.get('/staff-id/verify', { params: { token } }),
};

export const notificationAPI = {
  getAll: (params) => api.get('/notifications', { params }),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
  delete: (id) => api.delete(`/notifications/${id}`),
  deleteRead: () => api.delete('/notifications/read'),
  remindForgottenCheckIn: (params) => api.post('/notifications/remind-forgotten-checkin', null, { params }),
  getPreferences: () => api.get('/notifications/preferences'),
  updatePreferences: (data) => api.patch('/notifications/preferences', data),
};

export const departmentAPI = {
  getAll: (params) => api.get('/departments', { params }),
  getById: (id) => api.get(`/departments/${id}`),
  create: (data) => api.post('/departments', data),
  update: (id, data) => api.put(`/departments/${id}`, data),
  delete: (id) => api.delete(`/departments/${id}`),
};

export const schoolSettingsAPI = {
  get: () => api.get('/school-settings'),
  getBasic: () => api.get('/school-settings/basic'),
  update: (data) => api.put('/school-settings', data),
};

export const assistantAPI = {
  query: (q) => api.get('/assistant/query', { params: { q } }),
};

export default api;