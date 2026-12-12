import { useState } from 'react';
import { api } from '../api';

export default function PartnerPortalModal({ isOpen, onClose, onAuthSuccess }) {
  const [role, setRole] = useState('restaurant'); // 'restaurant' | 'delivery'
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Common login & email OTP
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState('');

  // Phone
  const [phone, setPhone] = useState('');

  // Restaurant register
  const [ownerName, setOwnerName] = useState('');
  const [restaurantName, setRestaurantName] = useState('');
  const [address, setAddress] = useState('');
  const [fssaiNumber, setFssaiNumber] = useState('');

  // Delivery register
  const [riderName, setRiderName] = useState('');
  const [vehicleType, setVehicleType] = useState('EV');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [zone, setZone] = useState('Indiranagar');

  if (!isOpen) return null;

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.login({ email, password });
      if (data.user?.role !== role) {
        throw new Error(`This account is not registered as a ${role} partner.`);
      }
      localStorage.setItem('chefnavi_token', data.token);
      onAuthSuccess(data.user);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSendEmailOtp() {
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address first.');
      return;
    }
    setError('');
    try {
      const res = await api.sendEmailOtp(email.trim(), role);
      setOtpSent(true);
      setDevOtpHint(res.devOtp || '');
    } catch (err) {
      setError(err.message || 'Failed to send Email OTP.');
    }
  }

  async function handleVerifyEmailOtp() {
    setError('');
    try {
      await api.verifyEmailOtp({ email: email.trim(), otp, role });
      setEmailVerified(true);
    } catch (err) {
      setError(err.message || 'Invalid Email OTP.');
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    if (!emailVerified) {
      setError('Please verify your email with OTP before registering.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data =
        role === 'restaurant'
          ? await api.registerRestaurant({
              ownerName,
              email,
              password,
              restaurantName,
              address,
              phone,
              fssaiNumber,
            })
          : await api.registerDelivery({
              name: riderName,
              email,
              password,
              phone,
              vehicleType,
              vehicleNumber,
              zone,
            });
      localStorage.setItem('chefnavi_token', data.token);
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
          <h3 style={{ margin: 0 }}>CHEFNAVI Partner Portal</h3>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <button
            type="button"
            className={`pill ${role === 'restaurant' ? 'active' : ''}`}
            onClick={() => { setRole('restaurant'); setError(''); }}
          >
            🏪 Restaurant Partner
          </button>
          <button
            type="button"
            className={`pill ${role === 'delivery' ? 'active' : ''}`}
            onClick={() => { setRole('delivery'); setError(''); }}
          >
            🛵 Delivery Partner
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <button type="button" className={`toggle-chip ${mode === 'login' ? 'active' : ''}`} onClick={() => setMode('login')}>
            Login
          </button>
          <button type="button" className={`toggle-chip ${mode === 'register' ? 'active' : ''}`} onClick={() => setMode('register')}>
            Register (Email OTP)
          </button>
        </div>

        {error && <div className="error-banner">{error}</div>}

        {mode === 'login' && (
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label>Email</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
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
            <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading}>
              {loading ? 'Signing in...' : `Sign In as ${role === 'restaurant' ? 'Restaurant' : 'Rider'}`}
            </button>
          </form>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegister}>
            {role === 'restaurant' ? (
              <>
                <div className="form-group"><label>Owner Name</label><input required value={ownerName} onChange={(e) => setOwnerName(e.target.value)} /></div>
                <div className="form-group"><label>Restaurant Name</label><input required value={restaurantName} onChange={(e) => setRestaurantName(e.target.value)} /></div>
                <div className="form-group"><label>FSSAI Certificate / License No.</label><input required placeholder="e.g. 11224334000918" value={fssaiNumber} onChange={(e) => setFssaiNumber(e.target.value)} /></div>
                <div className="form-group"><label>Address</label><input required value={address} onChange={(e) => setAddress(e.target.value)} /></div>
              </>
            ) : (
              <>
                <div className="form-group"><label>Rider Name</label><input required value={riderName} onChange={(e) => setRiderName(e.target.value)} /></div>
                <div className="form-group"><label>Vehicle Type</label>
                  <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value)}>
                    <option value="EV">EV</option><option value="Scooter">Scooter</option><option value="Bike">Bike</option>
                  </select>
                </div>
                <div className="form-group"><label>Vehicle No.</label><input required placeholder="e.g. KA-03-EV-4412" value={vehicleNumber} onChange={(e) => setVehicleNumber(e.target.value)} /></div>
                <div className="form-group"><label>Zone</label><input value={zone} onChange={(e) => setZone(e.target.value)} /></div>
              </>
            )}

            <div className="form-group">
              <label>Phone Number</label>
              <input required placeholder="+91 98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>

            <div className="form-group">
              <label>Email (OTP Required)</label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="email"
                  required
                  disabled={emailVerified}
                  placeholder="partner@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{ flex: '1 1 180px', minWidth: 0 }}
                />
                {!emailVerified && (
                  <button type="button" className="btn btn-ghost" onClick={handleSendEmailOtp}>
                    Send OTP
                  </button>
                )}
              </div>
            </div>

            {otpSent && !emailVerified && (
              <div className="form-group">
                <div className="success-banner">OTP sent to your email! Please check your inbox.</div>
                <label>Enter 6-digit Email OTP</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="123456" />
                  <button type="button" className="btn btn-primary" onClick={handleVerifyEmailOtp}>
                    Verify OTP
                  </button>
                </div>
              </div>
            )}

            {emailVerified && <div className="success-banner">✓ Email verified via OTP</div>}

            <div className="form-group">
              <label>Password (min 8 chars)</label>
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
            <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading || !emailVerified}>
              {loading ? 'Creating...' : 'Create Partner Account'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
