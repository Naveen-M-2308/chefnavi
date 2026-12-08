import { useEffect, useState } from 'react';
import { api } from '../api';

const MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

function getStageIndex(status) {
  if (status === 'Delivered') return 2;
  if (status === 'Out for Delivery') return 1;
  return 0; // Placed or Preparing -> Order Confirmed
}

export default function OrdersModal({ isOpen, onClose, user, latestOrder }) {
  const [orders, setOrders] = useState([]);
  const [trackCode, setTrackCode] = useState('');
  const [trackedOrder, setTrackedOrder] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (latestOrder) {
      setTrackedOrder(latestOrder);
    }
    if (user) {
      setLoading(true);
      api
        .getMyOrders()
        .then((res) => setOrders(res.orders || []))
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [isOpen, user, latestOrder]);

  if (!isOpen) return null;

  async function handleTrack(e) {
    e.preventDefault();
    const cleaned = trackCode.trim().replace(/^#/, '');
    if (!cleaned) return;
    setError('');
    try {
      const res = await api.trackOrder(cleaned);
      setTrackedOrder(res.order);
    } catch (err) {
      setError(err.message);
      setTrackedOrder(null);
    }
  }

  const stageIdx = trackedOrder ? getStageIndex(trackedOrder.status) : 0;
  const stages = ['1. Order Confirmed', '2. Travel', '3. Completed'];
  const mapQuery = encodeURIComponent(
    `${trackedOrder?.customerInfo?.address || 'Indiranagar'}, ${trackedOrder?.customerInfo?.city || 'Bengaluru'}`
  );

  return (
    <div className="overlay center" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 600 }}>
        <div className="modal-header">
          <h3 style={{ margin: 0 }}>Your Orders & Live Tracking</h3>
          <button className="close-btn" onClick={onClose}>
            ×
          </button>
        </div>

        <form className="promo-row" onSubmit={handleTrack}>
          <input
            type="text"
            placeholder="Track by Order # (e.g. CN-123456)"
            value={trackCode}
            onChange={(e) => setTrackCode(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">
            Track
          </button>
        </form>

        {error && <div className="error-banner">{error}</div>}

        {trackedOrder && (
          <div className="success-banner" style={{ background: 'var(--bg)', color: 'var(--ink)', border: '1px solid var(--border)' }}>
            <div className="order-top">
              <strong>Order #{trackedOrder.orderNumber}</strong>
              <span className="status-pill">{trackedOrder.status}</span>
            </div>

            {trackedOrder.status !== 'Cancelled' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, margin: '12px 0' }}>
                {stages.map((label, idx) => {
                  const active = idx <= stageIdx;
                  return (
                    <div
                      key={label}
                      style={{
                        padding: '8px 6px',
                        borderRadius: 10,
                        textAlign: 'center',
                        fontSize: 12,
                        fontWeight: 700,
                        background: active ? 'var(--accent)' : 'var(--surface-alt)',
                        color: active ? '#fff' : 'var(--ink-muted)',
                      }}
                    >
                      {label}
                    </div>
                  );
                })}
              </div>
            )}

            {trackedOrder.deliveryOtp && trackedOrder.status !== 'Delivered' && trackedOrder.status !== 'Cancelled' && (
              <div
                style={{
                  background: 'var(--accent-soft)',
                  color: 'var(--accent-dark)',
                  padding: '8px 12px',
                  borderRadius: 10,
                  fontSize: 13,
                  fontWeight: 700,
                  marginBottom: 10,
                }}
              >
                🔐 Delivery Verification OTP: <span style={{ fontSize: 16 }}>{trackedOrder.deliveryOtp}</span> (Share with rider on arrival)
              </div>
            )}

            <div style={{ fontSize: 13 }}>
              {trackedOrder.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
            </div>
            <div style={{ fontSize: 13, marginTop: 6 }}>
              Total: <strong>₹{trackedOrder.total}</strong> · {trackedOrder.paymentMethod} · Delivering to{' '}
              {trackedOrder.customerInfo?.address}
            </div>

            {MAPS_KEY && trackedOrder.status !== 'Cancelled' && (
              <div style={{ marginTop: 12, borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border)', height: 170 }}>
                <iframe
                  title="Order Delivery Map"
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  loading="lazy"
                  src={`https://www.google.com/maps/embed/v1/place?key=${MAPS_KEY}&q=${mapQuery}`}
                />
              </div>
            )}
          </div>
        )}

        <h4 style={{ margin: '18px 0 10px' }}>Order History</h4>
        {!user ? (
          <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
            Sign in to view all your saved orders, or enter an order number above to track a guest order.
          </p>
        ) : loading ? (
          <p style={{ fontSize: 13 }}>Loading orders...</p>
        ) : orders.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>No orders placed yet.</p>
        ) : (
          orders.map((order) => (
            <div className="order-card" key={order._id} onClick={() => setTrackedOrder(order)} style={{ cursor: 'pointer' }}>
              <div className="order-top">
                <strong>#{order.orderNumber}</strong>
                <span className="status-pill">{order.status}</span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--ink-muted)', marginBottom: 6 }}>
                {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
              </div>
              <div style={{ fontSize: 13, display: 'flex', justifyContent: 'space-between' }}>
                <span>{new Date(order.createdAt).toLocaleString()}</span>
                <strong>₹{order.total}</strong>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
