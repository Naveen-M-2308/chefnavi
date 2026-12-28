import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export default function AuthModal({ isOpen, onClose, onAuthSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'email_otp'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminCode, setAdminCode] = useState(null);
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const googleBtnRef = useRef(null);

  useEffect(() => {
    if (!isOpen || !GOOGLE_CLIENT_ID || !googleBtnRef.current) return;

    function initGoogle() {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return;
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response) => {
          if (!response?.credential) return;
          setError('');
          setLoading(true);
          try {
            const data = await api.googleLogin(response.credential);
            onAuthSuccess(data.user);
            onClose();
          } catch (err) {
            setError(err.message);
          } finally {
            setLoading(false);
          }
        },
      });
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: '100%',
        text: 'continue_with',
        shape: 'pill',
      });
    }

    if (window.google?.accounts?.id) {
      initGoogle();
    } else {
      if (!document.querySelector('script[src*="accounts.google.com/gsi/client"]')) {
        const s = document.createElement('script');
        s.src = 'https://accounts.google.com/gsi/client';
        s.async = true;
        s.defer = true;
        document.head.appendChild(s);
      }
      const timer = setInterval(() => {
        if (window.google?.accounts?.id) {
          clearInterval(timer);
          initGoogle();
        }
      }, 200);
      return () => clearInterval(timer);
    }
  }, [isOpen, onAuthSuccess, onClose]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data =
        mode === 'login'
          ? await api.login({ email, password, adminCode })
          : await api.register({ name, email, password, phone, address });
      if (data.adminCodeRequired) return setAdminCode('');
      setAdminCode(null);
      onAuthSuccess(data.user);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSendEmailOtp() {
    setError('');
    try {
      await api.sendEmailOtp(email, 'customer');
      setOtpSent(true);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleVerifyEmailOtp(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.verifyEmailOtp({ email, otp, role: 'customer', name });
      onAuthSuccess(data.user);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="overlay center" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 style={{ margin: 0 }}>
            {mode === 'login' ? 'Sign in to CHEFNAVI' : 'Create CHEFNAVI Account'}
          </h3>
          <button className="close-btn" onClick={onClose}>
            ×
          </button>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <div style={{ marginBottom: 16 }}>
          <div ref={googleBtnRef} style={{ display: 'flex', justifyContent: 'center' }} />
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            margin: '12px 0 16px',
            color: 'var(--ink-muted)',
            fontSize: 12,
          }}
        >
          <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
          <span>OR</span>
          <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`toggle-chip ${mode !== 'email_otp' ? 'active' : ''}`}
            onClick={() => { setMode('login'); setError(''); }}
          >
            Password
          </button>
          <button
            type="button"
            className={`toggle-chip ${mode === 'email_otp' ? 'active' : ''}`}
            onClick={() => { setMode('email_otp'); setError(''); }}
          >
            Email OTP
          </button>
        </div>

        {mode === 'email_otp' ? (
          <form onSubmit={handleVerifyEmailOtp}>
            <div className="form-group">
              <label>Email</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <button type="button" className="btn btn-ghost" onClick={handleSendEmailOtp}>
                  Send OTP
                </button>
              </div>
            </div>
            {otpSent && (
              <>
                <div className="success-banner">OTP sent to your email! Please check your inbox.</div>
                <div className="form-group">
                  <label>Enter 6-digit OTP</label>
                  <input required value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="123456" />
                </div>
                <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading}>
                  {loading ? 'Verifying...' : 'Verify & Sign In'}
                </button>
              </>
            )}
          </form>
        ) : (
        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="form-group">
              <label>Full Name</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          )}

          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              required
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
                minLength={8}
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

          {mode === 'login' && adminCode !== null && <div className="form-group">
            <label>Administrator code sent by email
              <input required autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6}
                value={adminCode} onChange={e => setAdminCode(e.target.value)} />
            </label>
            <button className="btn btn-ghost" type="button" onClick={() => setAdminCode(null)}>Start again</button>
          </div>}
          {mode === 'register' && (
            <>
              <div className="form-group">
                <label>Phone</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div className="form-group">
                <label>Default Address</label>
                <input value={address} onChange={(e) => setAddress(e.target.value)} />
              </div>
            </>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center' }}
            disabled={loading}
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>

          <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--ink-muted)', textAlign: 'center', lineHeight: 1.5 }}>
            By continuing, you agree to our{' '}
            <Link to="/terms-of-service" onClick={onClose} style={{ color: 'var(--accent)', fontWeight: 600 }}>
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link to="/privacy-policy" onClick={onClose} style={{ color: 'var(--accent)', fontWeight: 600 }}>
              Privacy Policy
            </Link>
            .
          </p>
        </form>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14, fontSize: 13 }}>
          <button
            type="button"
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--accent)',
              cursor: 'pointer',
              fontWeight: 600,
            }}
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError('');
            }}
          >
            {mode === 'login' ? 'Need an account? Register' : 'Already have an account? Sign in'}
          </button>
        </div>
      </div>
    </div>
  );
}
