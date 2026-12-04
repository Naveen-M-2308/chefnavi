import { useEffect, useMemo, useState } from 'react';
import { api } from './api';
import Navbar from './components/Navbar';
import DishCard from './components/DishCard';
import CartDrawer from './components/CartDrawer';
import AuthModal from './components/AuthModal';
import OrdersModal from './components/OrdersModal';
import DishModal from './components/DishModal';
import Footer from './components/Footer';
import AdminPanel from './components/AdminPanel';

const CATEGORIES = [
  'All',
  'Signature Bowls',
  'Wood-Fired Pizza',
  'Artisan Burgers',
  'Asian Fusion',
  'Healthy Salads',
  'Desserts',
  'Beverages',
];

export default function App() {
  const [dishes, setDishes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [spicyOnly, setSpicyOnly] = useState(false);
  const [sort, setSort] = useState('featured');

  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('chefnavi_cart') || '[]');
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [selectedDish, setSelectedDish] = useState(null);
  const [latestOrder, setLatestOrder] = useState(null);
  const [adminView, setAdminView] = useState(false);

  const [user, setUser] = useState(null);

  useEffect(() => {
    localStorage.setItem('chefnavi_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    const token = localStorage.getItem('chefnavi_token');
    if (token) {
      api
        .me()
        .then((res) => setUser(res.user))
        .catch(() => localStorage.removeItem('chefnavi_token'));
    }
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const timer = setTimeout(() => {
      api
        .getDishes({
          category: category === 'All' ? '' : category,
          search,
          veg: vegOnly,
          spicy: spicyOnly,
          sort,
        })
        .then((res) => {
          if (active) setDishes(res.dishes || []);
        })
        .catch((err) => {
          if (active) setError(err.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [category, search, vegOnly, spicyOnly, sort]);

  const cartMap = useMemo(() =>  {
    const map = new Map();
    cart.forEach((item) => map.set(item._id, item.quantity));
    return map;
  }, [cart]);

  const totalCartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  function addToCart(dish) {
    setCart((prev) => {
      const existing = prev.find((i) => i._id === dish._id);
      if (existing) {
        return prev.map((i) => (i._id === dish._id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { ...dish, quantity: 1 }];
    });
  }

  function incrementItem(dishId) {
    setCart((prev) =>
      prev.map((i) => (i._id === dishId ? { ...i, quantity: i.quantity + 1 } : i))
    );
  }

  function decrementItem(dishId) {
    setCart((prev) =>
      prev
        .map((i) => (i._id === dishId ? { ...i, quantity: i.quantity - 1 } : i))
        .filter((i) => i.quantity > 0)
    );
  }

  function handleLogout() {
    localStorage.removeItem('chefnavi_token');
    setUser(null);
    setAdminView(false);
  }

  function refreshDishes() {
    api
      .getDishes({
        category: category === 'All' ? '' : category,
        search,
        veg: vegOnly,
        spicy: spicyOnly,
        sort,
      })
      .then((res) => setDishes(res.dishes || []))
      .catch(() => {});
  }

  if (adminView && user?.role === 'admin') {
    return (
      <AdminPanel
        onClose={() => setAdminView(false)}
        onDataChanged={refreshDishes}
      />
    );
  }

  function handleOrderSuccess(order) {
    setLatestOrder(order);
    setCartOpen(false);
    setOrdersOpen(true);
  }

  function handleNavAction(id, payload = {}) {
    if (id === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (id === 'track') {
      setOrdersOpen(true);
      return;
    }
    if (id === 'offers') {
      setCartOpen(true);
      return;
    }
    if (id === 'contact' || payload.scrollTo === 'site-footer') {
      document.getElementById('site-footer')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (id === 'sub') {
      if (payload.category !== undefined) setCategory(payload.category);
      setVegOnly(Boolean(payload.vegOnly));
      setSpicyOnly(Boolean(payload.spicyOnly));
      if (payload.sort) setSort(payload.sort);
      document.getElementById('menu-section')?.scrollIntoView({ behavior: 'smooth' });
    }
  }

  return (
    <>
      <Navbar
        search={search}
        onSearchChange={setSearch}
        cartCount={totalCartCount}
        onOpenCart={() => setCartOpen(true)}
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
        onNavAction={handleNavAction}
        onOpenAdmin={() => setAdminView(true)}
      />

      <section className="hero">
        <div className="hero-card">
          <div>
            <div className="hero-pill">🔥 Fresh from the CHEFNAVI Kitchen · 25 min delivery</div>
            <h1>Chef-Curated Meals, Delivered Piping Hot.</h1>
            <p>
              From 48-hour fermented wood-fired pizzas to saffron truffle risotto and slow-simmered
              ramen — crafted to order with locally sourced ingredients.
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <button
                className="btn btn-primary"
                onClick={() =>
                  document.getElementById('menu-section')?.scrollIntoView({ behavior: 'smooth' })
                }
              >
                Explore Today’s Menu
              </button>
              <button
                className="btn btn-ghost"
                style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', borderColor: 'rgba(255,255,255,0.22)' }}
                onClick={() => setOrdersOpen(true)}
              >
                Track Order
              </button>
            </div>
            <div className="hero-stats">
              <div className="hero-stat">
                <strong>4.9 ★</strong>
                <span>12,000+ Ratings</span>
              </div>
              <div className="hero-stat">
                <strong>25 min</strong>
                <span>Avg. Delivery</span>
              </div>
              <div className="hero-stat">
                <strong>CHEF10</strong>
                <span>10% Off First Order</span>
              </div>
            </div>
          </div>

          <div className="hero-visual">
            <img
              src="https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80"
              alt="CHEFNAVI Signature Spread"
            />
            <div className="hero-promo-tag">
              Free delivery on orders <span>₹499+</span>
            </div>
          </div>
        </div>
      </section>

      <main className="container" id="menu-section">
        <div className="filter-bar">
          <div className="category-pills">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                className={`pill ${category === cat ? 'active' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="filter-controls">
            <button
              className={`toggle-chip ${vegOnly ? 'active' : ''}`}
              onClick={() => setVegOnly((v) => !v)}
            >
              🌿 Pure Veg
            </button>
            <button
              className={`toggle-chip ${spicyOnly ? 'active' : ''}`}
              onClick={() => setSpicyOnly((s) => !s)}
            >
              🌶️ Spicy
            </button>
            <select
              className="sort-select"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="featured">Recommended</option>
              <option value="rating">Top Rated</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {error && <div className="error-banner">{error}</div>}

        {loading ? (
          <div className="empty-state">Loading CHEFNAVI menu...</div>
        ) : dishes.length === 0 ? (
          <div className="empty-state">
            <p style={{ fontSize: 32, margin: '0 0 8px' }}>🥗</p>
            <p>No dishes match your current filters.</p>
            <button
              className="btn btn-ghost"
              onClick={() => {
                setCategory('All');
                setSearch('');
                setVegOnly(false);
                setSpicyOnly(false);
              }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="dish-grid">
            {dishes.map((dish) => (
              <DishCard
                key={dish._id}
                dish={dish}
                quantity={cartMap.get(dish._id) || 0}
                onAdd={addToCart}
                onIncrement={incrementItem}
                onDecrement={decrementItem}
                onSelect={setSelectedDish}
              />
            ))}
          </div>
        )}
      </main>

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onIncrement={incrementItem}
        onDecrement={decrementItem}
        onClearCart={() => setCart([])}
        user={user}
        onOrderSuccess={handleOrderSuccess}
      />

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthSuccess={setUser}
      />

      <OrdersModal
        isOpen={ordersOpen}
        onClose={() => setOrdersOpen(false)}
        user={user}
        latestOrder={latestOrder}
      />

      <DishModal
        dish={selectedDish}
        onClose={() => setSelectedDish(null)}
        onAdd={addToCart}
      />

      <Footer onNavAction={handleNavAction} />
    </>
  );
}
