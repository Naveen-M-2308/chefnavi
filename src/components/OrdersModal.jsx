import { lazy, Suspense, useEffect, useState } from 'react';
import { api } from '../api';
import { ConfirmAddress } from './LocationPicker';
import { useDeliveryEvents } from '../useDeliveryEvents';

const LiveTrip = lazy(() => import('../tracking/Trip').then(m => ({ default: m.TripMap })));
const History = lazy(() => import('../tracking/Trip').then(m => ({ default: m.OrderHistory })));
const RouteMap = lazy(() => import('./RouteMap'));

function statusLabel(order) {
  if (order.status !== 'Out for Delivery') return order.status;
  return order.deliveryStatus === 'Pending Assignment' ? 'Ready for pickup' : order.deliveryStatus;
}

function getStageIndex(status) {
  if (status?.status === 'Delivered' || status === 'Delivered') return 2;
  if (['On the Way', 'Arrived at Customer', 'OTP Verified'].includes(status?.deliveryStatus)) return 1;
  return 0; // Placed or Preparing -> Order Confirmed
}

function EntranceReminder({ open }) {
  const [number, setNumber] = useState('');
  const [refresh, setRefresh] = useState(0);
  useDeliveryEvents(event => {
    if (event.kind !== 'gps') setRefresh(n => n + 1);
  });
  useEffect(() => {
    let active = true;
    async function load() {
      if (document.hidden) return;
      try {
        const res = await api.locationRequests();
        if (active) setNumber(res.orderNumber);
      } catch { /* Retry after reconnect or when the tab becomes visible. */ }
    }
    load();
    const timer = setInterval(load, 20000);
    document.addEventListener('visibilitychange', load);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
    };
  }, [refresh]);
  if (!number) return null;
  return <div role="status" className="pin-reminder">
    Order #{number} needs an exact entrance pin for delivery.
    <button className="btn btn-primary btn-sm" onClick={() => open(number)}>Confirm delivery pin</button>
  </div>;
}

export default function OrdersModal({ isOpen, onClose, onOpen, user, latestOrder }) {
  const [orders, setOrders] = useState([]);
  const [trackCode, setTrackCode] = useState('');
  const [trackedOrder, setTrackedOrder] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showLiveRoute, setShowLiveRoute] = useState(false);
  const [requested, setRequested] = useState('');
  useDeliveryEvents(({ kind }) => {
    const id = trackedOrder?.orderNumber;
    if (id) api.trackOrder(id).then(res => {
      setTrackedOrder(old => old?.orderNumber === id ? res.order : old);
    }).catch(err => setError(err.message));
    if (user && kind !== 'gps') api.getMyOrders().then(res => setOrders(res.orders)).catch(err => setError(err.message));
  }, isOpen);

  useEffect(() => {
    if (!isOpen) {
      setRequested('');
      return;
    }
    let active = true;
    const number = requested || latestOrder?.orderNumber;
    if (number) {
      setTrackedOrder(requested ? null : latestOrder);
      api.trackOrder(number).then(({ order }) => {
        if (active) setTrackedOrder(current => !current || current.orderNumber === number ? order : current);
      }).catch(err => { if (active) setError(err.message); });
    }
    if (user) {
      setLoading(true);
      api
        .getMyOrders()
        .then((res) => setOrders(res.orders || []))
        .catch(() => {})
        .finally(() => setLoading(false));
    }
    return () => { active = false; };
  }, [isOpen, user, latestOrder, requested]);

  useEffect(() => {
    setShowLiveRoute(false);
  }, [trackedOrder?.orderNumber, isOpen]);

  useEffect(() => {
    if (!isOpen || !trackedOrder || trackedOrder.status === 'Delivered' ||
      (trackedOrder.status === 'Cancelled' && trackedOrder.paymentStatus !== 'Refund Pending')) return;
    let disposed = false;
    let pending = false;
    const timer = setInterval(() => {
      if (pending || document.hidden) return;
      pending = true;
      api
        .trackOrder(trackedOrder.orderNumber)
        .then((res) => {
          if (!disposed && res.order) {
            setTrackedOrder(current => current?.orderNumber !== res.order.orderNumber ? current : res.order);
          }
        })
        .catch(() => {})
        .finally(() => { pending = false; });
    }, trackedOrder.deliveryStatus === 'On the Way' ? 5000 : 15000);
    return () => {
      disposed = true;
      clearInterval(timer);
    };
  }, [isOpen, trackedOrder?.orderNumber, trackedOrder?.status, trackedOrder?.paymentStatus, trackedOrder?.deliveryStatus]);

  if (!isOpen) return user?.role === 'customer' ? <EntranceReminder open={number => {
    setRequested(number);
    setError('');
    onOpen();
  }} /> : null;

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

  const stageIdx = trackedOrder ? getStageIndex(trackedOrder) : 0;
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
              <span className="status-pill" aria-live="polite">{statusLabel(trackedOrder)}</span>
            </div>

            {trackedOrder.needsConfirmation && !['Cancelled','Delivered'].includes(trackedOrder.status) &&
              <ConfirmAddress key={trackedOrder._id} order={trackedOrder} initiallyOpen={requested === trackedOrder.orderNumber}
                done={order => {
                  setTrackedOrder(order);
                  setOrders(list => list.map(o => o._id === order._id ? order : o));
                }} />}
            {trackedOrder.status !== 'Cancelled' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, margin: '12px 0' }}>
                  {stages.map((label, idx) => {
                    const active = idx <= stageIdx;
                    const isTravelActive = idx === 1 && active;
                    const isCompletedActive = idx === 2 && active;
                    return (
                      <div
                        key={label}
                        style={{
                          padding: '8px 6px',
                          borderRadius: 10,
                          textAlign: 'center',
                          fontSize: 12,
                          fontWeight: 700,
                          background: isCompletedActive ? '#16a34a' : isTravelActive ? '#f59e0b' : active ? 'var(--accent)' : 'var(--surface-alt)',
                          color: active ? '#fff' : 'var(--ink-muted)',
                        }}
                      >
                        {isTravelActive || isCompletedActive ? `✓ ${label}` : label}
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
                      <span>🛵 {trackedOrder.deliveryStatus === 'On the Way' ? 'Rider is on the way!' : 'Rider has arrived'}</span>
                      <span>{trackedOrder.deliveryStatus || 'Out for Delivery'}</span>
                    </div>
                    {!trackedOrder.needsConfirmation && trackedOrder.deliveryStatus !== 'OTP Verified' && !trackedOrder.deliveryOtp && (
                      <button className="btn btn-primary btn-sm" onClick={() => api.newDeliveryCode(trackedOrder)
                        .then(res => setTrackedOrder(res.order)).catch(err => setError(err.message))}>Get new delivery OTP</button>
                    )}
                    {trackedOrder.deliveryOtp && (
                      <div className="success-banner" style={{ marginBottom: 8 }}>
                        Delivery OTP: <strong>{trackedOrder.deliveryOtp}</strong> · Share it with your rider at handoff.
                      </div>
                    )}
                    {trackedOrder.deliveryPartner?.name && (
                      <div style={{ fontSize: 12.5, color: 'var(--ink)' }}>
                        Rider: <strong>{trackedOrder.deliveryPartner.name}</strong> ({trackedOrder.deliveryPartner.phone})
                      </div>
                    )}
                    {trackedOrder.needsConfirmation ? <p>Confirm your entrance to start live directions.</p> :
                     Number.isFinite(trackedOrder.riderLocation?.lat) && Number.isFinite(trackedOrder.riderLocation?.lng) ? (
                      <div style={{ marginTop: 8 }}>
                        {trackedOrder.riderLocation.updatedAt && <div>
                          Last GPS update · {new Date(trackedOrder.riderLocation.updatedAt).toLocaleTimeString()}
                        </div>}
                        <button type="button" className="btn btn-ghost" onClick={() => setShowLiveRoute((shown) => !shown)}>
                          {showLiveRoute ? 'Hide directions' : '📡 Show live directions here'}
                        </button>
                        {trackedOrder.deliveryStatus === 'On the Way' && trackedOrder.timeline?.some(e => e.stage === 'ARRIVING') &&
                          <div role="status">Your rider is nearby. Keep your delivery OTP ready.</div>}
                        {!showLiveRoute && (
                          <Suspense fallback={<p>Loading rider location…</p>}>
                            <LiveTrip fix={trackedOrder.riderLocation} drop={trackedOrder.customerLocation}
                              trail={trackedOrder.trail} scope={trackedOrder.orderNumber} />
                          </Suspense>
                        )}
                        {showLiveRoute && (
                          <Suspense fallback={<div>Loading map…</div>}>
                            <RouteMap
                              key={trackedOrder.orderNumber}
                              orderNumber={trackedOrder.orderNumber}
                              origin={trackedOrder.riderLocation}
                              destination={trackedOrder.customerLocation}
                              originLabel="Rider"
                              destinationLabel="Your delivery pin"
                              height={260}
                            />
                          </Suspense>
                        )}
                      </div>
                    ) : <p>Waiting for the rider’s GPS location…</p>}
                  </div>
                )}
              </>
            )}

            <div style={{ fontSize: 13 }}>
              {trackedOrder.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
            </div>
            <div style={{ fontSize: 13, marginTop: 6 }}>
              Total: <strong>₹{trackedOrder.total}</strong> · {trackedOrder.paymentMethod} · {trackedOrder.paymentStatus} · Delivering to{' '}
              {trackedOrder.customerInfo?.address}
            </div>
            <Suspense fallback={null}>
              <History key={trackedOrder.orderNumber} order={trackedOrder} />
            </Suspense>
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
                    setOrders(old => old.filter(o => !['Delivered', 'Cancelled'].includes(o.status)));
                    if (['Delivered','Cancelled'].includes(trackedOrder?.status)) setTrackedOrder(null);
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
            <div className="order-card" key={order._id} onClick={() => {
              setTrackedOrder(order);
              api.trackOrder(order.orderNumber).then(({ order: full }) =>
                setTrackedOrder(old => old?._id === order._id ? full : old)).catch(err => setError(err.message));
            }} style={{ cursor: 'pointer' }}>
              <div className="order-top">
                <strong>#{order.orderNumber}</strong>
                <span className="status-pill">{statusLabel(order)}</span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--ink-muted)', marginBottom: 6 }}>
                {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
              </div>
              <div style={{ fontSize: 13, display: 'flex', justifyContent: 'space-between' }}>
                <span>{new Date(order.createdAt).toLocaleString()}</span>
                <strong>₹{order.total}</strong>
                {order.paymentStatus?.startsWith('Refund') && <small>{order.paymentStatus}</small>}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
