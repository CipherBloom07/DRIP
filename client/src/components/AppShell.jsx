import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  CircleAlert,
  ClipboardCheck,
  Droplets,
  FileBarChart,
  LayoutDashboard,
  LogOut,
  MapPinned,
  Menu,
  ShieldCheck,
  User,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../api.js';
import Logo from './ui/Logo.jsx';
import Badge from './ui/Badge.jsx';
import GovBanner from './ui/GovBanner.jsx';

const roleLabels = {
  Admin: 'National System Administrator',
  Manager: 'Department Operations Manager',
  Officer: 'Provincial / District Officer',
  FieldOfficer: 'Field Technical Officer',
  Technician: 'Irrigation Scheme Technician',
};

const navigation = [
  {
    section: 'OPERATIONAL REGISTRIES',
    items: [
      { label: 'Executive Dashboard', icon: LayoutDashboard, to: '/dashboard', ready: true },
      { label: 'Scheme Register', icon: Droplets, to: '/schemes', ready: true },
      { label: 'Equipment Inventory', icon: Wrench, to: '/equipment', ready: true },
      { label: 'Field Inspections', icon: ClipboardCheck, to: '/inspections', ready: true, roles:['Admin','Manager','Officer','FieldOfficer'] },
    ],
  },
  {
    section: 'MAINTENANCE & REPORTING',
    items: [
      { label: 'Fault Reporting', icon: CircleAlert, to: '/faults', ready: true },
      { label: 'Maintenance Schedule', icon: MapPinned, to: '/maintenance', ready: true, roles: ['Admin','Manager','Officer','Technician'] },
      { label: 'Department Reports', icon: FileBarChart, to: '/reports', ready: true, roles: ['Admin','Manager','Officer'] },
    ],
  },
  {
    section: 'GOVERNANCE & AUDIT',
    items: [
      { label: 'Personnel & Roles', icon: Users, to: '/users', ready: true, admin: true },
      { label: 'System Audit Logs', icon: ShieldCheck, to: '/audit', ready: true, roles: ['Admin'] },
    ],
  },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const [unread,setUnread]=useState(null),[health,setHealth]=useState(null);
  useEffect(()=>{let active=true,running=false;async function refresh(){if(running)return;running=true;try{const [n,h]=await Promise.allSettled([api.get('/notifications/count'),api.get('/health')]);if(active){setUnread(n.status==='fulfilled'?n.value.data.unreadCount:null);setHealth(h.status==='fulfilled'&&h.value.data.database==='connected');}}finally{running=false;}}refresh();const timer=setInterval(refresh,30000);window.addEventListener('focus',refresh);window.addEventListener('drip:notifications-changed',refresh);return()=>{active=false;clearInterval(timer);window.removeEventListener('focus',refresh);window.removeEventListener('drip:notifications-changed',refresh);};},[user?.id,location.pathname]);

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
  let pageTitle = 'Executive Dashboard';
  if (currentPath.includes('/schemes')) pageTitle = 'National Scheme Register';
  else if (currentPath.includes('/equipment')) pageTitle = 'Equipment & Machinery Inventory';
  else if (currentPath.includes('/inspections')) pageTitle = 'Field Technical Inspections';
  else if (currentPath.includes('/users')) pageTitle = 'Personnel & Access Management';

  else if (currentPath.includes('/faults')) pageTitle = 'Fault Reporting';
  else if (currentPath.includes('/maintenance')) pageTitle = 'Maintenance Schedule';
  else if (currentPath.includes('/reports')) pageTitle = 'Department Reports';
  else if (currentPath.includes('/audit')) pageTitle = 'System Audit Logs';
  else if (currentPath.includes('/notifications')) pageTitle = 'Notifications';

  const userInitials = (user?.fullName || user?.username || 'DO')
    .split(' ')
    .map(w => w[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  return (
    <div className="h-dvh overflow-hidden bg-slate-50 text-slate-800 flex flex-col font-sans">
      {/* 1. Official Government of Zimbabwe Top Identity Banner */}
      <div className="shrink-0"><GovBanner /></div>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Mobile Backdrop */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* 2. Institutional Sidebar Navigation */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#011a40] text-slate-300 flex flex-col transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 lg:h-full shrink-0 border-r border-[#082a5c] ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Official Brand Area */}
          <div className="min-h-[112px] px-3 py-3 border-b border-[#082a5c] flex items-center justify-between bg-[#00173b]">
            <NavLink to="/dashboard" className="flex items-center justify-center min-w-0 flex-1">
              <Logo dark height={88} className="w-full justify-center" />
            </NavLink>
            <button
              type="button"
              className="lg:hidden text-slate-400 hover:text-white p-1 rounded-md"
              onClick={() => setMobileMenuOpen(false)}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Department Subtitle Banner */}
          <div className="px-4 py-2 bg-[#01275f]/50 border-b border-[#082a5c] text-[10px] text-slate-300">
            <p className="font-semibold text-slate-100 uppercase tracking-wider">Department of Irrigation Development</p>
            <p className="text-slate-400 text-[9px] mt-0.5">National Scheme Registry Portal</p>
          </div>

          {/* Navigation Items */}
          <nav aria-label="Main Navigation" className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-4 space-y-4">
            {navigation.map((group) => {
              const visibleItems = group.items.filter(item => (!item.admin || user?.role === 'Admin') && (!item.roles || item.roles.includes(user?.role)));
              if (visibleItems.length === 0) return null;

              return (
                <div key={group.section}>
                  <div className="px-3 mb-2 text-[10px] font-bold tracking-wider text-slate-400 uppercase font-mono">
                    {group.section}
                  </div>
                  <div className="space-y-1">
                    {visibleItems.map(({ label, icon: Icon, to, ready }) => {
                      if (ready && to) {
                        return (
                          <NavLink
                            key={label}
                            to={to}
                            onClick={() => setMobileMenuOpen(false)}
                            className={({ isActive }) =>
                              `flex items-center gap-2.5 px-3 py-2 rounded-md text-xs transition-colors ${
                                isActive
                                  ? 'bg-[#01275f] text-white shadow-xs border-l-4 border-l-[#0982d8] font-semibold'
                                  : 'text-slate-300 hover:text-white hover:bg-white/5 font-medium'
                              }`
                            }
                          >
                            <Icon className="w-4 h-4 shrink-0 text-slate-300" strokeWidth={1.75} />
                            <span className="flex-1">{label}</span>
                          </NavLink>
                        );
                      }

                      return (
                        <div
                          key={label}
                          className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-slate-400/80 cursor-not-allowed select-none opacity-60"
                        >
                          <div className="flex items-center gap-2.5">
                            <Icon className="w-4 h-4 shrink-0 text-slate-500" strokeWidth={1.75} />
                            <span>{label}</span>
                          </div>
                          <span className="text-[9px] text-slate-500 font-mono uppercase bg-slate-900/60 px-1 py-0.5 rounded">Scheduled</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>

          {/* Sidebar Footer & System Status */}
          <div className="p-3.5 border-t border-[#082a5c] bg-[#001433]">
            <div className="flex items-center justify-between text-[10px] text-slate-400 px-1 mb-2.5">
              <span className="flex items-center gap-1.5 font-medium">
                <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                <span>{health===null?'Checking database':health?'Database connected':'Database unavailable'}</span>
              </span>
              <span className="font-mono text-[9px] text-slate-400 bg-[#011a40] px-1 py-0.5 rounded border border-[#082a5c]">v1.2.0</span>
            </div>

            <div className="p-2 rounded-md bg-[#01275f]/80 border border-[#082a5c] flex items-center justify-between">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-7 h-7 rounded bg-[#00173b] text-white font-bold text-xs flex items-center justify-center shrink-0 border border-slate-600">
                  {userInitials}
                </div>
                <div className="overflow-hidden">
                  <p className="text-xs font-semibold text-white truncate">{user?.fullName || user?.username || 'Officer'}</p>
                  <p className="text-[10px] text-slate-300 truncate">{roleLabels[user?.role] || user?.role || 'Staff'}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                title="Sign Out of Government Portal"
                className="text-slate-400 hover:text-rose-400 p-1.5 rounded transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </aside>

        {/* 3. Main Workspace View */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {/* Top Administrative Header Bar */}
          <header className="relative shrink-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between shadow-subtle">
            <div className="flex items-center gap-4">
              <button
                type="button"
                className="lg:hidden text-slate-600 hover:text-slate-900 p-1.5 rounded-md hover:bg-slate-100 cursor-pointer"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              {/* Government Hierarchy Breadcrumb */}
              <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs">
                <span className="text-slate-500 font-medium">National Registry</span>
                <span className="text-slate-300">/</span>
                <span className="text-slate-500 font-medium hidden sm:inline">Operations</span>
                <span className="text-slate-300 hidden sm:inline">/</span>
                <span className="text-slate-900 font-bold">{pageTitle}</span>
              </nav>
            </div>

            {/* Top Right Administrative Actions */}
            <div className="flex items-center gap-3">
              <NavLink to="/notifications" aria-label="Notifications" title="Notifications" className="relative p-2 rounded-md text-slate-600 hover:bg-slate-100"><Bell className="w-5 h-5" strokeWidth={1.75} />{unread>0&&<span className="absolute right-0 top-0 rounded-full bg-[#01275f] text-white text-[10px] px-1">{unread>99?'99+':unread}</span>}</NavLink>
              <div className="hidden md:flex items-center gap-2 px-2.5 py-1 bg-slate-100 text-slate-700 border border-slate-200 rounded text-xs font-medium">
                <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                <span className="text-[11px]">{health===null?'Checking connection':health?'API connected':'API unavailable'}</span>
              </div>

              {/* Profile & Session Controls */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen(!profileOpen)}
                  className="flex items-center gap-2 p-1.5 rounded-md hover:bg-slate-100 transition-colors border border-transparent hover:border-slate-200 cursor-pointer"
                  aria-expanded={profileOpen}
                >
                  <div className="w-7 h-7 rounded bg-[#01275f] text-white font-bold text-xs flex items-center justify-center border border-[#00173b]">
                    {userInitials}
                  </div>
                  <div className="hidden md:block text-left text-xs">
                    <div className="font-bold text-slate-900 leading-tight">{user?.fullName || user?.username}</div>
                    <div className="text-[10px] text-slate-500">{roleLabels[user?.role] || user?.role || 'Staff'}</div>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {profileOpen && (
                  <div
                    className="absolute right-0 mt-2 w-64 bg-white rounded-md shadow-elevated border border-slate-200 py-2 z-50 text-xs"
                    onClick={() => setProfileOpen(false)}
                  >
                    <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50">
                      <p className="font-bold text-slate-900">{user?.fullName || user?.username}</p>
                      <p className="text-slate-600 text-[11px] font-mono mt-0.5">{user?.email}</p>
                      <div className="mt-2">
                        <Badge tone="navy" size="sm">{roleLabels[user?.role] || user?.role}</Badge>
                      </div>
                    </div>
                    <div className="py-1">
                      <NavLink to="/dashboard" className="flex items-center gap-2 px-4 py-2 text-slate-700 hover:bg-slate-50">
                        <LayoutDashboard className="w-4 h-4 text-slate-500" strokeWidth={1.75} />
                        <span>Executive Dashboard</span>
                      </NavLink>
                      <NavLink to="/schemes" className="flex items-center gap-2 px-4 py-2 text-slate-700 hover:bg-slate-50">
                        <Droplets className="w-4 h-4 text-slate-500" strokeWidth={1.75} />
                        <span>National Scheme Register</span>
                      </NavLink>
                      <NavLink to="/equipment" className="flex items-center gap-2 px-4 py-2 text-slate-700 hover:bg-slate-50">
                        <Wrench className="w-4 h-4 text-slate-500" strokeWidth={1.75} />
                        <span>Equipment Inventory</span>
                      </NavLink>
                    </div>
                    <div className="border-t border-slate-100 pt-1">
                      <button
                        type="button"
                        onClick={handleLogout}
                        disabled={loggingOut}
                        className="w-full flex items-center gap-2 px-4 py-2 text-rose-700 hover:bg-rose-50 font-semibold cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" strokeWidth={1.75} />
                        <span>Sign Out of Government System</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          <div key={location.pathname} className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col">
          {/* Main Content Area */}
          <main className="flex-1 p-4 sm:p-5 lg:p-6 w-full mx-auto min-w-0">
            <Outlet />
          </main>

          {/* 4. Official Institutional Government Footer */}
          <footer className="shrink-0 bg-[#00173b] text-slate-300 text-xs border-t border-[#082a5c] py-6 px-4 sm:px-6 lg:px-8 mt-auto">
            <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="text-center md:text-left">
                <div className="flex items-center justify-center md:justify-start gap-2">
                  <span className="font-bold text-white uppercase tracking-wider text-[11px]">
                    Republic of Zimbabwe
                  </span>
                  <span className="text-slate-500">|</span>
                  <span className="text-slate-300 text-[11px]">
                    Ministry of Lands, Agriculture, Fisheries, Water &amp; Rural Development
                  </span>
                </div>
                <p className="text-slate-400 text-[11px] mt-1">
                  Department of Irrigation Development (DID) — National Telemetry &amp; Scheme Performance Monitoring System
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-400">
                <span className="font-mono">Classification: OFFICIAL</span>
                <span>•</span>
                <span>Audit Logged</span>
                <span>•</span>
                <span>DRIP v1.2.0</span>
              </div>
            </div>
          </footer>
          </div>
        </div>
      </div>
    </div>
  );
}
