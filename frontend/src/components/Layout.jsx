import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Package,
  ShoppingBag,
  Wrench,
  FileText,
  CreditCard,
  BarChart3,
  Settings as SettingsIcon,
  LogOut,
  Menu,
  X,
  Plus,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/sales', label: 'Product Sales', icon: ShoppingBag },
  { to: '/repairs', label: 'Mobile Repairs', icon: Wrench },
  { to: '/invoices', label: 'Billing / Invoices', icon: FileText },
  { to: '/payments', label: 'Payment History', icon: CreditCard },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
];

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, settings, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const currentNav =
    navItems.find((item) =>
      item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
    ) || navItems[0];

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-logo-box">
            <img src={settings?.logoDataUrl || '/logo.jpg'} alt="Shivam Mobile Logo" />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="brand-title" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {settings?.shopName || 'Shivam Mobile Solutions'}
            </div>
            <div className="brand-sub">FixByShivam • Billing</div>
          </div>
          <button
            className="mobile-menu-btn"
            style={{ color: '#cbd5e1', borderColor: 'rgba(255,255,255,0.15)' }}
            onClick={() => setSidebarOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ color: '#f8fafc', fontWeight: 600, fontSize: 13 }}>{user?.name || 'Owner'}</div>
              <div style={{ fontSize: 11, color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.email}
              </div>
            </div>
            <button
              className="btn btn-ghost btn-sm"
              style={{ color: '#f87171' }}
              title="Logout"
              onClick={() => {
                logout();
                navigate('/login');
              }}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu-btn" onClick={() => setSidebarOpen(true)}>
              <Menu size={20} />
            </button>
            <h1 className="topbar-title">{currentNav.label}</h1>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              <span className="hide-xs">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => navigate('/repairs?new=1')}>
              <Wrench size={14} /> New Repair
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => navigate('/sales?new=1')}>
              <Plus size={15} /> New Sale
            </button>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
