import { useEffect, useRef, useState } from 'react';
import LocationPicker, { hasEntrance } from './LocationPicker';
import { api } from '../api';
import { safeSessionStorage } from '../utils/safeStorage';

function generateSecureUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  throw new Error('Secure browser cryptography is required for checkout. Please use an updated HTTPS browser.');
}

// Store only the digest and nonce. A timed-out submit can reuse the same checkout.
async function checkoutId(payload, user) {
  const next = generateSecureUuid();
  if (typeof crypto === 'undefined' || !crypto.subtle?.digest) {
    return next;
  }
  const data = new TextEncoder().encode(JSON.stringify([user?.id, payload]));
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data))).join('.');
  const [previous, id] = (safeSessionStorage.getItem('cn_attempt') || '').split('/');
  if (previous === digest && id) return id;
  safeSessionStorage.setItem('cn_attempt', digest + '/' + next);
  return next;
}

export default function CartDrawer({
  isOpen,
  onClose,
  items,
  onIncrement,
  onDecrement,
  onClearCart,
  user,
  onOpenAuth,
  onOrderSuccess,
}) {
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState(null);
  const [checkoutMode, setCheckoutMode] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [destination, setDestination] = useState({});
  const [addresses, setAddresses] = useState([]);
  const [selectedAddress, setSelectedAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState('');
  const [kitchenError, setKitchenError] = useState('');
  const [checkVersion, setCheckVersion] = useState(0);
  const recheck = () => setCheckVersion(n => n + 1);

  // Saved carts can outlive a kitchen edit. Ask the server using dish IDs,
  // independently of the customer's address and the cached menu flags.
  useEffect(() => {
    if (!isOpen || !items.length || submitting) return;
    let cancelled = false;
    const lines = items.map(i => ({ dishId: i._id, quantity: i.quantity }));
    api.quote({ items: lines }).then(() => {
      if (!cancelled) setKitchenError('');
    }).catch(err => {
      if (!cancelled) setKitchenError(err.message);
    });
    return () => { cancelled = true; };
  }, [isOpen, items, checkVersion, submitting]);

  useEffect(() => {
    if (!kitchenError || !isOpen || !items.length) return;
    const timer = setInterval(() => { if (!document.hidden) recheck(); }, 15000);
    window.addEventListener('focus', recheck);
    return () => { clearInterval(timer); window.removeEventListener('focus', recheck); };
  }, [kitchenError, isOpen, items.length]);

  function showError(err) {
    if (err.code === 'PICKUP_UNAVAILABLE') setKitchenError(err.message);
    else setError(err.message);
  }

  function finishSubmission() {
    inFlight.current = false;
    setSubmitting(false);
  }
  useEffect(() => {
    if (!isOpen || user?.role !== 'customer') return;
    let active = true;
    api.getAddresses().then(({ addresses }) => {
      if (active) setAddresses(addresses);
    }).catch(() => { if (active) setAddresses([]); });
    return () => { active = false; };
  }, [isOpen, user?.id, user?.role]);

  function chooseAddress(id) {
    setError('');
    const saved = addresses.find(a => a._id === id);
    setSelectedAddress(id);
    if (saved?.phone) setPhone(saved.phone);
    setDestination(saved?.deliveryLocation ? {
      ...saved.deliveryLocation, confirmed: true, selectionMethod: 'saved',
    } : saved ? { street: saved.street, city: saved.city, postalCode: saved.pincode } : {});
  }

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const lines = items.map(i => ({ dishId: i._id, quantity: i.quantity }));
  const cartKey = JSON.stringify([lines, subtotal]);
  const appliedPromo = promo?.cartKey === cartKey ? promo.code : '';
  const discount = appliedPromo ? promo.discount : 0;
  const discountedSubtotal = Math.max(0, subtotal - discount);
  const deliveryFee = items.length === 0 ? 0 : discountedSubtotal >= 499 ? 0 : 40;
  const tax = Math.round(discountedSubtotal * 0.05);
  const total = discountedSubtotal + deliveryFee + tax;

  async function handleApplyPromo() {
    const code = promoInput.trim().toUpperCase();
    setError('');
    setPromo(null);
    if (!code) return;
    try {
      const quote = await api.quote({ items: lines, promoCode: code });
      if (quote.subtotal !== subtotal) throw new Error('Prices changed. Refresh your cart.');
      setPromo({ cartKey, code, discount: quote.discount });
    } catch (err) { showError(err); }
  }

  function placed(order) {
    safeSessionStorage.removeItem('cn_attempt');
    finishSubmission();
    setPromo(null);
    setPromoInput('');
    setDestination({});
    setSelectedAddress('');
    setNotes('');
    onClearCart();
    setCheckoutMode(false);
    onOrderSuccess(order);
  }

  async function handlePlaceOrder(e) {
    e.preventDefault();
    if (!user) {
      setError('Please sign in to place your order.');
      onOpenAuth?.();
      return;
    }
    if (!hasEntrance(destination) || kitchenError || inFlight.current) return;
    inFlight.current = true;
    setError('');
    setSubmitting(true);
    try {
      const orderPayload = {
        items: lines,
        expectedTotal: total,
        customerInfo: { name, phone, notes },
        deliveryLocation: destination,
        paymentMethod,
        promoCode: appliedPromo,
      };

      orderPayload.clientOrderId = await checkoutId(orderPayload, user);
      if (paymentMethod === 'COD') {
        const data = await api.placeOrder(orderPayload);
        placed(data.order);
        return;
      }

      if (!window.Razorpay) {
        await new Promise((resolve, reject) => {
          const existing = document.querySelector('script[src*="checkout.razorpay.com/v1/checkout.js"]');
          if (existing) {
            existing.addEventListener('load', resolve, { once: true });
            existing.addEventListener('error', reject, { once: true });
            return;
          }
          const s = document.createElement('script');
          s.src = 'https://checkout.razorpay.com/v1/checkout.js';
          s.async = true;
          s.onload = resolve;
          s.onerror = reject;
          document.head.appendChild(s);
        }).catch(() => {});
      }
      if (!window.Razorpay) {
        throw new Error('Razorpay Checkout script failed to load. Please refresh.');
      }

      const rzpOrder = await api.createRazorpayOrder(orderPayload);
      if (rzpOrder.order) return placed(rzpOrder.order);

      const options = {
        key: rzpOrder.key_id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        name: 'CHEFNAVI Gourmet Kitchen',
        description: 'Food Order Payment',
        order_id: rzpOrder.order_id,
        prefill: { name, contact: phone, email: user?.email || '' },
        theme: { color: '#e85d2a' },
        handler: async (response) => {
          try {
            const data = await api.placeOrder({ ...orderPayload, paymentId: response.razorpay_payment_id,
              razorpayOrder: response.razorpay_order_id, signature: response.razorpay_signature });
            placed(data.order);
          } catch (err) {
            setError((err.message || 'Payment verification failed.') + ' If debited, check My Orders before paying again.');
          } finally {
            finishSubmission();
          }
        },
        modal: {
          ondismiss: () => {
            finishSubmission();
            setError('Payment cancelled by user.');
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (resp) => {
        finishSubmission();
        setError(resp.error?.description || 'Payment failed. Please try again.');
      });
      rzp.open();
    } catch (err) {
      showError(err);
      finishSubmission();
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <h3 style={{ margin: 0 }}>
            {checkoutMode ? 'Delivery & Checkout' : `Your Cart (${items.length})`}
          </h3>
          <button className="close-btn" onClick={onClose} aria-label="Close cart">
            ×
          </button>
        </div>

        <div className="drawer-body">
          {error && <div className="error-banner">{error}</div>}
          {!!items.length && kitchenError && <div className="error-banner" role="alert">
            {kitchenError}{' '}
            <button type="button" className="btn btn-ghost btn-sm" onClick={recheck}>Check again</button>
          </div>}

          {items.length === 0 ? (
            <div className="empty-state">
              <p style={{ fontSize: 36, margin: '0 0 8px' }}>🍽️</p>
              <p>Your CHEFNAVI basket is empty.</p>
              <p style={{ fontSize: 13 }}>Add chef-curated bowls, pizzas, or desserts to start.</p>
            </div>
          ) : checkoutMode ? (
            <form id="checkout-form" onSubmit={handlePlaceOrder}>
              <div className="form-group">
                <label>Full Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Sharma"
                />
              </div>
              <div className="form-group">
                <label>Phone Number</label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                />
              </div>
              {addresses.length > 0 && <div className="form-group">
                <label htmlFor="saved-entrance">Saved address</label>
                <select id="saved-entrance" value={selectedAddress} onChange={e => chooseAddress(e.target.value)}>
                  <option value="">Enter a new address</option>
                  {addresses.map(a => <option key={a._id} value={a._id}>{a.label} · {a.street}, {a.city}</option>)}
                </select>
              </div>}
              <LocationPicker value={destination} onChange={value => { setDestination(value); setError(''); }} />
              <div className="form-group">
                <label>Payment Method</label>
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                  <option value="UPI">UPI (GPay / PhonePe / Paytm)</option>
                  <option value="Card">Credit / Debit Card</option>
                  <option value="COD">Cash on Delivery</option>
                </select>
              </div>
              <div className="form-group">
                <label>Chef / Rider Instructions (optional)</label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Extra chili oil, ring bell once..."
                />
              </div>
            </form>
          ) : (
            <>
              {items.map((item) => (
                <div className="cart-item" key={item._id}>
                  <img src={item.image} alt={item.name} />
                  <div className="cart-item-info">
                    <h4>{item.name}</h4>
                    <p>₹{item.price} each</p>
                  </div>
                  <div className="qty-stepper">
                    <button onClick={() => onDecrement(item._id)}>−</button>
                    <span>{item.quantity}</span>
                    <button onClick={() => onIncrement(item._id)}>+</button>
                  </div>
                </div>
              ))}

              <div style={{ marginTop: 18 }}>
                <div className="promo-row">
                  <input
                    type="text"
                    placeholder="Promo code (try CHEF10)"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                  />
                  <button type="button" className="btn btn-ghost" onClick={handleApplyPromo}>
                    Apply
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {items.length > 0 && (
          <div className="drawer-footer">
            <div className="summary-line">
              <span>Subtotal</span>
              <span>₹{subtotal}</span>
            </div>
            {discount > 0 && (
              <div className="summary-line" style={{ color: 'var(--veg)' }}>
                <span>Promo ({appliedPromo})</span>
                <span>−₹{discount}</span>
              </div>
            )}
            <div className="summary-line">
              <span>Delivery Fee {discountedSubtotal >= 499 ? '(Free over ₹499)' : ''}</span>
              <span>{deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}</span>
            </div>
            <div className="summary-line">
              <span>Taxes (5%)</span>
              <span>₹{tax}</span>
            </div>
            <div className="summary-line total">
              <span>Total</span>
              <span>₹{total}</span>
            </div>

            {checkoutMode && !user && (
              <span className="pin-needed" role="status">Please sign in to place your order.</span>
            )}
            {checkoutMode && user && !hasEntrance(destination) &&
              <span className="pin-needed" role="status">Confirm your delivery entrance on the map to continue.</span>}
            {checkoutMode ? (
              <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ flex: 1, justifyContent: 'center' }}
                  onClick={() => setCheckoutMode(false)}
                >
                  Back
                </button>
                {user ? (
                  <button
                    type="submit"
                    form="checkout-form"
                    className="btn btn-primary"
                    style={{ flex: 2, justifyContent: 'center' }}
                    disabled={submitting || !!kitchenError || !hasEntrance(destination)}
                  >
                    {submitting ? 'Placing Order...' : `Place Order · ₹${total}`}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ flex: 2, justifyContent: 'center' }}
                    onClick={() => onOpenAuth?.()}
                  >
                    Sign in to Place Order
                  </button>
                )}
              </div>
            ) : (
              <button
                className="btn btn-primary"
                disabled={!!kitchenError}
                style={{ width: '100%', justifyContent: 'center', marginTop: 14 }}
                onClick={() => {
                  if (!user) {
                    setError('Please sign in to place an order.');
                    onOpenAuth?.();
                    return;
                  }
                  if (!name && user?.name) setName(user.name);
                  if (!phone && user?.phone) setPhone(user.phone);
                  if (user?.address && !destination.street && !destination.coordinates) setDestination({ street: user.address });
                  setCheckoutMode(true);
                }}
              >
                {user ? 'Proceed to Checkout →' : 'Sign in & Proceed to Checkout →'}
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
