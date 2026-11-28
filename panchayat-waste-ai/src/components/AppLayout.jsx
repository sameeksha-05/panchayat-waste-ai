import { useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3, ClipboardCheck, FileText, History, LayoutDashboard, LogOut, Menu, PackagePlus,
  ScanLine, Settings, Truck, Warehouse, X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { Logo, Toasts } from './ui.jsx';

// `roles` says who can see each link. Workers see work pages; administrators see everything.
const NAV = [
  { label: 'Overview', items: [
    { to: '/app/dashboard', text: 'Dashboard', icon: LayoutDashboard, roles: ['admin'] },
  ] },
  { label: 'Field work', items: [
    { to: '/app/scanner', text: 'Live Scanner', icon: ScanLine, roles: ['worker', 'admin'] },
    { to: '/app/bags/new', text: 'Register Bag', icon: PackagePlus, roles: ['worker', 'admin'] },
    { to: '/app/results', text: 'Scan Results', icon: ClipboardCheck, roles: ['worker', 'admin'] },
    { to: '/app/rounds', text: 'Collection Rounds', icon: Truck, roles: ['worker', 'admin'] },
    { to: '/app/storage', text: 'Storage Inspection', icon: Warehouse, roles: ['worker', 'admin'] },
  ] },
  { label: 'Records', items: [
    { to: '/app/bags', text: 'Bag History', icon: History, roles: ['worker', 'admin'] },
    { to: '/app/analytics', text: 'Analytics', icon: BarChart3, roles: ['admin'] },
    { to: '/app/reports', text: 'Reports', icon: FileText, roles: ['admin'] },
  ] },
  { label: 'System', items: [
    { to: '/app/settings', text: 'Settings', icon: Settings, roles: ['admin'] },
  ] },
];

export default function AppLayout() {
  const { user, logout, toasts, dismissToast } = useApp();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  const doLogout = () => { logout(); navigate('/'); };

  return (
    <div className="shell">
      <div className={`scrim ${open ? 'show' : ''}`} onClick={() => setOpen(false)} />
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Main navigation">
        <div className="sidebar-brand"><Logo light /></div>
        <nav className="sidebar-nav">
          {NAV.map((group) => {
            const links = group.items.filter((i) => i.roles.includes(user.role));
            if (!links.length) return null;
            return (
              <div key={group.label}>
                <div className="nav-label">{group.label}</div>
                {links.map(({ to, text, icon: Icon }) => (
                  <NavLink key={to} to={to} end={to === '/app/bags'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setOpen(false)}>
                    <Icon size={18} /> {text}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <div className="who">
            <div className="avatar">{user.name.slice(0, 1).toUpperCase()}</div>
            <div>
              <div style={{ color: '#fff', fontWeight: 700 }}>{user.name}</div>
              <div style={{ textTransform: 'capitalize' }}>{user.role === 'admin' ? 'Administrator' : 'Worker'}</div>
            </div>
          </div>
          <button className="btn secondary sm" style={{ width: '100%' }} onClick={doLogout}><LogOut size={15} /> Log out</button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <Logo light size={28} />
          <button className="icon-btn" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu">
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

// Wrap a page so only some roles may open it. Others are sent to the scanner.
export function RoleGate({ roles, children }) {
  const { user } = useApp();
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to="/app/scanner" replace />;
  return children;
}

