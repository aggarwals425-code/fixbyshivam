import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Lock, Mail, ArrowRight, Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
import { getErrorMessage } from '../utils/format';

export default function LoginPage() {
  const { user, login } = useAuth();
  const toast = useToast();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const isDev = import.meta.env.DEV;
  const [email, setEmail] = useState(isDev ? 'owner@shivammobile.in' : '');
  const [password, setPassword] = useState(isDev ? 'Admin@123' : '');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login(email, password);
      toast.success('Welcome back to Smart Billing!');
      navigate('/');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Login failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        position: 'relative',
        background:
          theme === 'dark'
            ? 'radial-gradient(circle at top, #18181b 0%, #050507 65%)'
            : 'radial-gradient(circle at top, #e4e4e7 0%, #f4f4f6 65%)',
      }}
    >
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={toggleTheme}
        style={{ position: 'absolute', top: 18, right: 18 }}
      >
        {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
      </button>
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: 420,
          padding: 32,
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div
            style={{
              width: 82,
              height: 82,
              borderRadius: 18,
              background: '#000000',
              border: '1px solid var(--border)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 14,
              overflow: 'hidden',
              boxShadow: '0 10px 26px rgba(0, 0, 0, 0.25)',
            }}
          >
            <img src="/logo.jpg" alt="Shivam Mobile FixByShivam" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
          <h2 style={{ margin: '0 0 6px', fontSize: 22, fontWeight: 800 }}>Shivam Mobile Solutions</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)' }}>
            FixByShivam — Billing & Repair Management
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
          <div className="form-group">
            <label className="form-label">Owner Email</label>
            <div style={{ position: 'relative' }}>
              <Mail
                size={16}
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
              />
              <input
                type="email"
                className="form-control"
                style={{ paddingLeft: 36 }}
                placeholder="owner@shivammobile.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <div style={{ position: 'relative' }}>
              <Lock
                size={16}
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
              />
              <input
                type="password"
                className="form-control"
                style={{ paddingLeft: 36 }}
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: 11 }} disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign In to Dashboard'}
            <ArrowRight size={16} />
          </button>
        </form>

        {isDev && (
          <div
            style={{
              marginTop: 18,
              padding: 12,
              borderRadius: 8,
              background: 'var(--surface-muted)',
              border: '1px solid var(--border)',
              fontSize: 12,
              color: 'var(--text-muted)',
            }}
          >
            <strong>Development Demo Credentials:</strong>
            <div>Email: <code>owner@shivammobile.in</code></div>
            <div>Password: <code>Admin@123</code></div>
          </div>
        )}
      </div>
    </div>
  );
}
