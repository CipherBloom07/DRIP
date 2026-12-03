import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell, ClipboardCheck, CircleAlert, FileBarChart, LayoutDashboard,
  LogOut, MapPinned, ShieldCheck, Waves, Wrench, UsersRound,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

const roleLabels = {
  Admin: 'System Administrator',
  Manager: 'Department Manager / Director',
  Officer: 'Provincial / District Officer',
  FieldOfficer: 'Field Officer',
  Technician: 'Technician',
};

const navigation = [
  { label: 'Dashboard', icon: LayoutDashboard, to: '/dashboard', ready: true },
  { label: 'Scheme Register', icon: Waves, to: '/schemes', ready: true },
  { label: 'Equipment', icon: Wrench, to: '/equipment', ready: true },
  { label: 'Inspections', icon: ClipboardCheck, to: '/inspections', ready: true },
  { label: 'Fault Reporting', icon: CircleAlert, to: '/faults', ready: true },
  { label: 'Maintenance', icon: MapPinned, to: '/maintenance', ready: true, roles: ['Admin','Manager','Officer','Technician'] },
  { label: 'Reports', icon: FileBarChart, to: '/reports', ready: true, roles: ['Admin','Manager','Officer'] },
  { label: 'User Management', icon: UsersRound, to: '/users', ready: true, admin: true },
  { label: 'Audit Logs', icon: ShieldCheck, to: '/audit', ready: true, roles: ['Admin','Manager'] },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function handleLogout() {
    setLoggingOut(true);
    setError('');
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch {
      setError('The session was cleared locally, but the server could not confirm sign-out.');
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  }

  const visibleNavigation = navigation.filter(item => (!item.admin || user?.role === 'Admin') && (!item.roles || item.roles.includes(user?.role)));

  return (
    <div className="application">
      <aside className="sidebar">
        <NavLink className="sidebar-brand" to="/dashboard" aria-label="DRIP dashboard">
          <img src="/drip-logo.png" alt="DRIP — Department Reporting and Irrigation Performance" />
        </NavLink>
        <div className="nav-heading">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {visibleNavigation.map(({ label, icon: Icon, to, ready }) => (
            ready ? (
              <NavLink key={label} to={to} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ) : (
              <div key={label} className="nav-link future-link" aria-disabled="true" title="Planned for a future milestone">
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span>
                <span className="nav-badge">Soon</span>
              </div>
            )
          ))}
        </nav>
        <div className="sidebar-footer">
          <span className="status-dot" />
          <span>Secure department workspace</span>
        </div>
      </aside>

      <div className="app-content">
        <header className="topbar">
          <div className="breadcrumb"><span>DRIP</span><span className="breadcrumb-slash">/</span><span>Department operations</span></div>
          <div className="topbar-actions">
            <button className="icon-button notification-button" type="button" aria-label="Notifications" title="Notifications" onClick={() => navigate("/notifications")}>
              <Bell size={19} />
              <span className="notification-dot" />
            </button>
            <div className="profile-wrap">
              <button
                className="profile-button"
                type="button"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen(open => !open)}
              >
                <span className="avatar">{(user?.fullName || user?.username || 'D').slice(0, 1).toUpperCase()}</span>
                <span className="profile-summary">
                  <strong>{user?.fullName || user?.username}</strong>
                  <small>{roleLabels[user?.role] || user?.role}</small>
                </span>
                <span className="profile-chevron">⌄</span>
              </button>
              {profileOpen && (
                <div className="profile-menu">
                  <div className="profile-menu-identity">
                    <strong>{user?.fullName || user?.username}</strong>
                    <span>{user?.email}</span>
                    <small>{roleLabels[user?.role] || user?.role}</small>
                  </div>
                  <button type="button" onClick={handleLogout} disabled={loggingOut}>
                    <LogOut size={16} /> {loggingOut ? 'Signing out…' : 'Sign out'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        {error && <div className="shell-error" role="alert">{error}</div>}
        <main className="page-content"><Outlet /></main>
      </div>
    </div>
  );
}
