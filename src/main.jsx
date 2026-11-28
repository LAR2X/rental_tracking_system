import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles.css';

const root = ReactDOM.createRoot(document.getElementById('root'));
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const hasSupabaseConfig = Boolean(
  /^https:\/\/[^/]+\.supabase\.co\/?$/.test(supabaseUrl) &&
  supabaseKey &&
  !/your-|placeholder|paste|replace/i.test(supabaseKey)
);

if (!hasSupabaseConfig) {
  root.render(<SetupRequired />);
} else {
  import('./App.jsx')
    .then(({ default: App }) => root.render(<React.StrictMode><AppBoundary><App /></AppBoundary></React.StrictMode>))
    .catch((error) => root.render(<StartupError message={error.message} />));
}

class AppBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { console.error('Application render failed:', error); }
  render() {
    if (this.state.error) return <StartupError message={this.state.error.message} />;
    return this.props.children;
  }
}

function SetupRequired() {
  return <div className="setup-screen"><div className="setup-card"><div className="brand-lockup"><span className="brand-mark">H</span><span><strong>Haven</strong><small>PROPERTY MANAGER</small></span></div><p className="eyebrow !text-[#879287]">ONE LAST SETUP STEP</p><h1>Connect your Supabase project</h1><p className="setup-copy">The app is running, but the Supabase URL or key is missing or still set to an example value.</p><ol><li><span>1</span><div>Open <strong>Supabase → Project Settings → API</strong>.</div></li><li><span>2</span><div>Copy the Project URL and <strong>anon / publishable key</strong>.</div></li><li><span>3</span><div>Replace the example values in the project’s <code>.env</code> file:</div></li></ol><pre>{'VITE_SUPABASE_URL=https://your-project.supabase.co\nVITE_SUPABASE_ANON_KEY=your-anon-key'}</pre><p className="setup-footnote">Restart the dev server after saving <code>.env</code>.</p></div></div>;
}

function StartupError({ message }) {
  return <div className="setup-screen"><div className="setup-card"><div className="brand-lockup"><span className="brand-mark">H</span><span><strong>Haven</strong><small>PROPERTY MANAGER</small></span></div><p className="eyebrow !text-[#879287]">STARTUP ERROR</p><h1>The app couldn’t load</h1><p className="setup-copy">{message || 'An unexpected startup error occurred.'}</p><p className="setup-footnote">Check the browser console for more details.</p></div></div>;
}
