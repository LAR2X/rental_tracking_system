import { useState, useEffect } from 'react';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom';
import { supabase } from './lib/supabase';
import LoginForm from './components/LoginForm';
import Dashboard from './components/Dashboard';
import TenantRegister from './components/TenantRegister';
import PropertyList from './components/PropertyList';
import PropertyDetail from './components/PropertyDetail';
import LeaseManagement from './components/LeaseManagement';
import PaymentCollection from './components/PaymentCollection';
import Reports from './components/Reports';
import LandlordAccess from './components/LandlordAccess';

// ---------- Protected Route ----------
function ProtectedRoute({ children, adminOnly = false }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [accessRole, setAccessRole] = useState(null);
  const [checkingAccess, setCheckingAccess] = useState(false);
  const [accessError, setAccessError] = useState('');

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) setAuthError(error.message);
        setSession(data?.session || null);
        setLoading(false);
      })
      .catch((error) => {
        if (!mounted) return;
        setAuthError(error.message || 'Could not connect to Supabase.');
        setLoading(false);
      });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setSession(session);
      setAuthError('');
      setLoading(false);
    });
    return () => {
      mounted = false;
      authListener?.subscription?.unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!session) {
      setAccessRole(null);
      setCheckingAccess(false);
      return;
    }
    let mounted = true;
    setCheckingAccess(true);
    setAccessError('');
    supabase.rpc('get_my_landlord_access').then(({ data, error }) => {
      if (!mounted) return;
      if (error) setAccessError(error.message);
      const record = Array.isArray(data) ? data[0] : data;
      setAccessRole(record?.role || null);
      setCheckingAccess(false);
    }).catch((error) => {
      if (!mounted) return;
      setAccessError(error.message || 'Could not check landlord access.');
      setCheckingAccess(false);
    });
    return () => { mounted = false; };
  }, [session?.user?.id]);

  if (loading || checkingAccess) return <div className="loading-screen"><span className="loading-spinner" /><p>Checking your landlord access…</p></div>;
  if (authError) return <div className="loading-screen"><div className="connection-card"><span className="connection-mark">!</span><h1>Couldn’t reach your workspace</h1><p>{authError}</p><button onClick={() => window.location.reload()}>Try again</button></div></div>;
  if (!session) return <Navigate to="/login" replace />;
  if (accessError) return <div className="loading-screen"><div className="connection-card"><span className="connection-mark">!</span><h1>Could not verify access</h1><p>{accessError}. Check that the landlord access SQL setup has been run.</p><button onClick={() => supabase.auth.signOut()}>Sign out</button></div></div>;
  if (!accessRole || (adminOnly && accessRole !== 'admin')) return <div className="loading-screen"><div className="connection-card"><span className="connection-mark">!</span><h1>Landlord access required</h1><p>{!accessRole ? 'This account is not approved for the landlord workspace yet. Ask an admin to allow your email.' : 'Only an admin can manage landlord access.'}</p><button onClick={() => supabase.auth.signOut()}>Sign out</button></div></div>;

  return children;
}

// ---------- App ----------
export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/login" element={<LoginForm />} />
        <Route
          path="/register"
          element={
            <ProtectedRoute>
              <Navigate to="/dashboard" replace />
            </ProtectedRoute>
          }
        />
        <Route path="/register/:token" element={<TenantRegister />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/properties"
          element={
            <ProtectedRoute>
              <PropertyList />
            </ProtectedRoute>
          }
        />
        <Route
          path="/properties/:id"
          element={
            <ProtectedRoute>
              <PropertyDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/leases"
          element={
            <ProtectedRoute>
              <LeaseManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/payments"
          element={
            <ProtectedRoute>
              <PaymentCollection />
            </ProtectedRoute>
          }
        />
        <Route
          path="/reports"
          element={
            <ProtectedRoute>
              <Reports />
            </ProtectedRoute>
          }
        />
        <Route
          path="/landlords"
          element={
            <ProtectedRoute adminOnly>
              <LandlordAccess />
            </ProtectedRoute>
          }
        />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Router>
  );
}
