import { useState } from 'react';
import { api } from '../api';

export default function AdminLogin({ onLoginSuccess, onBackToStore }) {
  const [adminCode, setAdminCode] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.login({ email: email.trim(), password, adminCode, portal: 'admin' });
      if (data.adminCodeRequired) return setAdminCode('');
      if (data.user?.role !== 'admin') {
        setError('Access denied. Admin privileges are required.');
        setLoading(false);
        return;
      }
      onLoginSuccess(data.user);
    } catch (err) {
      setError(err.message || 'Invalid admin credentials.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background: 'linear-gradient(135deg, #16161a 0%, #2a1e1a 100%)',
        padding: 20,
      }}
    >
      <div className="modal" style={{ maxWidth: 420, width: '100%' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
          <div className="brand-mark">C</div>
          <div>
            <h2 style={{ margin: 0, fontSize: 20 }}>CHEFNAVI Admin</h2>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-muted)' }}>
              Sign in with your administrator credentials
            </p>
          </div>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Admin Email / Username</label>
            <input
              type="email"
              required
              autoFocus
              placeholder="admin@chefnavi.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>Password</label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Enter admin password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ paddingRight: 64 }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--accent)',
                  fontWeight: 600,
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          {adminCode !== null && (
            <div className="form-group">
              <label htmlFor="admin-mfa-code">Administrator Email Code</label>
              <input
                id="admin-mfa-code"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="one-time-code"
                autoFocus
                required
                placeholder="Enter 6-digit OTP"
                value={adminCode}
                onChange={(e) => setAdminCode(e.target.value)}
                style={{ letterSpacing: '0.2em', fontWeight: 600 }}
              />
              <small style={{ display: 'block', marginTop: 4, fontSize: 12, color: 'var(--ink-muted)' }}>
                Check your inbox for the 6-digit verification code.
              </small>
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center', marginTop: 6 }}
            disabled={loading}
          >
            {loading ? 'Verifying...' : 'Sign In to Admin Panel'}
          </button>
        </form>

        <button
          type="button"
          className="btn btn-ghost"
          style={{ width: '100%', justifyContent: 'center', marginTop: 12 }}
          onClick={onBackToStore}
        >
          ← Back to Storefront
        </button>
      </div>
    </div>
  );
}
