import { Link, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';

const navigation = [
  { label: 'Overview', path: '/dashboard', icon: '⌂' },
  { label: 'Properties', path: '/properties', icon: '▦' },
  { label: 'Leases', path: '/leases', icon: '▤' },
  { label: 'Rent payments', path: '/payments', icon: '₱' },
  { label: 'Reports', path: '/reports', icon: '▧' },
  { label: 'Landlord access', path: '/landlords', icon: '♙' },
];

export default function AppShell({ title, description, action, children }) {
  const { pathname } = useLocation();
  return (
    <div className="app-frame">
      <aside className="app-sidebar">
        <Link to="/dashboard" className="brand-lockup">
          <span className="brand-mark">R</span>
          <span><strong>Rental Tracking</strong><small>SYSTEM</small></span>
        </Link>
        <p className="sidebar-label">WORKSPACE</p>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {navigation.map((item) => {
            const active = pathname === item.path || (item.path === '/properties' && pathname.startsWith('/properties/'));
            return <Link key={item.path} to={item.path} className={`sidebar-link ${active ? 'active' : ''}`}><span className="nav-icon">{item.icon}</span>{item.label}</Link>;
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><span className="help-icon">✦</span><strong>Property, under control.</strong><p>Your rentals and records, all in one place.</p></div>
          <button onClick={() => supabase.auth.signOut()} className="signout-link"><span>↪</span> Sign out</button>
        </div>
      </aside>
      <div className="app-main">
        <header className="page-header">
          <div><p className="eyebrow">RENTAL WORKSPACE</p><h1>{title}</h1>{description && <p className="page-description">{description}</p>}</div>
          <div className="header-actions">{action}<span className="avatar">R</span></div>
        </header>
        <main className="page-content">{children}</main>
      </div>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {navigation.map((item) => <Link key={item.path} to={item.path} className={pathname === item.path ? 'active' : ''}><span>{item.icon}</span>{item.label}</Link>)}
      </nav>
    </div>
  );
}
