import { useEffect, useState } from 'react';
import { api } from '../api';

const DELIVERY_STEPS = [
  'Order Accepted',
  'Reached Restaurant',
  'Order Picked Up',
  'On the Way',
  'Delivered',
];

export default function DeliveryDashboard({ onClose, onLogout }) {
  const [tab, setTab] = useState('deliveries');
  const [data, setData] = useState(null);
  const [profile, setProfile] = useState(null);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [acceptedPopup, setAcceptedPopup] = useState(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [showRouteMap, setShowRouteMap] = useState(false);
  const [rideStarted, setRideStarted] = useState(false);

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  }

  async function load() {
    setError('');
    try {
      const res = await api.deliveryDashboard();
      setData(res);
      setProfile(res.partner);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  // Stream live GPS location while rider has an active Out for Delivery order
  useEffect(() => {
    const activeOrder = data?.orders?.find((o) => o.status === 'Out for Delivery');
    if (!activeOrder || !navigator.geolocation) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        api
          .deliveryUpdateLocation(activeOrder._id, pos.coords.latitude, pos.coords.longitude)
          .catch(() => {});
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [data?.orders]);

  async function handleStatus(orderId, deliveryStatus) {
    try {
      let deliveryOtp = '';
      if (deliveryStatus === 'Delivered') {
        deliveryOtp = window.prompt('Enter the customer 4-digit Delivery OTP to complete:');
        if (!deliveryOtp) return;
      }
      await api.deliveryUpdateOrder(orderId, deliveryStatus, deliveryOtp);
      notify(`Status updated: ${deliveryStatus}`);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    try {
      await api.deliveryUpdateProfile(profile);
      notify('Profile & bank details saved.');
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="brand-mark">D</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>Delivery Partner</div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>
              {data?.partner?.name || 'CHEFNAVI Rider'}
            </div>
          </div>
        </div>

        <nav className="admin-nav">
          <button className={`admin-nav-btn ${tab === 'deliveries' ? 'active' : ''}`} onClick={() => setTab('deliveries')}>
            <span>🛵</span><span>Assigned Deliveries</span>
          </button>
          <button className={`admin-nav-btn ${tab === 'earnings' ? 'active' : ''}`} onClick={() => setTab('earnings')}>
            <span>💰</span><span>Earnings & History</span>
          </button>
          <button className={`admin-nav-btn ${tab === 'profile' ? 'active' : ''}`} onClick={() => setTab('profile')}>
            <span>🏦</span><span>Profile & Bank Details</span>
          </button>
        </nav>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button className="btn btn-ghost admin-exit-btn" onClick={onClose}>← Storefront</button>
          <button className="btn btn-ghost admin-exit-btn" onClick={onLogout}>Sign Out</button>
        </div>
      </aside>

      <main className="admin-main">
        <div className="admin-topbar">
          <h2 style={{ margin: 0 }}>
            {tab === 'deliveries' ? 'Assigned Deliveries' : tab === 'earnings' ? 'Earnings Dashboard' : 'Rider Profile & Bank'}
          </h2>
          {toast && <span className="admin-toast">{toast}</span>}
        </div>
        {error && <div className="error-banner">{error}</div>}

        {data && (
          <div className="kpi-grid">
            <div className="kpi-card"><span>Active Deliveries</span><strong>{data.stats.assignedCount}</strong></div>
            <div className="kpi-card"><span>Delayed (&gt;30m)</span><strong style={{ color: 'var(--nonveg)' }}>{data.orders.filter((o) => o.status !== 'Delivered' && o.status !== 'Cancelled' && (Date.now() - new Date(o.createdAt).getTime()) > 30 * 60 * 1000).length}</strong></div>
            <div className="kpi-card"><span>Completed</span><strong>{data.stats.completedCount}</strong></div>
            <div className="kpi-card"><span>Total Earnings</span><strong>₹{data.stats.earnings}</strong></div>
            <div className="kpi-card"><span>Availability</span><strong>{data.partner?.status || 'Available'}</strong></div>
          </div>
        )}

        {tab === 'deliveries' && data && (
          <>
            {data.availableOrders?.length > 0 && (
              <div className="admin-card table-wrap" style={{ marginBottom: 18, borderColor: 'var(--veg)' }}>
                <h4 style={{ color: 'var(--veg)' }}>🟢 Available Orders (Self-Accept)</h4>
                <table className="admin-table">
                  <thead>
                    <tr><th>Order #</th><th>Customer &amp; Address</th><th>Items</th><th>Amount</th><th>Action</th></tr>
                  </thead>
                  <tbody>
                    {data.availableOrders.map((o) => (
                      <tr key={o._id}>
                        <td><strong>#{o.orderNumber}</strong></td>
                        <td>
                          <div>{o.customerInfo?.name} ({o.customerInfo?.phone})</div>
                          <small style={{ color: 'var(--ink-muted)' }}>{o.customerInfo?.address}, {o.customerInfo?.city}</small>
                        </td>
                        <td style={{ fontSize: 12, maxWidth: 200 }}>
                          {o.items?.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                        </td>
                        <td><strong>₹{o.total}</strong> ({o.paymentMethod})</td>
                        <td>
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() =>
                              api.deliveryAcceptOrder(o._id)
                                .then((res) => {
                                  notify(`Accepted #${o.orderNumber}`);
                                  setAcceptedPopup(res.order || o);
                                  load();
                                })
                                .catch((e) => setError(e.message))
                            }
                          >
                            Accept Order
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {data.orders.some((o) => o.status !== 'Delivered' && o.status !== 'Cancelled' && (Date.now() - new Date(o.createdAt).getTime()) > 30 * 60 * 1000) && (
              <div className="admin-card table-wrap" style={{ marginBottom: 18, borderColor: 'var(--nonveg)' }}>
                <h4 style={{ color: 'var(--nonveg)' }}>⚠️ Delayed Orders (&gt;30 mins)</h4>
                <table className="admin-table">
                  <thead>
                    <tr><th>Order #</th><th>Customer &amp; Address</th><th>Elapsed</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {data.orders
                      .filter((o) => o.status !== 'Delivered' && o.status !== 'Cancelled' && (Date.now() - new Date(o.createdAt).getTime()) > 30 * 60 * 1000)
                      .map((o) => (
                        <tr key={o._id}>
                          <td>
                            <button
                              type="button"
                              onClick={() => { setOtpRequested(false); setOtpInput(''); setAcceptedPopup(o); }}
                              style={{ background: 'none', border: 'none', color: 'var(--accent)', fontWeight: 700, cursor: 'pointer', padding: 0 }}
                            >
                              #{o.orderNumber}
                            </button>
                          </td>
                          <td>{o.customerInfo?.name} · {o.customerInfo?.address}</td>
                          <td style={{ color: 'var(--nonveg)', fontWeight: 700 }}>
                            {Math.floor((Date.now() - new Date(o.createdAt).getTime()) / 60000)} min ago
                          </td>
                          <td><span className="status-pill">{o.deliveryStatus || o.status}</span></td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="admin-card table-wrap">
              <h4>Recent &amp; Assigned Deliveries</h4>
            <table className="admin-table">
              <thead>
                <tr><th>Order #</th><th>Customer &amp; Delivery Address</th><th>Items</th><th>Amount</th><th>Delivery Status</th><th>Update Step</th></tr>
              </thead>
              <tbody>
                {data.orders.filter((o) => o.status !== 'Delivered' && o.status !== 'Cancelled').map((o) => (
                  <tr key={o._id}>
                    <td>
                      <button
                        type="button"
                        onClick={() => { setOtpRequested(false); setOtpInput(''); setAcceptedPopup(o); }}
                        style={{ background: 'none', border: 'none', color: 'var(--accent)', fontWeight: 700, cursor: 'pointer', padding: 0 }}
                      >
                        #{o.orderNumber}
                      </button>
                    </td>
                    <td>
                      <div>{o.customerInfo?.name} ({o.customerInfo?.phone})</div>
                      <small style={{ color: 'var(--ink-muted)' }}>{o.customerInfo?.address}, {o.customerInfo?.city}</small>
                    </td>
                    <td style={{ fontSize: 12, maxWidth: 200 }}>
                      {o.items?.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                    </td>
                    <td>₹{o.total} ({o.paymentMethod})</td>
                    <td><span className="status-pill">{o.deliveryStatus || 'Pending Assignment'}</span></td>
                    <td>
                      <select
                        value={o.deliveryStatus || 'Pending Assignment'}
                        onChange={(e) => handleStatus(o._id, e.target.value)}
                      >
                        <option value="Pending Assignment">Pending Assignment</option>
                        {DELIVERY_STEPS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                        <option value="Rejected">Reject</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}

        {tab === 'earnings' && data && (
          <div className="admin-card table-wrap">
            <h4>Completed Delivery History</h4>
            <table className="admin-table">
              <thead><tr><th>Order #</th><th>Customer</th><th>Payout</th><th>Status</th></tr></thead>
              <tbody>
                {data.orders.filter((o) => o.status === 'Delivered').map((o) => (
                  <tr key={o._id}>
                    <td>#{o.orderNumber}</td>
                    <td>{o.customerInfo?.name}</td>
                    <td><strong>₹60</strong></td>
                    <td><span className="status-pill">Delivered</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'profile' && profile && (
          <form className="admin-card admin-form-grid" onSubmit={handleSaveProfile}>
            <h4 style={{ gridColumn: '1 / -1', margin: 0 }}>Rider Profile & Bank Account</h4>
            <input required placeholder="Full Name" value={profile.name || ''} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
            <input required placeholder="Phone" value={profile.phone || ''} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
            <input placeholder="Zone" value={profile.zone || ''} onChange={(e) => setProfile({ ...profile, zone: e.target.value })} />
            <input placeholder="Profile Image URL" value={profile.profileImage || ''} onChange={(e) => setProfile({ ...profile, profileImage: e.target.value })} />
            <input placeholder="Account Holder Name" value={profile.bankDetails?.accountHolder || ''} onChange={(e) => setProfile({ ...profile, bankDetails: { ...profile.bankDetails, accountHolder: e.target.value } })} />
            <input placeholder="Bank Account Number" value={profile.bankDetails?.accountNumber || ''} onChange={(e) => setProfile({ ...profile, bankDetails: { ...profile.bankDetails, accountNumber: e.target.value } })} />
            <input placeholder="IFSC Code" value={profile.bankDetails?.ifscCode || ''} onChange={(e) => setProfile({ ...profile, bankDetails: { ...profile.bankDetails, ifscCode: e.target.value } })} />
            <input placeholder="Bank Name" value={profile.bankDetails?.bankName || ''} onChange={(e) => setProfile({ ...profile, bankDetails: { ...profile.bankDetails, bankName: e.target.value } })} />
            <button type="submit" className="btn btn-primary">Save Details</button>
          </form>
        )}
      </main>
      {acceptedPopup && (
        <div className="overlay center" onClick={() => { setAcceptedPopup(null); setOtpRequested(false); setOtpInput(''); }}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div className="brand-mark" style={{ width: 44, height: 44, fontSize: 18 }}>
                  {acceptedPopup.customerInfo?.name?.[0]?.toUpperCase() || 'C'}
                </div>
                <div>
                  <h3 style={{ margin: 0 }}>{acceptedPopup.customerInfo?.name}</h3>
                  <small style={{ color: 'var(--ink-muted)' }}>
                    Order #{acceptedPopup.orderNumber} · 📞 {acceptedPopup.customerInfo?.phone}
                  </small>
                </div>
              </div>
              <button className="close-btn" onClick={() => { setAcceptedPopup(null); setOtpRequested(false); setOtpInput(''); }}>×</button>
            </div>

            <div className="order-card" style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 13, marginBottom: 6 }}>
                <strong>📍 Drop Location:</strong> {acceptedPopup.customerInfo?.address}, {acceptedPopup.customerInfo?.city}
              </div>
              <div style={{ fontSize: 13 }}>
                <strong>🍲 Items:</strong> {acceptedPopup.items?.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
              </div>
            </div>

            {showRouteMap && import.meta.env.VITE_GOOGLE_MAPS_API_KEY && (
              <div
                style={{
                  position: 'fixed',
                  inset: 0,
                  zIndex: 80,
                  background: 'var(--bg)',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div
                  style={{
                    padding: '12px 16px',
                    background: '#0f5132',
                    color: '#fff',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 12, opacity: 0.85 }}>
                      {rideStarted ? '🛵 Two-Wheeler Ride Started · Live Navigation' : 'Your location → Drop'}
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>
                      📍 {acceptedPopup.customerInfo?.address}, {acceptedPopup.customerInfo?.city}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="close-btn"
                    style={{ background: '#fff', color: '#111' }}
                    onClick={() => setShowRouteMap(false)}
                  >
                    ×
                  </button>
                </div>

                <div style={{ flex: 1, position: 'relative' }}>
                  <iframe
                    title="Full-Screen Live Route Directions"
                    width="100%"
                    height="100%"
                    style={{ border: 0 }}
                    loading="lazy"
                    src={`https://www.google.com/maps/embed/v1/directions?key=${import.meta.env.VITE_GOOGLE_MAPS_API_KEY}&origin=${encodeURIComponent(
                      acceptedPopup.riderLocation?.lat
                        ? `${acceptedPopup.riderLocation.lat},${acceptedPopup.riderLocation.lng}`
                        : `${acceptedPopup.customerInfo?.city || 'Tiruppur'}`
                    )}&destination=${encodeURIComponent(
                      `${acceptedPopup.customerInfo?.address || ''}, ${acceptedPopup.customerInfo?.city || ''}`
                    )}&mode=driving`}
                  />
                </div>

                <div
                  style={{
                    padding: '14px 16px',
                    background: 'var(--surface)',
                    borderTop: '1px solid var(--border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>🛵 Two-wheeler · #{acceptedPopup.orderNumber}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                      {acceptedPopup.customerInfo?.name} · {acceptedPopup.customerInfo?.phone}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => {
                        setRideStarted(true);
                        api.deliveryUpdateOrder(acceptedPopup._id, 'On the Way').catch(() => {});
                        notify('Two-wheeler ride started in-app!');
                      }}
                    >
                      {rideStarted ? '🛵 Riding Live...' : '🛵 Start'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => {
                        if (navigator.geolocation) {
                          navigator.geolocation.getCurrentPosition((pos) => {
                            setAcceptedPopup((prev) =>
                              prev
                                ? { ...prev, riderLocation: { lat: pos.coords.latitude, lng: pos.coords.longitude } }
                                : prev
                            );
                          });
                        }
                      }}
                    >
                      ⌖ Re-center
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ background: 'var(--veg)' }}
                      onClick={async () => {
                        setShowRouteMap(false);
                        setRideStarted(false);
                        await api.deliveryUpdateOrder(acceptedPopup._id, 'On the Way');
                        setOtpRequested(true);
                      }}
                    >
                      ✅ Reached
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{ color: 'var(--nonveg)', borderColor: 'var(--nonveg)' }}
                      onClick={async () => {
                        const reason = window.prompt('Enter reason for cancelling this ride:');
                        if (!reason || !reason.trim()) return;
                        try {
                          await api.deliveryRejectOrder(acceptedPopup._id, reason.trim());
                          notify(`Ride cancelled for #${acceptedPopup.orderNumber}.`);
                          setShowRouteMap(false);
                          setRideStarted(false);
                          setAcceptedPopup(null);
                          load();
                        } catch (err) {
                          setError(err.message);
                        }
                      }}
                    >
                      ❌ Cancel Ride
                    </button>
                  </div>
                </div>
              </div>
            )}

            {otpRequested && (
              <div className="form-group" style={{ marginBottom: 12 }}>
                <div className="success-banner">4-digit OTP emailed to customer! Enter it below:</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    placeholder="Enter 4-digit OTP"
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={async () => {
                      try {
                        await api.deliveryUpdateOrder(acceptedPopup._id, 'Delivered', otpInput.trim());
                        notify(`Order #${acceptedPopup.orderNumber} Delivered!`);
                        setAcceptedPopup(null);
                        setOtpRequested(false);
                        setOtpInput('');
                        load();
                      } catch (err) {
                        setError(err.message);
                      }
                    }}
                  >
                    Verify & Complete
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center', marginBottom: 10 }}
              onClick={() => {
                setShowRouteMap((prev) => !prev);
                if (navigator.geolocation) {
                  navigator.geolocation.getCurrentPosition(
                    (pos) => {
                      setAcceptedPopup((prev) =>
                        prev
                          ? { ...prev, riderLocation: { lat: pos.coords.latitude, lng: pos.coords.longitude } }
                          : prev
                      );
                    },
                    () => {}
                  );
                }
              }}
            >
              {showRouteMap ? '🗺️ Hide Direction' : '🧭 Start Direction'}
            </button>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1, justifyContent: 'center', background: 'var(--veg)' }}
                onClick={async () => {
                  try {
                    await api.deliveryUpdateOrder(acceptedPopup._id, 'On the Way');
                    setOtpRequested(true);
                  } catch (err) {
                    setError(err.message);
                  }
                }}
              >
                ✅ Reached
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ flex: 1, justifyContent: 'center', color: 'var(--nonveg)', borderColor: 'var(--nonveg)' }}
                onClick={async () => {
                  const reason = window.prompt('Enter reason for rejecting this delivery:');
                  if (!reason || !reason.trim()) return;
                  try {
                    await api.deliveryRejectOrder(acceptedPopup._id, reason.trim());
                    notify(`Order #${acceptedPopup.orderNumber} passed to next rider.`);
                    setAcceptedPopup(null);
                    setOtpRequested(false);
                    setOtpInput('');
                    load();
                  } catch (err) {
                    setError(err.message);
                  }
                }}
              >
                ❌ Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
