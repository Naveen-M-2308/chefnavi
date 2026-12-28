function thumbUrl(src) {
  if (typeof src === 'string' && src.includes('images.unsplash.com')) {
    return src.replace(/([?&])w=\d+/, '$1w=480').replace(/([?&])q=\d+/, '$1q=75');
  }
  return src;
}

export default function PopularGallery({ dishes, onSelectDish }) {
  if (!dishes || dishes.length === 0) return null;

  const topDishes = dishes.slice(0, 8);
  const track = [...topDishes, ...topDishes];

  return (
    <section id="popular-section" className="container" style={{ paddingTop: 12, paddingBottom: 40, overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
        <div>
          <span className="status-pill">🔥 Most Ordered</span>
          <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 'clamp(22px, 2.8vw, 30px)', margin: '8px 0 0' }}>
            Customer Favorites Gallery
          </h2>
        </div>
        <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>Hover to pause · Click any dish to order</span>
      </div>

      <div className="gallery-viewport">
        <div className="gallery-track">
          {track.map((dish, idx) => (
            <div
              key={`${dish._id}-${idx}`}
              className="gallery-card"
              onClick={() => onSelectDish(dish)}
            >
              <div style={{ height: 155, overflow: 'hidden' }}>
                <img
                  src={thumbUrl(dish.image)}
                  alt={dish.name}
                  width={260}
                  height={155}
                  loading="lazy"
                  decoding="async"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
              <div style={{ padding: '12px 14px' }}>
                <div style={{ fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {dish.name}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 13, color: 'var(--ink-muted)' }}>
                  <span>★ {dish.rating?.toFixed(1) || '4.8'}</span>
                  <strong style={{ color: 'var(--accent)' }}>₹{dish.price}</strong>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
