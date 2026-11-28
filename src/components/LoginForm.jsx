import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export default function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const navigate = useNavigate();

  async function handleLogin(event) {
    event.preventDefault(); setLoading(true); setMessage(''); setIsSuccess(false);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) { setMessage(friendlyAuthError(error)); return; }
      navigate('/dashboard');
    } catch (error) {
      setMessage(friendlyAuthError(error));
    } finally {
      setLoading(false);
    }
  }
  async function handleSignup() {
    setLoading(true); setMessage(''); setIsSuccess(false);
    try {
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
      if (error) { setMessage(friendlyAuthError(error)); return; }
      setIsSuccess(true);
      if (data.session) {
        const { data: access, error: accessError } = await supabase.rpc('get_my_landlord_access');
        const record = Array.isArray(access) ? access[0] : access;
        if (!accessError && record?.role) {
          navigate('/dashboard');
          return;
        }
        setMessage('Account created. An admin must allow this email before it can access the landlord workspace.');
      } else {
        setMessage('Account created. Confirm your email, then ask an admin to allow this email for landlord access.');
      }
    } catch (error) {
      setMessage(friendlyAuthError(error));
    } finally {
      setLoading(false);
    }
  }

  return <div className="login-page"><section className="login-story"><div className="brand-lockup"><span className="brand-mark">R</span><span><strong>Rental Tracking</strong><small>SYSTEM</small></span></div><div className="login-story-copy"><p className="eyebrow">A BETTER WAY TO RENT</p><h2>Your property business, in good hands.</h2><p>Keep your rental homes, lease dates and monthly payments organized from one calm, simple workspace.</p></div><div className="login-story-footer">MADE FOR LANDLORDS · RENT WITH CLARITY</div></section><section className="login-panel"><div className="login-card"><p className="eyebrow !text-[#879287]">WELCOME BACK</p><h1>Sign in to Rental Tracking System</h1><p>Use your landlord account to continue.</p>{message && <div role="status" className={`mb-5 rounded-lg border px-3 py-2.5 text-xs ${isSuccess ? 'border-green-200 bg-green-50 text-green-700' : 'border-red-200 bg-red-50 text-red-700'}`}>{message}</div>}<form onSubmit={handleLogin}><label>Email address<input type="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} /></label><label>Password<input type="password" autoComplete="current-password" minLength={6} required placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} /></label><button type="submit" disabled={loading}>{loading ? 'Please wait…' : 'Sign in'}</button></form><p className="signup-action">New to Rental Tracking System? <button type="button" disabled={loading || !email || !password} onClick={handleSignup}>Create an account</button></p></div></section></div>;
}

function friendlyAuthError(error) {
  const message = error?.message || '';
  if (/invalid api key|api key not found/i.test(message)) return 'Supabase rejected the project key. Check that the publishable key and project URL in .env belong to the same project.';
  if (/invalid login credentials/i.test(message)) return 'Email or password is incorrect. If you haven’t created an account yet, choose “Create an account”.';
  if (/email not confirmed/i.test(message)) return 'Confirm your email using the link Supabase sent, then try signing in again.';
  if (/already registered|user already exists/i.test(message)) return 'An account already uses this email. Sign in with your password instead.';
  if (/signup.*disabled|signups not allowed/i.test(message)) return 'New accounts are disabled for this Supabase project. Enable signups in Supabase Auth settings or sign in with an existing account.';
  if (/rate limit/i.test(message)) return 'Too many attempts. Wait a little while, then try again.';
  if (/fetch|network|failed to connect|load failed/i.test(message)) return 'Could not reach Supabase. Check your internet connection and project URL, then try again.';
  return message || 'Authentication failed. Check your details and try again.';
}
