import React, { useState, useEffect, useCallback } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { schoolSettingsAPI, notificationAPI } from '../services/api';
import InstallApp from '../components/InstallApp';
import PushNotifications from '../components/PushNotifications';
import {
  LayoutDashboard,
  Users,
  Settings,
  User,
  ClipboardList,
  Calendar,
  Bell,
  LogOut,
  Menu,
  X,
  QrCode,
  GraduationCap,
  TrendingUp,
  BarChart3,
  Siren,
  ShieldAlert,
  CreditCard,
  Sparkles,
  Building2,
  MoreHorizontal,
  ChevronRight,
  UserCircle,
  Shield,
} from 'lucide-react';

const managerNavigation = [
  { name: 'Overview', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Teachers', href: '/teachers', icon: Users },
  { name: 'Live Attendance', href: '/attendance-session', icon: QrCode },
  { name: 'Attendance Records', href: '/attendance-records', icon: ClipboardList },
  { name: 'Reports', href: '/reports', icon: BarChart3 },
  { name: 'AI Assistant', href: '/assistant', icon: Sparkles },
  { name: 'Settings', href: '/school-settings', icon: Settings },
];

const teacherNavigation = [
  { name: 'Overview', href: '/teacher-dashboard', icon: LayoutDashboard },
  { name: 'Scan Attendance', href: '/scan-attendance', icon: QrCode },
  { name: 'My Attendance', href: '/attendance-records', icon: ClipboardList },
  { name: 'My Profile', href: '/profile', icon: User },
  { name: 'Notifications', href: '/notifications', icon: Bell },
];

const secondaryNavigation = {
  manager: [
    { name: 'Departments', href: '/departments', icon: Building2 },
    { name: 'Leave Requests', href: '/leave-requests', icon: Calendar },
    { name: 'Performance', href: '/performance', icon: TrendingUp },
    { name: 'Emergency Alerts', href: '/emergency-alerts', icon: Siren },
    { name: 'Fraud Detection', href: '/fraud-detection', icon: ShieldAlert },
    { name: 'Digital Staff ID', href: '/staff-id', icon: CreditCard },
  ],
  teacher: [
    { name: 'Leave Requests', href: '/leave-requests', icon: Calendar },
    { name: 'Performance', href: '/performance', icon: TrendingUp },
    { name: 'Emergency Alerts', href: '/emergency-alerts', icon: Siren },
    { name: 'Digital Staff ID', href: '/staff-id', icon: CreditCard },
  ],
};

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [unread, setUnread] = useState(0);
  const [school, setSchool] = useState({ name: 'Smart Teacher Attendance', logo: '' });

  const isTeacher = user?.role === 'teacher';
  const navigation = isTeacher ? teacherNavigation : managerNavigation;
  const secondary = secondaryNavigation[isTeacher ? 'teacher' : 'manager']
    .filter((item) => item.href !== '/departments' || user?.role === 'admin');

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setMoreOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const loadUnread = async () => {
      try {
        const response = await notificationAPI.getAll({ limit: 1, isRead: false });
        if (active) setUnread(response.data.data?.unreadCount || 0);
      } catch (error) { /* notification badge is non-critical */ }
    };
    loadUnread();
    const timer = setInterval(loadUnread, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user]);

  useEffect(() => {
    if (!user || user.role === 'teacher') return;
    let active = true;
    schoolSettingsAPI.get()
      .then((response) => {
        const settings = response.data.data?.settings;
        if (active && settings?.schoolName) {
          setSchool({ name: settings.schoolName, logo: settings.logo || '' });
        }
      })
      .catch(() => { /* fall back to default school name */ });
    return () => { active = false; };
  }, [user]);

  const handleLogout = useCallback(async () => {
    await logout();
    navigate('/login');
  }, [logout, navigate]);

  const displayName = user?.teacher?.fullName || user?.email || '';
  const roleLabel = user?.role?.replace('_', ' ') || '';
  const mobilePrimaryNavigation = (isTeacher
    ? [
        teacherNavigation[0],
        teacherNavigation[1],
        teacherNavigation[2],
        teacherNavigation[3],
        teacherNavigation[4],
      ]
    : [
        managerNavigation[0],
        managerNavigation[1],
        managerNavigation[2],
        managerNavigation[3],
        managerNavigation[5],
      ]);
  const pageTitles = {
    '/dashboard': 'Overview',
    '/teacher-dashboard': 'My Dashboard',
    '/teachers': 'Teachers',
    '/attendance-session': 'Live Attendance',
    '/attendance-records': 'Attendance Records',
    '/reports': 'Reports',
    '/assistant': 'AI Assistant',
    '/school-settings': 'School Settings',
    '/departments': 'Departments',
    '/leave-requests': 'Leave Requests',
    '/performance': 'Performance',
    '/emergency-alerts': 'Emergency Alerts',
    '/fraud-detection': 'Fraud Detection',
    '/staff-id': 'Digital Staff ID',
    '/scan-attendance': 'Scan Attendance',
    '/profile': 'My Profile',
    '/notifications': 'Notifications',
  };
  const pageTitle = pageTitles[location.pathname] || 'Smart Attendance';

  return (
    <div className="app-workspace min-h-screen">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden backdrop-blur-sm"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
      {userMenuOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          onClick={() => setUserMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`app-sidebar fixed inset-y-0 left-0 z-50 w-64 transform transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        } shadow-2xl`}
      >
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between h-18 px-6 border-b border-white/10 bg-primary-950/50">
            <NavLink to="/" className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-white/10 ring-1 ring-accent-400/20 flex items-center justify-center overflow-hidden flex-shrink-0">
                {school.logo ? (
                  <img src={school.logo} alt="School logo" className="w-full h-full object-cover" />
                ) : (
                  <GraduationCap className="w-6 h-6 text-accent-300" />
                )}
              </div>
              <span className="text-base font-bold text-white leading-tight truncate">
                Smart Attendance
              </span>
            </NavLink>
            <button
              className="lg:hidden p-2.5 rounded-xl text-primary-200 hover:bg-white/10 hover:text-white transition-colors"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto py-6 px-3 space-y-0.5" role="navigation" aria-label="Main navigation">
            {navigation.map((item) => (
              <NavLink
                key={item.name}
                to={item.href}
                className={({ isActive }) =>
                  `group flex items-center px-3.5 py-3 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-white/10 text-white shadow-lg ring-1 ring-inset ring-white/10'
                      : 'text-primary-200 hover:bg-white/5 hover:text-white'
                  }`
                }
                onClick={() => setMobileMenuOpen(false)}
              >
                <item.icon className="w-5 h-5 mr-3 flex-shrink-0 group-hover:text-white transition-colors" aria-hidden="true" />
                <span>{item.name}</span>
              </NavLink>
            ))}
          </nav>

          <div className="px-4 py-3 space-y-1 border-t border-white/10 bg-primary-950/30">
            <InstallApp />
            <PushNotifications />
          </div>

          <div className="p-5 border-t border-white/10 bg-primary-950/50">
            <button
              onClick={() => setUserMenuOpen((open) => !open)}
              className="flex items-center gap-3.5 w-full px-3 py-2.5 rounded-xl text-primary-200 hover:bg-white/10 hover:text-white transition-colors"
              aria-haspopup="menu"
              aria-expanded={userMenuOpen}
            >
              <div className="w-10 h-10 rounded-full bg-white/10 ring-1 ring-white/15 flex items-center justify-center flex-shrink-0">
                <UserCircle className="w-5 h-5 text-accent-300" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{displayName}</p>
                <p className="text-xs text-primary-300 capitalize truncate">{roleLabel}</p>
              </div>
              <ChevronRight className="w-4 h-4 text-primary-300 transition-transform duration-200" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="lg:pl-64">
        <header className="app-header sticky top-0 z-30">
          <div className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8 gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                className="lg:hidden p-2.5 rounded-xl text-gray-500 hover:bg-gray-100 flex-shrink-0"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open menu"
              >
                <Menu className="w-6 h-6" />
              </button>
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="hidden sm:flex w-9 h-9 rounded-xl bg-primary-50 ring-1 ring-primary-100 items-center justify-center overflow-hidden flex-shrink-0">
                  {school.logo ? (
                    <img src={school.logo} alt="School logo" className="w-full h-full object-cover" />
                  ) : (
                    <GraduationCap className="w-5 h-5 text-primary-700" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">{pageTitle}</p>
                  <p className="text-xs text-gray-500 truncate">
                    {school.name} · {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMoreOpen((open) => !open)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors"
                  aria-haspopup="menu"
                  aria-expanded={moreOpen}
                >
                  <MoreHorizontal className="w-5 h-5" />
                  <span className="hidden md:inline">More</span>
                </button>
                {moreOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setMoreOpen(false)} />
                    <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-xl border border-gray-100 p-2 z-40 animate-in fade-in slide-in-from-right-2 duration-200">
                      {secondary.map((item) => (
                        <NavLink
                          key={item.name}
                          to={item.href}
                          className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm text-gray-700 hover:bg-gray-50 hover:text-primary-700 transition-colors"
                        >
                          <item.icon className="w-4 h-4 text-gray-400" />
                          {item.name}
                        </NavLink>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <NavLink
                to="/notifications"
                className="relative p-2.5 rounded-xl text-gray-600 hover:bg-gray-100 transition-colors"
                aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
              >
                <Bell className="w-5 h-5" />
                {unread > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1.5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center shadow-lg ring-2 ring-white">
                    {unread > 99 ? '99+' : unread}
                  </span>
                )}
              </NavLink>
              <div className={`app-live-status hidden sm:flex ${online ? 'is-online' : 'is-offline'}`}>
                <span />
                {online ? 'Live' : 'Offline'}
              </div>

              <div className="relative">
                <button
                  onClick={() => setUserMenuOpen((open) => !open)}
                  className="relative p-2.5 rounded-xl text-gray-600 hover:bg-gray-100 transition-colors"
                  aria-haspopup="menu"
                  aria-expanded={userMenuOpen}
                >
                  <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center text-primary-700">
                    <UserCircle className="w-4 h-4" />
                  </div>
                </button>
                {userMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setUserMenuOpen(false)} />
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-gray-100 p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                      <div className="px-4 py-3 border-b border-gray-100">
                        <p className="text-sm font-semibold text-gray-900 truncate">{displayName}</p>
                        <p className="text-xs text-gray-500 capitalize truncate">{roleLabel}</p>
                      </div>
                      <nav className="py-2">
                        <NavLink
                          to="/profile"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm text-gray-700 hover:bg-gray-50 hover:text-primary-700 transition-colors"
                        >
                          <User className="w-4 h-4 text-gray-400" />
                          My Profile
                        </NavLink>
                        <button
                          onClick={handleLogout}
                          className="mt-1 flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm text-red-600 hover:bg-red-50 hover:text-red-700 transition-colors"
                        >
                          <LogOut className="w-4 h-4 text-red-500" />
                          Sign Out
                        </button>
                      </nav>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </header>

        {!online && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 lg:px-8 py-2.5 text-center text-sm text-amber-800">
            You are offline. Cached pages remain available; attendance scans are queued on this device and verified when you reconnect.
          </div>
        )}

        <main className="app-main p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>

      <nav className="app-mobile-nav lg:hidden" aria-label="Mobile navigation">
        {mobilePrimaryNavigation.map((item) => (
          <NavLink
            key={item.name}
            to={item.href}
            className={({ isActive }) => isActive ? 'is-active' : ''}
          >
            <item.icon />
            <span>{item.name === 'Attendance Records' ? 'Records' : item.name === 'AI Assistant' ? 'Assistant' : item.name === 'Live Attendance' ? 'Live' : item.name.replace('My ', '')}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
