import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { useInstall } from './context/InstallContext';
import Layout from './layouts/Layout';
import InstallScreen from './pages/InstallScreen';
import Login from './pages/auth/Login';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const TeacherDashboard = lazy(() => import('./pages/TeacherDashboard'));
const Teachers = lazy(() => import('./pages/Teachers'));
const TeacherDetail = lazy(() => import('./pages/TeacherDetail'));
const Departments = lazy(() => import('./pages/Departments'));
const SchoolSettings = lazy(() => import('./pages/SchoolSettings'));
const Profile = lazy(() => import('./pages/Profile'));
const ScanAttendance = lazy(() => import('./pages/ScanAttendance'));
const AttendanceRecords = lazy(() => import('./pages/AttendanceRecords'));
const AttendanceSession = lazy(() => import('./pages/AttendanceSession'));
const LeaveRequests = lazy(() => import('./pages/LeaveRequests'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Performance = lazy(() => import('./pages/Performance'));
const Reports = lazy(() => import('./pages/Reports'));
const EmergencyAlerts = lazy(() => import('./pages/EmergencyAlerts'));
const FraudDetection = lazy(() => import('./pages/FraudDetection'));
const StaffId = lazy(() => import('./pages/StaffId'));
const Assistant = lazy(() => import('./pages/Assistant'));

const LoadingFallback = () => (
  <div className="min-h-screen flex items-center justify-center bg-gray-50">
    <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent"></div>
  </div>
);

const HomeRedirect = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingFallback />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={user.role === 'teacher' ? '/teacher-dashboard' : '/dashboard'} replace />;
};

const LandingRoute = () => {
  const { installed, checking } = useInstall();
  const { user, loading } = useAuth();

  if (loading || checking) return <LoadingFallback />;

  if (installed) {
    return user
      ? <Navigate to={user.role === 'teacher' ? '/teacher-dashboard' : '/dashboard'} replace />
      : <Navigate to="/login" replace />;
  }

  return <InstallScreen />;
};

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();
  
  if (loading) {
    return <LoadingFallback />;
  }
  
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <HomeRedirect />;
  }
  
  return children;
};

const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();
  
  if (loading) {
    return <LoadingFallback />;
  }
  
  if (user) {
    return <Navigate to={user.role === 'teacher' ? '/teacher-dashboard' : '/dashboard'} replace />;
  }
  
  return children;
};

function App() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <Routes>
        <Route path="/" element={<LandingRoute />} />
        <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
        <Route path="/reset-password" element={<PublicRoute><ResetPassword /></PublicRoute>} />
        
        <Route 
          path="/dashboard" 
          element={
            <ProtectedRoute allowedRoles={['admin', 'head_teacher']}>
              <Layout>
                <Dashboard />
              </Layout>
            </ProtectedRoute>
          } 
        />
        
        <Route 
          path="/teacher-dashboard" 
          element={
            <ProtectedRoute allowedRoles={['teacher']}>
              <Layout>
                <TeacherDashboard />
              </Layout>
            </ProtectedRoute>
          } 
        />

        <Route 
          path="/admin" 
          element={
            <ProtectedRoute allowedRoles={['admin', 'head_teacher']}>
              <Layout>
                <Dashboard />
              </Layout>
            </ProtectedRoute>
          } 
        />

        <Route 
          path="/teacher" 
          element={
            <ProtectedRoute allowedRoles={['teacher']}>
              <Layout>
                <TeacherDashboard />
              </Layout>
            </ProtectedRoute>
          } 
        />
        
        <Route 
          path="/teachers" 
          element={
            <ProtectedRoute allowedRoles={['admin', 'head_teacher']}>
              <Layout>
                <Teachers />
              </Layout>
            </ProtectedRoute>
          } 
        />
        
        <Route 
          path="/teachers/:id" 
          element={
            <ProtectedRoute allowedRoles={['admin', 'head_teacher']}>
              <Layout>
                <TeacherDetail />
              </Layout>
            </ProtectedRoute>
          } 
        />
        
        <Route 
          path="/departments" 
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <Layout>
                <Departments />
              </Layout>
            </ProtectedRoute>
          } 
        />
        
        <Route 
          path="/school-settings" 
          element={
            <ProtectedRoute allowedRoles={['admin', 'head_teacher']}>
              <Layout>
                <SchoolSettings />
              </Layout>
            </ProtectedRoute>
          } 
        />
        
        <Route 
          path="/profile" 
          element={
            <ProtectedRoute>
              <Layout>
                <Profile />
              </Layout>
            </ProtectedRoute>
          } 
        />
        
        <Route 
          path="/scan-attendance" 
          element={
            <ProtectedRoute allowedRoles={['teacher']}>
              <Layout>
                <ScanAttendance />
              </Layout>
            </ProtectedRoute>
          } 
        />
        
        <Route 
          path="/attendance-records" 
          element={
            <ProtectedRoute allowedRoles={['admin', 'head_teacher', 'teacher']}>
              <Layout>
                <AttendanceRecords />
              </Layout>
            </ProtectedRoute>
          } 
        />

        <Route 
          path="/attendance-session" 
          element={
            <ProtectedRoute allowedRoles={['admin', 'head_teacher']}>
              <Layout>
                <AttendanceSession />
              </Layout>
            </ProtectedRoute>
          } 
        />
        
        <Route 
          path="/leave-requests" 
          element={
            <ProtectedRoute>
              <Layout>
                <LeaveRequests />
              </Layout>
            </ProtectedRoute>
          } 
        />
        
        <Route 
          path="/notifications" 
          element={
            <ProtectedRoute>
              <Layout>
                <Notifications />
              </Layout>
            </ProtectedRoute>
          } 
        />

        <Route 
          path="/performance" 
          element={
            <ProtectedRoute allowedRoles={['admin', 'head_teacher', 'teacher']}>
              <Layout>
                <Performance />
              </Layout>
            </ProtectedRoute>
          } 
        />

        <Route 
          path="/reports" 
          element={
            <ProtectedRoute allowedRoles={['admin', 'head_teacher']}>
              <Layout>
                <Reports />
              </Layout>
            </ProtectedRoute>
          } 
        />

        <Route 
          path="/emergency-alerts" 
          element={
            <ProtectedRoute>
              <Layout>
                <EmergencyAlerts />
              </Layout>
            </ProtectedRoute>
          } 
        />

        <Route 
          path="/fraud-detection" 
          element={
            <ProtectedRoute allowedRoles={['admin', 'head_teacher']}>
              <Layout>
                <FraudDetection />
              </Layout>
            </ProtectedRoute>
          } 
        />

        <Route 
          path="/staff-id" 
          element={
            <ProtectedRoute>
              <Layout>
                <StaffId />
              </Layout>
            </ProtectedRoute>
          } 
        />

        <Route 
          path="/assistant" 
          element={
            <ProtectedRoute allowedRoles={['admin', 'head_teacher']}>
              <Layout>
                <Assistant />
              </Layout>
            </ProtectedRoute>
          } 
        />
        
        <Route path="/" element={<HomeRedirect />} />
        <Route path="*" element={<HomeRedirect />} />
      </Routes>
      </Suspense>
  );
}

export default App;