import { useEffect, useState } from 'react';
import { api } from '../api';
import LocationPicker, { hasEntrance } from './LocationPicker';

const DEFAULT_AVATARS = {
  male: `data:image/svg+xml;utf8,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="50" fill="#fdebe3"/><circle cx="50" cy="36" r="17" fill="#e85d2a"/><path d="M22 86c0-16 12.5-26 28-26s28 10 28 26" fill="#e85d2a"/><path d="M33 30c2-11 10-16 17-16 8 0 15 5 17 16-4-4-10-6-17-6s-13 2-17 6z" fill="#16161a"/></svg>'
  )}`,
  female: `data:image/svg+xml;utf8,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="50" fill="#fdebe3"/><path d="M30 42c0-16 9-26 20-26s20 10 20 26v14H30V42z" fill="#16161a"/><circle cx="50" cy="38" r="16" fill="#e85d2a"/><path d="M22 86c0-15 12.5-25 28-25s28 10 28 25" fill="#e85d2a"/></svg>'
  )}`,
  other: `data:image/svg+xml;utf8,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="50" fill="#fdebe3"/><circle cx="50" cy="37" r="16" fill="#e85d2a"/><path d="M22 86c0-15 12.5-25 28-25s28 10 28 25" fill="#e85d2a"/></svg>'
  )}`,
};

export default function ProfileModal({ isOpen, onClose, user, onUserUpdated, onOpenOrders, onLogout, onResetTheme }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [gender, setGender] = useState('male');
  const [avatar, setAvatar] = useState('');
  const [addresses, setAddresses] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [newAddr, setNewAddr] = useState({ label: 'Home' });
  const [addingAddress, setAddingAddress] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !user) return;
    setName(user.name || '');
    setPhone(user.phone || '');
    setAddress(user.address || '');
    setGender(user.gender || 'male');
    setAvatar(user.avatar || '');
    setEditing(false);
    setSessions([]);
    setMsg('');
    setError('');
    api.getAddresses().then((res) => setAddresses(res.addresses || [])).catch(() => {});
  }, [isOpen, user]);

  if (!isOpen || !user) return null;

  const avatarSrc = avatar || user.avatar || DEFAULT_AVATARS[gender] || DEFAULT_AVATARS.male;

  async function handleSaveProfile(e) {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const res = await api.updateProfile({ name, phone, address, gender, avatar });
      onUserUpdated(res.user);
      setEditing(false);
      setMsg('Profile updated!');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddAddress(e) {
    e.preventDefault();
    setError('');
    try {
      if (!hasEntrance(newAddr)) return;
      await api.addAddress({ label: newAddr.label, phone: newAddr.phone || phone, deliveryLocation: newAddr });
      setNewAddr({ label: 'Home' });
      setAddingAddress(false);
      const res = await api.getAddresses();
      setAddresses(res.addresses || []);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="overlay center" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img
              src={avatarSrc}
              alt=""
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = DEFAULT_AVATARS[gender] || DEFAULT_AVATARS.male;
              }}
              style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--accent)' }}
            />
            <div>
              <h3 style={{ margin: 0 }}>{user.name}</h3>
              <small style={{ color: 'var(--ink-muted)' }}>{user.email} · {user.role}</small>
            </div>
          </div>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        {error && <div className="error-banner">{error}</div>}
        {msg && <div className="success-banner">{msg}</div>}

        {!editing ? (
          <div className="order-card" style={{ marginBottom: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong>Profile Details</strong>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>
                ✏️ Edit Profile
              </button>
            </div>
            <div style={{ fontSize: 13.5, lineHeight: 1.7 }}>
              <div><strong>Gender:</strong> {gender === 'female' ? 'Female' : gender === 'other' ? 'Other' : 'Male'}</div>
              <div><strong>Phone:</strong> {user.phone || 'Not added'}</div>
              <div><strong>Address:</strong> {user.address || 'Not added'}</div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSaveProfile} style={{ marginBottom: 18 }}>
            <div className="form-group">
              <label>Full Name</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Gender (Default Avatar)</label>
              <select value={gender} onChange={(e) => setGender(e.target.value)}>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="form-group">
              <label>Profile Image URL</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input value={avatar} onChange={(e) => setAvatar(e.target.value)} placeholder="https://..." />
                {(avatar || user.avatar) && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ color: 'var(--nonveg)', flexShrink: 0 }}
                    onClick={async () => {
                      setAvatar('');
                      try {
                        const res = await api.updateProfile({ name, phone, address, gender, avatar: '' });
                        onUserUpdated(res.user);
                        setMsg('Profile image removed.');
                      } catch (err) {
                        setError(err.message);
                      }
                    }}
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            <div className="form-group">
              <label>Phone Number</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
            </div>
            <div className="form-group">
              <label>Default Delivery Address</label>
              <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House/Flat, Street, Area" />
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn btn-ghost" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setEditing(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" style={{ flex: 2, justifyContent: 'center' }}>
                Save Changes
              </button>
            </div>
          </form>
        )}

        <h4 style={{ margin: '14px 0 10px' }}>Saved Delivery Addresses</h4>
        {addresses.map((a) => (
          <div key={a._id} className="order-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <strong>{a.label}</strong> · {a.street}, {a.city} - {a.pincode}
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: 'var(--nonveg)' }}
              onClick={() => api.deleteAddress(a._id).then(() => setAddresses((prev) => prev.filter((x) => x._id !== a._id)))}
            >
              Delete
            </button>
          </div>
        ))}

        {!addingAddress ? <button type="button" className="btn btn-ghost" onClick={() => setAddingAddress(true)}>+ Add Address</button> :
        <form onSubmit={handleAddAddress} className="form-group">
          <select value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })}>
            <option value="Home">Home</option>
            <option value="Work">Work</option>
            <option value="Other">Other</option>
          </select>
          <label>Contact phone
            <input required type="tel" value={newAddr.phone ?? phone} onChange={e => setNewAddr({ ...newAddr, phone: e.target.value })} />
          </label>
          <LocationPicker value={newAddr} onChange={setNewAddr} />
          <button type="submit" className="btn btn-primary" disabled={!hasEntrance(newAddr)}>Save address</button>
          <button type="button" className="btn btn-ghost" onClick={() => setAddingAddress(false)}>Cancel</button>
        </form>}

        <div style={{ display: 'flex', gap: 10, marginTop: 22, paddingTop: 14, borderTop: '1px solid var(--border)', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => {
              onClose();
              onOpenOrders();
            }}
          >
            📦 Track Orders
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={async () => {
              onResetTheme?.();
              setAvatar('');
              setGender('male');
              try {
                const res = await api.updateProfile({ name, phone, address, gender: 'male', avatar: '' });
                onUserUpdated(res.user);
                setMsg('Theme and profile image reset to default.');
              } catch (err) {
                setError(err.message);
              }
            }}
          >
            ↺ Reset Theme & Image
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ flex: 1, justifyContent: 'center', color: 'var(--nonveg)' }}
            onClick={() => {
              onClose();
              onLogout();
            }}
          >
            Sign Out
          </button>
          <button className="btn btn-ghost" onClick={() => api.sessions().then(r => setSessions(r.sessions)).catch(e => setMsg(e.message))}>
            Signed-in devices
          </button>
          {sessions.map((s, i) => <small key={i} style={{ overflowWrap: 'anywhere' }}>
            {s.current ? 'This device · ' : ''}{new Date(s.createdAt).toLocaleString()} · {s.device}
          </small>)}
          <button className="btn btn-ghost" onClick={() => { onLogout(true); onClose(); }}>Sign out everywhere</button>
        </div>
      </div>
    </div>
  );
}
