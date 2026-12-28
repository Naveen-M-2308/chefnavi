import { useState } from 'react';
import { api } from '../api';
import LocationPicker from './LocationPicker';

export default function PartnerPortalModal({ isOpen, onClose, onAuthSuccess, initialRole = 'restaurant' }) {
  const [role, setRole] = useState(initialRole); // 'restaurant' | 'delivery'
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  // Common login & email OTP
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);

  // Phone
  const [phone, setPhone] = useState('');

  // Restaurant register
  const [ownerName, setOwnerName] = useState('');
  const [restaurantName, setRestaurantName] = useState('');
  const [address, setAddress] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [fssaiNumber, setFssaiNumber] = useState('');

  // Delivery register
  const [riderName, setRiderName] = useState('');
  const [vehicleType, setVehicleType] = useState('EV');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [zone, setZone] = useState('');
  const [licence, setLicence] = useState('');
  const [profileImage, setProfileImage] = useState('');
  const [city, setCity] = useState('');
  const [pinLocation, setPinLocation] = useState({});
  const [showMapPin, setShowMapPin] = useState(false);

  if (!isOpen) return null;

  function resetVerification() {
    setEmailVerified(false);
    setOtpSent(false);
    setOtp('');
    setError('');
    setNotice('');
  }

  function selectRole(next) {
    if (next === role) return;
    resetVerification();
    setRole(next);
  }

  function editEmail(event) {
    resetVerification();
    setEmail(event.target.value);
  }

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await (role === 'delivery' ? api.riderLogin : api.login)({ email, password, portal: role });
      if (data.user?.role !== role) {
        throw new Error(`This account is not registered as a ${role} partner.`);
      }
      if (data.pendingApproval) {
        setMode('login');
        setNotice(data.message || 'Account created! Waiting for Admin approval before you can access the Partners Portal.');
        return;
      }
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
      await api.sendEmailOtp(email.trim(), role);
      setOtpSent(true);
    } catch (err) {
      setError(err.message || 'Failed to send Email OTP.');
    }
  }

  async function handleVerifyEmailOtp() {
    setError('');
    try {
      const result = await api.verifyEmailOtp({ email: email.trim(), otp, role });
      setEmailVerified(result.verificationId);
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
    const cleanPhoneDigits = phone.replace(/[\s\-().+]/g, '');
    const validPhone = /^(?:91|0)?[6-9]\d{9}$/.test(cleanPhoneDigits);
    if (!validPhone) {
      setError('Enter a valid 10-digit Indian mobile number (+91).');
      return;
    }
    if (role === 'restaurant' && !/^6\d{5}$/.test(pinCode.trim())) {
      setError('Enter a valid 6-digit Tamil Nadu PIN code (starts with 6).');
      return;
    }
    const pinLat = Number.isFinite(pinLocation?.lat) ? pinLocation.lat : pinLocation?.coordinates?.[1];
    const pinLng = Number.isFinite(pinLocation?.lng) ? pinLocation.lng : pinLocation?.coordinates?.[0];
    const hasCoords = Number.isFinite(pinLat) && Number.isFinite(pinLng);
    setError('');
    setLoading(true);
    try {
      const data =
        role === 'restaurant'
          ? await api.registerRestaurant({
              ownerName,
              verificationId: emailVerified,
              email,
              password,
              restaurantName,
              city,
              pinCode: pinCode.trim(),
              address,
              phone,
              fssaiNumber,
              ...(hasCoords ? { pickupLocation: { lat: pinLat, lng: pinLng } } : {}),
            })
          : await api.registerDelivery({
              name: riderName,
              email,
              password,
              phone,
              vehicleType,
              vehicleNumber,
              drivingLicence: licence,
              profileImage,
              verificationId: emailVerified,
              zone,
              ...(hasCoords ? { location: { lat: pinLat, lng: pinLng } } : {}),
            });
      if (data.pendingApproval) {
        setEmailVerified(false);
        setOtpSent(false);
        setMode('login');
        setNotice(data.message || 'Account created! Waiting for Admin approval before you can access the Partners Portal.');
        return;
      }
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
            onClick={() => selectRole('restaurant')}
          >
            🏪 Restaurant Partner
          </button>
          <button
            type="button"
            className={`pill ${role === 'delivery' ? 'active' : ''}`}
            onClick={() => selectRole('delivery')}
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
        {notice && (
          <div style={{ background: '#FEF3C7', color: '#92400E', border: '1px solid #F59E0B', padding: '10px 12px', borderRadius: 10, fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
            {notice}
          </div>
        )}

        {mode === 'login' && (
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label>Email</label>
              <input type="email" required value={email} onChange={editEmail} />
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
                <div className="form-group"><label>City (Tamil Nadu)</label><input required value={city} onChange={e => setCity(e.target.value)} /></div>
                <div className="form-group"><label>PIN Code (6 digits)</label><input required maxLength={6} inputMode="numeric" pattern="6[0-9]{5}" placeholder="e.g. 641001" value={pinCode} onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))} /></div>
                <div className="form-group"><label>FSSAI Certificate / License No.</label><input required placeholder="e.g. 11224334000918" value={fssaiNumber} onChange={(e) => setFssaiNumber(e.target.value)} /></div>
                <div className="form-group"><label>Address</label><input required value={address} onChange={(e) => setAddress(e.target.value)} /></div>
                <div className="form-group">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowMapPin((v) => !v)}>
                    📍 {showMapPin ? 'Hide Map Pin' : 'Pin Restaurant on Map'}
                  </button>
                  {showMapPin && (
                    <div style={{ marginTop: 8 }}>
                      <LocationPicker
                        value={pinLocation}
                        onChange={(loc) => {
                          setPinLocation(loc);
                          if (loc.city && !city) setCity(loc.city);
                          if (loc.postalCode && /^6\d{5}$/.test(loc.postalCode)) setPinCode(loc.postalCode);
                          if (loc.formattedAddress && !address) setAddress(loc.formattedAddress);
                        }}
                      />
                    </div>
                  )}
                </div>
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
                <div className="form-group">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowMapPin((v) => !v)}>
                    📍 {showMapPin ? 'Hide Map Pin' : 'Pin Operating Location on Map'}
                  </button>
                  {showMapPin && (
                    <div style={{ marginTop: 8 }}>
                      <LocationPicker
                        value={pinLocation}
                        onChange={(loc) => {
                          setPinLocation(loc);
                          const detectedZone = [loc.area || loc.village, loc.city || loc.district].filter(Boolean).join(', ');
                          if (detectedZone) setZone(detectedZone);
                        }}
                      />
                    </div>
                  )}
                </div>
                <label className="form-group">Driving licence number
                  <input required minLength={5} maxLength={40} value={licence} onChange={e => setLicence(e.target.value)} />
                </label>
                <label className="form-group">Profile photo
                  <input type="file" required accept="image/png,image/jpeg,image/webp" onChange={async event => {
                    const file = event.target.files[0];
                    setProfileImage('');
                    if (!file) return;
                    try {
                      const img = await createImageBitmap(file);
                      const canvas = document.createElement('canvas');
                      const ratio = Math.min(1, 420 / Math.max(img.width, img.height));
                      canvas.width = img.width * ratio;
                      canvas.height = img.height * ratio;
                      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                      img.close();
                      setProfileImage(canvas.toDataURL('image/jpeg', 0.83));
                    } catch { setError('Please choose a readable photo.'); }
                  }} />
                </label>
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
                  disabled={Boolean(emailVerified)}
                  placeholder="partner@example.com"
                  value={email}
                  onChange={editEmail}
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

            {emailVerified && <div className="success-banner">✓ Email verified via OTP
              <button type="button" className="btn btn-ghost" onClick={resetVerification}>Change email</button>
            </div>}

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
