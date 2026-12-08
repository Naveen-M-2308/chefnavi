import { useState } from 'react';
import { api } from '../api';

export default function PartnerPortalModal({ isOpen, onClose, onAuthSuccess }) {
  const [role, setRole] = useState('restaurant'); // 'restaurant' | 'delivery'
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Common login
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Phone + OTP (required for Register only)
  const [regionCode, setRegionCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState('');

  // Restaurant register
  const [ownerName, setOwnerName] = useState('');
  const [restaurantName, setRestaurantName] = useState('');
  const [address, setAddress] = useState('');

  // Delivery register
  const [riderName, setRiderName] = useState('');
  const [vehicleType, setVehicleType] = useState('EV');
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

  const TRUECALLER_KEY =
    import.meta.env.VITE_TRUECALLER_CLIENT_ID || 'g4g0ygyfvenspkjp-jijzwdrxnjyesihcuegi73savu';

  function handleTruecallerVerify() {
    setError('');
    if (!TRUECALLER_KEY) {
      setError('Truecaller Client ID not configured.');
      return;
    }
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (!isMobile) {
      setError('Truecaller verification only works on mobile browsers with the Truecaller app installed. Please use "Send OTP" on desktop.');
      return;
    }
    const nonce = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const origin = window.location.origin;
    const url =
      `truecallersdk://truesdk/web_verify?type=btmsheet` +
      `&requestNonce=${encodeURIComponent(nonce)}` +
      `&partnerKey=${encodeURIComponent(TRUECALLER_KEY)}` +
      `&partnerName=CHEFNAVI` +
      `&lang=en` +
      `&privacyUrl=${encodeURIComponent(`${origin}/privacy`)}` +
      `&termsUrl=${encodeURIComponent(`${origin}/terms`)}` +
      `&loginPrefix=continue&loginSuffix=login&ctaPrefix=continuewith` +
      `&ctaColor=%23e85d2a&ctaTextColor=%23ffffff&btnShape=round&skipOption=useanothernum`;
    window.location.href = url;
    setTimeout(() => {
      if (!document.hidden) {
        setError('Truecaller app did not open. Ensure Truecaller is installed on your phone or use "Send OTP".');
      }
    }, 1500);
  }

  async function handleSendOtp() {
    setError('');
    try {
      const fullPhone = phone.trim().startsWith('+') ? phone.trim() : `${regionCode}${phone.trim()}`;
      const res = await api.sendOtp(fullPhone, role);
      setOtpSent(true);
      setDevOtpHint(res.devOtp || '');
    } catch (err) {
      setError(err.message || 'Failed to send OTP.');
    }
  }

  async function handleVerifyOtp() {
    setError('');
    try {
      const fullPhone = phone.trim().startsWith('+') ? phone.trim() : `${regionCode}${phone.trim()}`;
      await api.verifyOtp({ phone: fullPhone, otp, role });
      setPhoneVerified(true);
    } catch (err) {
      setError(err.message || 'Invalid OTP.');
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    if (!phoneVerified) {
      setError('Please verify your phone number with OTP before registering.');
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
            })
          : await api.registerDelivery({
              name: riderName,
              email,
              password,
              phone,
              vehicleType,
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
            Register (OTP Verified)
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
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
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
                <div className="form-group"><label>Zone</label><input value={zone} onChange={(e) => setZone(e.target.value)} /></div>
              </>
            )}

            <div className="form-group">
              <label>Region & Phone Number (OTP Required)</label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <select
                  disabled={phoneVerified}
                  value={regionCode}
                  onChange={(e) => setRegionCode(e.target.value)}
                  style={{ width: 110, flexShrink: 0 }}
                >
                  <option value="+91">🇮🇳 +91</option>
                  <option value="+1">🇺🇸 +1</option>
                  <option value="+44">🇬🇧 +44</option>
                  <option value="+971">🇦🇪 +971</option>
                  <option value="+65">🇸🇬 +65</option>
                  <option value="+61">🇦🇺 +61</option>
                </select>
                <input
                  required
                  disabled={phoneVerified}
                  placeholder="9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  style={{ flex: '1 1 160px', minWidth: 0 }}
                />
                {!phoneVerified && (
                  <div style={{ display: 'flex', gap: 8, flexBasis: '100%', marginTop: 4 }}>
                    <button type="button" className="btn btn-ghost" style={{ flex: 1, justifyContent: 'center' }} onClick={handleSendOtp}>
                      Send OTP
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={handleTruecallerVerify}
                      aria-label="Verify with Truecaller"
                      title="Verify with Truecaller (Mobile)"
                      style={{
                        borderColor: '#0087FF',
                        color: '#0087FF',
                        padding: '8px 16px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 13.86c-.36.98-1.76 1.72-2.66 1.82-.74.08-1.66-.18-3.68-.98-2.96-1.18-4.88-4.14-5.02-4.34-.14-.2-1.2-1.6-1.2-3.04 0-1.44.74-2.14 1.02-2.44.28-.3.6-.38.8-.38h.58c.18 0 .44-.06.68.52.26.62.88 2.14.96 2.3.08.16.12.34.02.54-.1.2-.16.32-.3.5-.14.18-.3.4-.42.54-.14.14-.28.3-.12.58.16.28.72 1.18 1.54 1.92 1.06.94 1.94 1.24 2.22 1.38.28.14.44.12.6-.06.16-.18.7-.82.88-1.1.18-.28.38-.24.64-.14.26.1 1.66.78 1.94.92.28.14.48.2.54.32.08.12.08.7-.28 1.68z" />
                      </svg>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {otpSent && !phoneVerified && (
              <div className="form-group">
                <div className="success-banner">
                  {devOtpHint ? `OTP: ${devOtpHint}` : 'OTP sent to your phone via SMS!'}
                </div>
                <label>Enter 6-digit OTP</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="123456" />
                  <button type="button" className="btn btn-primary" onClick={handleVerifyOtp}>
                    Verify OTP
                  </button>
                </div>
              </div>
            )}

            {phoneVerified && <div className="success-banner">✓ Phone number verified via OTP</div>}

            <div className="form-group"><label>Email</label><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div className="form-group"><label>Password (min 8 chars)</label><input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading || !phoneVerified}>
              {loading ? 'Creating...' : 'Create Partner Account'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
