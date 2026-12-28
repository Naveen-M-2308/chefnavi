export default function DishModal({ dish, onClose, onAdd }) {
  if (!dish) return null;

  return (
    <div className="overlay center" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ position: 'relative', height: 250 }}>
          <img
            src={dish.image}
            alt={dish.name}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
          <button
            className="close-btn"
            onClick={onClose}
            style={{ position: 'absolute', top: 14, right: 14 }}
          >
            ×
          </button>
        </div>
        <div style={{ padding: 24 }}>
          <div className="dish-meta">
            <span className="dish-rating">
              ★ {dish.rating.toFixed(1)} ({dish.reviewCount} reviews)
            </span>
            <span>
              {dish.prepTime} · {dish.calories} kcal · {dish.isVeg ? 'Veg' : 'Non-Veg'}
            </span>
          </div>
          <h2 style={{ margin: '6px 0 10px', fontFamily: 'Playfair Display, serif' }}>{dish.name}</h2>
          <p style={{ color: 'var(--ink-muted)', lineHeight: 1.6, margin: '0 0 18px' }}>
            {dish.description}
          </p>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="price-block">
              <span className="price-now" style={{ fontSize: 22 }}>
                ₹{dish.price}
              </span>
              {dish.originalPrice && dish.originalPrice > dish.price && (
                <span className="price-old">₹{dish.originalPrice}</span>
              )}
            </div>
            <button
              className="btn btn-primary"
              disabled={dish.deliveryAvailable === false}
              onClick={() => {
                onAdd(dish);
                onClose();
              }}
            >
              {dish.deliveryAvailable === false ? 'Unavailable for delivery' : `Add to Basket · ₹${dish.price}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
