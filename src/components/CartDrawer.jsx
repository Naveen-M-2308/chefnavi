import { useState } from 'react';
import { api } from '../api';

export default function CartDrawer({
  isOpen,
  onClose,
  items,
  onIncrement,
  onDecrement,
  onClearCart,
  user,
  onOrderSuccess,
}) {
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [checkoutMode, setCheckoutMode] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [city, setCity] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const promoRate = appliedPromo === 'CHEF10' ? 0.1 : appliedPromo === 'NAVI15' ? 0.15 : 0;
  const discount = Math.round(subtotal * promoRate);
  const discountedSubtotal = Math.max(0, subtotal - discount);
  const deliveryFee = items.length === 0 ? 0 : discountedSubtotal >= 499 ? 0 : 40;
  const tax = Math.round(discountedSubtotal * 0.05);
  const total = discountedSubtotal + deliveryFee + tax;

  function handleApplyPromo() {
    const code = promoInput.trim().toUpperCase();
    if (code === 'CHEF10' || code === 'NAVI15') {
      setAppliedPromo(code);
      setError('');
    } else {
      setError('Invalid promo code. Try CHEF10 (10% off) or NAVI15 (15% off).');
    }
  }

  async function handlePlaceOrder(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const orderPayload = {
        items: items.map((i) => ({ dishId: i._id, quantity: i.quantity })),
        customerInfo: { name, phone, address, city, notes },
        paymentMethod,
        promoCode: appliedPromo,
      };

      if (paymentMethod === 'COD') {
        const data = await api.placeOrder(orderPayload);
        onClearCart();
        setCheckoutMode(false);
        onOrderSuccess(data.order);
        return;
      }

      if (!window.Razorpay) {
        throw new Error('Razorpay Checkout script failed to load. Please refresh.');
      }

      const rzpOrder = await api.createRazorpayOrder({
        amount: Math.max(100, Math.round(total * 100)),
        currency: 'INR',
        receipt: `chefnavi_${Date.now()}`,
      });

      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        name: 'CHEFNAVI Gourmet Kitchen',
        description: 'Food Order Payment',
        order_id: rzpOrder.order_id,
        prefill: { name, contact: phone, email: user?.email || '' },
        theme: { color: '#e85d2a' },
        handler: async (response) => {
          try {
            await api.verifyRazorpayPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            const data = await api.placeOrder(orderPayload);
            onClearCart();
            setCheckoutMode(false);
            onOrderSuccess(data.order);
          } catch (err) {
            setError(err.message || 'Payment verification failed.');
          } finally {
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            setError('Payment cancelled by user.');
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (resp) => {
        setSubmitting(false);
        setError(resp.error?.description || 'Payment failed. Please try again.');
      });
      rzp.open();
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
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
              <div className="form-group">
                <label>Delivery Address</label>
                <textarea
                  required
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House/Flat no, Street, Landmark"
                />
              </div>
              <div className="form-group">
                <label>City</label>
                <input value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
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
                <button
                  type="submit"
                  form="checkout-form"
                  className="btn btn-primary"
                  style={{ flex: 2, justifyContent: 'center' }}
                  disabled={submitting}
                >
                  {submitting ? 'Placing Order...' : `Place Order · ₹${total}`}
                </button>
              </div>
            ) : (
              <button
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center', marginTop: 14 }}
                onClick={() => {
                  if (!name && user?.name) setName(user.name);
                  if (!phone && user?.phone) setPhone(user.phone);
                  if (!address && user?.address) setAddress(user.address);
                  setCheckoutMode(true);
                }}
              >
                Proceed to Checkout →
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
