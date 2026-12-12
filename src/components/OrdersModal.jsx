import { useEffect, useState } from 'react';
import { api } from '../api';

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

  // Auto-poll live rider location every 5s while order is in Travel stage
  useEffect(() => {
    if (!isOpen || !trackedOrder || trackedOrder.status !== 'Out for Delivery') return;
    const timer = setInterval(() => {
      api
        .trackOrder(trackedOrder.orderNumber)
        .then((res) => {
          if (res.order) setTrackedOrder(res.order);
        })
        .catch(() => {});
    }, 5000);
    return () => clearInterval(timer);
  }, [isOpen, trackedOrder?.orderNumber, trackedOrder?.status]);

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
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, margin: '12px 0' }}>
                  {stages.map((label, idx) => {
                    const active = idx <= stageIdx;
                    const isTravelActive = idx === 1 && active;
                    return (
                      <div
                        key={label}
                        style={{
                          padding: '8px 6px',
                          borderRadius: 10,
                          textAlign: 'center',
                          fontSize: 12,
                          fontWeight: 700,
                          background: isTravelActive ? '#f59e0b' : active ? 'var(--accent)' : 'var(--surface-alt)',
                          color: active ? '#fff' : 'var(--ink-muted)',
                        }}
                      >
                        {isTravelActive ? `✓ ${label}` : label}
                      </div>
                    );
                  })}
                </div>

                {stageIdx === 1 && (
                  <div
                    style={{
                      background: 'var(--accent-soft)',
                      border: '1px solid var(--accent)',
                      borderRadius: 12,
                      padding: '10px 14px',
                      marginBottom: 12,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13, fontWeight: 700, color: 'var(--accent-dark)', marginBottom: 6 }}>
                      <span>🛵 Rider is on the way!</span>
                      <span>{trackedOrder.deliveryStatus || 'Out for Delivery'}</span>
                    </div>
                    <div style={{ height: 6, borderRadius: 999, background: 'rgba(232,93,42,0.2)', overflow: 'hidden', marginBottom: 6 }}>
                      <div style={{ width: '65%', height: '100%', background: 'var(--accent)', borderRadius: 999 }} />
                    </div>
                    {trackedOrder.deliveryPartner?.name && (
                      <div style={{ fontSize: 12.5, color: 'var(--ink)' }}>
                        Rider: <strong>{trackedOrder.deliveryPartner.name}</strong> ({trackedOrder.deliveryPartner.phone})
                      </div>
                    )}
                    {trackedOrder.riderLocation?.lat && (
                      <div style={{ marginTop: 8 }}>
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&origin=${trackedOrder.riderLocation.lat},${trackedOrder.riderLocation.lng}&destination=${encodeURIComponent(
                            `${trackedOrder.customerInfo?.address || ''}, ${trackedOrder.customerInfo?.city || ''}`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent-dark)' }}
                        >
                          📡 Track Live Rider Route on Google Maps ↗
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            <div style={{ fontSize: 13 }}>
              {trackedOrder.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
            </div>
            <div style={{ fontSize: 13, marginTop: 6 }}>
              Total: <strong>₹{trackedOrder.total}</strong> · {trackedOrder.paymentMethod} · Delivering to{' '}
              {trackedOrder.customerInfo?.address}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '18px 0 10px' }}>
          <h4 style={{ margin: 0 }}>Order History</h4>
          {user && orders.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: 'var(--nonveg)' }}
              onClick={() => {
                if (!window.confirm('Clear your entire order history?')) return;
                api.clearMyOrders()
                  .then(() => {
                    setOrders([]);
                    setTrackedOrder(null);
                  })
                  .catch((err) => setError(err.message));
              }}
            >
              Clear History
            </button>
          )}
        </div>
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
