export default function DishCard({ dish, quantity, onAdd, onIncrement, onDecrement, onSelect }) {
  return (
    <article className="dish-card">
      <div className="dish-img-wrap" onClick={() => onSelect(dish)}>
        <img src={dish.image} alt={dish.name} loading="lazy" />
        <div className="dish-badges">
          <span className="badge-tag">
            {dish.isFeatured ? '★ Chef Special' : dish.category}
          </span>
          <span
            className={`veg-dot ${dish.isVeg ? '' : 'nonveg'}`}
            title={dish.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
          />
        </div>
      </div>

      <div className="dish-body">
        <div className="dish-meta">
          <span className="dish-rating">
            ★ {dish.rating.toFixed(1)} ({dish.reviewCount})
          </span>
          <span>
            {dish.prepTime} · {dish.calories} kcal
          </span>
        </div>

        {dish.restaurant?.name && (
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)', marginBottom: 4 }}>
            {dish.restaurant.name}
          </div>
        )}
        <h3 className="dish-title" onClick={() => onSelect(dish)}>
          {dish.name}
        </h3>
        <p className="dish-desc">{dish.description}</p>

        <div className="dish-footer">
          <div className="price-block">
            <span className="price-now">₹{dish.price}</span>
            {dish.originalPrice && dish.originalPrice > dish.price && (
              <span className="price-old">₹{dish.originalPrice}</span>
            )}
          </div>

          {dish.deliveryAvailable === false ? (
            <small>Unavailable for delivery</small>
          ) : quantity > 0 ? (
            <div className="qty-stepper">
              <button onClick={() => onDecrement(dish._id)} aria-label="Decrease quantity">
                −
              </button>
              <span>{quantity}</span>
              <button onClick={() => onIncrement(dish._id)} aria-label="Increase quantity">
                +
              </button>
            </div>
          ) : (
            <button className="btn btn-primary" onClick={() => onAdd(dish)}>
              + Add
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
