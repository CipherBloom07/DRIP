import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  CircleAlert,
  ClipboardCheck,
  FileBarChart,
  LayoutDashboard,
  LogOut,
  MapPinned,
  Menu,
  ShieldCheck,
  Sparkles,
  User,
  UsersRound,
  Waves,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import Logo from './ui/Logo.jsx';
import Badge from './ui/Badge.jsx';

const roleLabels = {
  Admin: 'System Administrator',
  Manager: 'Department Manager',
  Officer: 'Provincial / District Officer',
  FieldOfficer: 'Field Officer',
  Technician: 'Technician',
};

const navigation = [
  { section: 'OPERATIONS', items: [
    { label: 'Dashboard', icon: LayoutDashboard, to: '/dashboard', ready: true },
    { label: 'Scheme Register', icon: Waves, to: '/schemes', ready: true },
    { label: 'Equipment Inventory', icon: Wrench, to: '/equipment', ready: true },
    { label: 'Field Inspections', icon: ClipboardCheck, to: '/inspections', ready: true },
  ]},
  { section: 'MANAGEMENT', items: [
    { label: 'Fault Reporting', icon: CircleAlert, to: '/faults', ready: true },
    { label: 'Maintenance Schedule', icon: MapPinned, to: '/maintenance', ready: true, roles: ['Admin','Manager','Officer','Technician'] },
    { label: 'Department Reports', icon: FileBarChart, to: '/reports', ready: true, roles: ['Admin','Manager','Officer'] },
  ]},
  { section: 'ADMINISTRATION', items: [
    { label: 'User Management', icon: UsersRound, to: '/users', ready: true, admin: true },
    { label: 'Audit Logs', icon: ShieldCheck, to: '/audit', ready: true, roles: ['Admin','Manager'] },
  ]},
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch {
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  }

  // Generate current breadcrumb title from path
  const currentPath = location.pathname;
  let pageTitle = 'Dashboard';
  if (currentPath.includes('/schemes')) pageTitle = 'Scheme Register';
  else if (currentPath.includes('/equipment')) pageTitle = 'Equipment Inventory';
  else if (currentPath.includes('/inspections')) pageTitle = 'Field Inspections';
  else if (currentPath.includes('/users')) pageTitle = 'User Management';

  else if (currentPath.includes('/faults')) pageTitle = 'Fault Reporting';
  else if (currentPath.includes('/maintenance')) pageTitle = 'Maintenance Schedule';
  else if (currentPath.includes('/reports')) pageTitle = 'Department Reports';
  else if (currentPath.includes('/audit')) pageTitle = 'Audit Logs';
  else if (currentPath.includes('/notifications')) pageTitle = 'Notifications';

  const userInitials = (user?.fullName || user?.username || 'DO')
    .split(' ')
    .map(w => w[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex">
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-slate-300 flex flex-col transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 border-r border-slate-800 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Area */}
        <div className="h-16 px-6 border-b border-slate-800 flex items-center justify-between">
          <NavLink to="/dashboard" className="flex items-center gap-2.5">
            <Logo dark showTagline />
          </NavLink>
          <button
            type="button"
            className="lg:hidden text-slate-400 hover:text-white p-1 rounded-md"
            onClick={() => setMobileMenuOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Items */}
        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
          {navigation.map((group) => {
            const visibleItems = group.items.filter(item => (!item.admin || user?.role === 'Admin') && (!item.roles || item.roles.includes(user?.role)));
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.section}>
                <div className="px-3 mb-2 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                  {group.section}
                </div>
                <div className="space-y-1">
                  {visibleItems.map(({ label, icon: Icon, to, ready, badge }) => {
                    if (ready && to) {
                      return (
                        <NavLink
                          key={label}
                          to={to}
                          onClick={() => setMobileMenuOpen(false)}
                          className={({ isActive }) =>
                            `flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all duration-150 ${
                              isActive
                                ? 'bg-brand-600 text-white shadow-sm shadow-brand-500/30'
                                : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
                            }`
                          }
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="flex-1">{label}</span>
                        </NavLink>
                      );
                    }

                    return (
                      <div
                        key={label}
                        className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-xs font-medium text-slate-500 cursor-not-allowed select-none"
                      >
                        <div className="flex items-center gap-3">
                          <Icon className="w-4 h-4 shrink-0 text-slate-600" />
                          <span>{label}</span>
                        </div>
                        {badge && (
                          <span className="px-1.5 py-0.5 text-[9px] font-semibold tracking-wider uppercase rounded bg-slate-800 text-slate-400 border border-slate-700">
                            {badge}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Sidebar Footer & System Status */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/40">
          <div className="flex items-center justify-between text-[11px] text-slate-400 px-2 mb-3">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>DRIP Database Live</span>
            </span>
            <span className="font-mono text-[10px] text-slate-500">v1.2.0</span>
          </div>

          <div className="p-2.5 rounded-lg bg-slate-800/60 border border-slate-700/60 flex items-center justify-between">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-7 h-7 rounded-full bg-brand-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                {userInitials}
              </div>
              <div className="overflow-hidden">
                <p className="text-xs font-semibold text-white truncate">{user?.fullName || user?.username || 'Officer'}</p>
                <p className="text-[10px] text-slate-400 truncate">{roleLabels[user?.role] || user?.role || 'Staff'}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Sign Out"
              className="text-slate-400 hover:text-rose-400 p-1.5 rounded transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace View */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/90 px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              type="button"
              className="lg:hidden text-slate-600 hover:text-slate-900 p-1.5 rounded-lg hover:bg-slate-100"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Breadcrumb Hierarchy */}
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400 font-medium">DRIP Operations</span>
              <span className="text-slate-300">/</span>
              <span className="text-slate-900 font-bold">{pageTitle}</span>
            </div>
          </div>

          {/* Top Actions & Profile Dropdown */}
          <div className="flex items-center gap-3">
            <NavLink to="/notifications" aria-label="Notifications" title="Notifications" className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"><Bell className="w-5 h-5" /></NavLink>
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200/80 rounded-full text-xs font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>All Systems Operational</span>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center justify-center border border-slate-700">
                  {userInitials}
                </div>
                <div className="hidden md:block text-left text-xs">
                  <div className="font-semibold text-slate-800 leading-none">{user?.fullName || user?.username}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">{user?.role || 'Staff'}</div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {profileOpen && (
                <div
                  className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-elevated border border-slate-200 py-2 z-50 text-xs"
                  onClick={() => setProfileOpen(false)}
                >
                  <div className="px-4 py-2 border-b border-slate-100">
                    <p className="font-bold text-slate-900">{user?.fullName || user?.username}</p>
                    <p className="text-slate-500 text-[11px]">{user?.email}</p>
                    <div className="mt-1.5">
                      <Badge tone="blue" size="sm">{roleLabels[user?.role] || user?.role}</Badge>
                    </div>
                  </div>
                  <div className="py-1">
                    <NavLink to="/dashboard" className="flex items-center gap-2 px-4 py-2 text-slate-700 hover:bg-slate-50">
                      <LayoutDashboard className="w-4 h-4 text-slate-400" />
                      <span>Executive Overview</span>
                    </NavLink>
                    <NavLink to="/schemes" className="flex items-center gap-2 px-4 py-2 text-slate-700 hover:bg-slate-50">
                      <Waves className="w-4 h-4 text-slate-400" />
                      <span>Scheme Register</span>
                    </NavLink>
                  </div>
                  <div className="border-t border-slate-100 pt-1">
                    <button
                      type="button"
                      onClick={handleLogout}
                      disabled={loggingOut}
                      className="w-full flex items-center gap-2 px-4 py-2 text-rose-600 hover:bg-rose-50 font-medium"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out of DRIP</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Content Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
