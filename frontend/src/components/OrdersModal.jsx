import { useEffect, useState } from 'react';
import { api } from '../api';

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
    if (!trackCode.trim()) return;
    setError('');
    try {
      const res = await api.trackOrder(trackCode.trim());
      setTrackedOrder(res.order);
    } catch (err) {
      setError(err.message);
      setTrackedOrder(null);
    }
  }

  return (
    <div className="overlay center" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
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
          <div className="success-banner">
            <div className="order-top">
              <strong>Order #{trackedOrder.orderNumber}</strong>
              <span className="status-pill">{trackedOrder.status}</span>
            </div>
            <div style={{ fontSize: 13 }}>
              {trackedOrder.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
            </div>
            <div style={{ fontSize: 13, marginTop: 6 }}>
              Total: <strong>₹{trackedOrder.total}</strong> · {trackedOrder.paymentMethod} · Delivering to{' '}
              {trackedOrder.customerInfo?.address}
            </div>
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
            <div className="order-card" key={order._id}>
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
