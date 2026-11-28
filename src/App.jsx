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

// ---------- Protected Route ----------
function ProtectedRoute({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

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

  if (loading) return <div className="loading-screen"><span className="loading-spinner" /><p>Connecting to your rental workspace…</p></div>;
  if (authError) return <div className="loading-screen"><div className="connection-card"><span className="connection-mark">!</span><h1>Couldn’t reach your workspace</h1><p>{authError}</p><button onClick={() => window.location.reload()}>Try again</button></div></div>;
  if (!session) return <Navigate to="/login" replace />;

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
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Router>
  );
}
