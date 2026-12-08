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
            <div className="kpi-card"><span>Completed</span><strong>{data.stats.completedCount}</strong></div>
            <div className="kpi-card"><span>Total Earnings</span><strong>₹{data.stats.earnings}</strong></div>
            <div className="kpi-card"><span>Availability</span><strong>{data.partner?.status || 'Available'}</strong></div>
          </div>
        )}

        {tab === 'deliveries' && data && (
          <div className="admin-card table-wrap">
            <table className="admin-table">
              <thead>
                <tr><th>Order #</th><th>Customer & Address</th><th>Amount</th><th>Delivery Status</th><th>Update Step</th></tr>
              </thead>
              <tbody>
                {data.orders.filter((o) => o.status !== 'Delivered' && o.status !== 'Cancelled').map((o) => (
                  <tr key={o._id}>
                    <td><strong>#{o.orderNumber}</strong></td>
                    <td>
                      <div>{o.customerInfo?.name} ({o.customerInfo?.phone})</div>
                      <small style={{ color: 'var(--ink-muted)' }}>{o.customerInfo?.address}, {o.customerInfo?.city}</small>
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
    </div>
  );
}
