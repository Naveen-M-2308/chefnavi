export default function OffersModal({ isOpen, onClose, onApplyOffer }) {
  if (!isOpen) return null;

  const offers = [
    {
      code: 'CHEF20',
      title: '20% OFF on Gourmet Orders',
      desc: 'Flat 20% discount on orders above ₹299 (up to ₹500 off).',
      badge: '20% OFF',
      highlight: true,
    },
    {
      code: 'NAVI15',
      title: '15% OFF Feast Deal',
      desc: 'Save 15% on orders above ₹499 + Free Delivery.',
      badge: '15% OFF',
    },
    {
      code: 'CHEF10',
      title: '10% OFF Welcome Offer',
      desc: '10% off on all chef-curated bowls, pizzas, and desserts.',
      badge: '10% OFF',
    },
  ];

  return (
    <div className="overlay center" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 style={{ margin: 0 }}>🎉 CHEFNAVI Exclusive Offers</h3>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {offers.map((o) => (
            <div
              key={o.code}
              className="order-card"
              style={{
                borderColor: o.highlight ? 'var(--accent)' : 'var(--border)',
                background: o.highlight ? 'var(--accent-soft)' : 'var(--bg)',
              }}
            >
              <div className="order-top">
                <strong style={{ fontSize: 16 }}>{o.title}</strong>
                <span className="status-pill">{o.badge}</span>
              </div>
              <p style={{ margin: '4px 0 10px', fontSize: 13, color: 'var(--ink-muted)' }}>{o.desc}</p>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <code style={{ fontWeight: 700, fontSize: 14, padding: '4px 10px', background: 'var(--surface)', borderRadius: 8, border: '1px dashed var(--accent)' }}>
                  {o.code}
                </code>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(o.code).catch(() => {});
                    onApplyOffer(o.code);
                  }}
                >
                  Copy & Go to Cart
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
