import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { HardHat, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { Field, Logo, Notice } from '../components/ui.jsx';

export default function Login() {
  const { user, login, settings } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [role, setRole] = useState('worker');
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  if (user) return <Navigate to="/app" replace />;

  const submit = (e) => {
    e.preventDefault();
    if (name.trim().length > 40) { setError('Name is too long (max 40 characters).'); return; }
    login(role, name.trim());
    const from = location.state?.from;
    navigate(from && from.startsWith('/app') ? from : role === 'admin' ? '/app/dashboard' : '/app/scanner', { replace: true });
  };

  return (
    <div className="login-page">
      <div className="login-art">
        <Logo light size={42} />
        <h1>Cleaner dry waste, safer workers.</h1>
        <p style={{ color: '#cfe5db', maxWidth: '44ch' }}>
          {settings.panchayat} · Scan waste, verify suspicious items and trace every bag.
        </p>
      </div>
      <div className="login-form">
        <form className="login-box" onSubmit={submit}>
          <h2 style={{ fontSize: 26, fontWeight: 800 }}>Demo login</h2>
          <p className="muted" style={{ marginTop: 6 }}>No password needed. Pick a role to explore the app.</p>

          <div className="role-pick" role="radiogroup" aria-label="Role">
            <button type="button" role="radio" aria-checked={role === 'worker'} className={`role-card ${role === 'worker' ? 'active' : ''}`} onClick={() => setRole('worker')}>
              <HardHat className="ic" size={24} />
              <b>Worker</b>
              <span className="small muted">Scan, register bags, verify items, inspect storage.</span>
            </button>
            <button type="button" role="radio" aria-checked={role === 'admin'} className={`role-card ${role === 'admin' ? 'active' : ''}`} onClick={() => setRole('admin')}>
              <ShieldCheck className="ic" size={24} />
              <b>Administrator</b>
              <span className="small muted">Everything, plus dashboard, analytics, reports, settings.</span>
            </button>
          </div>

          <Field label="Your name (optional)" error={error}>
            <input className="input" value={name} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder={role === 'admin' ? 'Admin Officer' : settings.workerName} />
          </Field>

          <button className="btn lg" style={{ width: '100%' }} type="submit">Continue as {role === 'admin' ? 'Administrator' : 'Worker'}</button>
          <div style={{ marginTop: 16 }}>
            <Notice type="info">Demo login only. There is no real authentication yet; that comes with the backend.</Notice>
          </div>
          <p className="small" style={{ marginTop: 16 }}><Link to="/">← Back to home</Link></p>
        </form>
      </div>
    </div>
  );
}
