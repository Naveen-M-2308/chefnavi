import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useScrollReveal } from './hooks/useScrollReveal';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from './api';
import Navbar from './components/Navbar';
import DishCard from './components/DishCard';
import Footer from './components/Footer';
import ErrorBoundary from './components/ErrorBoundary';

const CartDrawer = lazy(() => import('./components/CartDrawer'));
const AuthModal = lazy(() => import('./components/AuthModal'));
const OrdersModal = lazy(() => import('./components/OrdersModal'));
const DishModal = lazy(() => import('./components/DishModal'));
const ProfileModal = lazy(() => import('./components/ProfileModal'));
const ContactModal = lazy(() => import('./components/ContactModal'));
const OffersModal = lazy(() => import('./components/OffersModal'));
const PopularGallery = lazy(() => import('./components/PopularGallery'));

const AdminPanel = lazy(() => import('./components/AdminPanel'));
const AdminLogin = lazy(() => import('./components/AdminLogin'));
const RestaurantDashboard = lazy(() => import('./components/RestaurantDashboard'));
const DeliveryDashboard = lazy(() => import('./components/DeliveryDashboard'));
const PartnerPortalModal = lazy(() => import('./components/PartnerPortalModal'));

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
  const [orderSuccessPopup, setOrderSuccessPopup] = useState(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [partnerOpen, setPartnerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [offersOpen, setOffersOpen] = useState(false);
  const [roleView, setRoleView] = useState(null); // 'restaurant' | 'delivery' | null
  const [theme, setTheme] = useState(() => localStorage.getItem('chefnavi_theme') || 'light');

  const [user, setUser] = useState(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const storefrontRef = useRef(null);
  useScrollReveal(storefrontRef, dishes.length);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('chefnavi_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('chefnavi_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    let active = true;
    api.session().then(({ user }) => {
      if (!active || !user) return;
      setUser(user);
      if (user.role === 'delivery') setRoleView('delivery');
      if (user.role === 'admin') setAdminOpen(true);
    }).catch(() => setError('Unable to restore session. Reconnect and reload.'))
      .finally(() => { if (active) setSessionChecked(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (roleView || adminOpen || location.pathname !== '/') return;
    let active = true;
    setLoading(true);
    setError('');
    let loadingMenu = false;
    let retry;
    const load = () => {
      if (loadingMenu || !active) return;
      clearTimeout(retry);
      loadingMenu = true;
      api
        .getDishes({
          category: category === 'All' ? '' : category,
          search,
          veg: vegOnly,
          spicy: spicyOnly,
          sort,
        })
        .then((res) => {
          if (active) {
            setDishes(res.dishes || []);
            if (res.dishes?.some(d => d.deliveryAvailable === false)) {
              retry = setTimeout(() => { if (!document.hidden) load(); }, 30000);
            }
          }
        })
        .catch((err) => {
          if (active) setError(err.message);
        })
        .finally(() => {
          loadingMenu = false;
          if (active) setLoading(false);
        });
    };
    const timer = setTimeout(load, 180);
    window.addEventListener('focus', load);

    return () => {
      active = false;
      clearTimeout(timer);
      clearTimeout(retry);
      window.removeEventListener('focus', load);
    };
  }, [category, search, vegOnly, spicyOnly, sort, roleView, adminOpen, location.pathname]);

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

  useEffect(() => {
    function expire() {
      clearSession();
      setError('Session expired. Please sign in again.');
    }
    window.addEventListener('session-expired', expire);
    return () => window.removeEventListener('session-expired', expire);
  }, []);

  async function handleLogout(all = false) {
    try { await api.logout(all === true); }
    catch (err) {
      if (!/expired|Authentication required/i.test(err.message)) {
        window.alert('Could not sign out. Reconnect and try again.');
        return;
      }
    }
    clearSession();
  }

  function clearSession() {
    setLatestOrder(null);
    setOrdersOpen(false);
    setUser(null);
    setAdminOpen(false);
    setRoleView(null);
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

  const routeFallback = <div style={{ minHeight: '60vh', display: 'grid', placeItems: 'center' }}><p>Loading…</p></div>;

  if (location.pathname === '/admin') {
    if (!sessionChecked) return routeFallback;
    return (
      <ErrorBoundary>
        <Suspense fallback={routeFallback}>
          {user?.role === 'admin' ? (
            <AdminPanel
              onClose={() => { setAdminOpen(false); navigate('/'); }}
              onDataChanged={refreshDishes}
            />
          ) : (
            <AdminLogin
              onLoginSuccess={(loggedInUser) => {
                setUser(loggedInUser);
                setAdminOpen(true);
              }}
              onBackToStore={() => navigate('/')}
            />
          )}
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (location.pathname === '/delivery') {
    if (!sessionChecked) return routeFallback;
    if (user?.role === 'delivery') {
      return (
        <ErrorBoundary>
          <Suspense fallback={routeFallback}>
            <DeliveryDashboard
              onClose={() => { setRoleView(null); navigate('/'); }}
              onLogout={handleLogout}
            />
          </Suspense>
        </ErrorBoundary>
      );
    }
    return (
      <ErrorBoundary>
        <Suspense fallback={routeFallback}>
          <PartnerPortalModal
            isOpen
            initialRole="delivery"
            onClose={() => navigate('/')}
            onAuthSuccess={(loggedInUser) => {
              setUser(loggedInUser);
              if (loggedInUser?.role === 'delivery') setRoleView('delivery');
              else if (loggedInUser?.role === 'restaurant') navigate('/restaurant');
            }}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (location.pathname === '/restaurant') {
    if (!sessionChecked) return routeFallback;
    if (user?.role === 'restaurant') {
      return (
        <ErrorBoundary>
          <Suspense fallback={routeFallback}>
            <RestaurantDashboard
              onClose={() => { setRoleView(null); navigate('/'); }}
              onLogout={handleLogout}
            />
          </Suspense>
        </ErrorBoundary>
      );
    }
    return (
      <ErrorBoundary>
        <Suspense fallback={routeFallback}>
          <PartnerPortalModal
            isOpen
            initialRole="restaurant"
            onClose={() => navigate('/')}
            onAuthSuccess={(loggedInUser) => {
              setUser(loggedInUser);
              if (loggedInUser?.role === 'restaurant') setRoleView('restaurant');
              else if (loggedInUser?.role === 'delivery') navigate('/delivery');
            }}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (location.pathname !== '/') {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
        <div className="modal" style={{ maxWidth: 440, textAlign: 'center' }}>
          <h1 style={{ margin: '0 0 8px', fontSize: 42 }}>404</h1>
          <h2 style={{ margin: '0 0 8px' }}>Page Not Found</h2>
          <p style={{ color: 'var(--ink-muted)', fontSize: 14, margin: '0 0 18px' }}>
            The page you requested does not exist on CHEFNAVI.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/')}>
            Back to CHEFNAVI Menu
          </button>
        </div>
      </div>
    );
  }

  if (adminOpen && user?.role === 'admin') {
    return (
      <ErrorBoundary>
        <Suspense fallback={routeFallback}>
          <AdminPanel
            onClose={() => setAdminOpen(false)}
            onDataChanged={refreshDishes}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (roleView === 'restaurant' && user?.role === 'restaurant') {
    return (
      <ErrorBoundary>
        <Suspense fallback={routeFallback}>
          <RestaurantDashboard
            onClose={() => setRoleView(null)}
            onLogout={handleLogout}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (roleView === 'delivery' && user?.role === 'delivery') {
    return (
      <ErrorBoundary>
        <Suspense fallback={routeFallback}>
          <DeliveryDashboard
            onClose={() => setRoleView(null)}
            onLogout={handleLogout}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  function handleOrderSuccess(order) {
    setLatestOrder(order);
    setCartOpen(false);
    setOrderSuccessPopup(order);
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
      setOffersOpen(true);
      return;
    }
    if (id === 'about') {
      document.getElementById('about-section')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (id === 'contact' || payload.scrollTo === 'site-footer') {
      setContactOpen(true);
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
    <div ref={storefrontRef}>
      <Navbar
        search={search}
        onSearchChange={setSearch}
        cartCount={totalCartCount}
        onOpenCart={() => setCartOpen(true)}
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
        onNavAction={handleNavAction}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onOpenPartner={() => setPartnerOpen(true)}
        onOpenRoleDashboard={() => setRoleView(user?.role)}
        onOpenProfile={() => setProfileOpen(true)}
      />

      {ordersOpen && (
        <Suspense fallback={null}>
          <OrdersModal
            key={'orders-' + (user?.id || 'guest')}
            isOpen={ordersOpen}
            onOpen={() => setOrdersOpen(true)}
            onClose={() => setOrdersOpen(false)}
            user={user}
            latestOrder={latestOrder}
          />
        </Suspense>
      )}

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
              src="https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=720&fm=webp&q=75"
              alt="CHEFNAVI Signature Spread"
              width={540}
              height={360}
              fetchPriority="high"
              decoding="async"
            />
            <div className="hero-promo-tag">
              Free delivery on orders <span>₹499+</span>
            </div>
          </div>
        </div>
      </section>

      <section
        className="container"
        id="about-section"
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          paddingTop: 48,
          paddingBottom: 48,
        }}
      >
        <div
          style={{
            width: '100%',
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 24,
            padding: '44px 36px',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 32, alignItems: 'center', marginBottom: 32 }}>
            <div>
              <span className="status-pill">About CHEFNAVI</span>
              <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 'clamp(28px, 3.6vw, 42px)', lineHeight: 1.15, margin: '14px 0 14px' }}>
                Crafted by Chefs. Delivered with Precision.
              </h2>
              <p style={{ color: 'var(--ink-muted)', lineHeight: 1.75, margin: '0 0 14px', fontSize: 15.5 }}>
                CHEFNAVI was founded with a simple promise: restaurant-grade culinary craft shouldn’t
                lose its soul in transit. We partner directly with chef-led kitchens, source farm-fresh
                produce every morning, and prepare every bowl, wood-fired pizza, and artisan burger
                strictly to order.
              </p>
              <p style={{ color: 'var(--ink-muted)', lineHeight: 1.75, margin: 0, fontSize: 15.5 }}>
                Our 4-role platform connects Customers, Partner Kitchens, Delivery Riders, and
                Operations in real time—featuring live 3-stage order tracking, interactive map routing,
                and 4-digit OTP-verified doorstep handoff.
              </p>
            </div>

            <div style={{ borderRadius: 20, overflow: 'hidden', border: '1px solid var(--border)', height: 340 }}>
              <img
                src="https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=560&fm=webp&q=75"
                alt="CHEFNAVI Chef Cooking"
                width={520}
                height={340}
                loading="lazy"
                decoding="async"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
          </div>

          <div className="kpi-grid" style={{ marginBottom: 0 }}>
            <div className="kpi-card">
              <span>🍲 Freshly Cooked</span>
              <strong style={{ fontSize: 18 }}>100% Made to Order</strong>
            </div>
            <div className="kpi-card">
              <span>⚡ Express Delivery</span>
              <strong style={{ fontSize: 18 }}>25 Min Avg. Time</strong>
            </div>
            <div className="kpi-card">
              <span>🔐 Safe Handoff</span>
              <strong style={{ fontSize: 18 }}>4-Digit Delivery OTP</strong>
            </div>
            <div className="kpi-card">
              <span>⭐ Top Rated</span>
              <strong style={{ fontSize: 18 }}>4.9 / 5.0 Customer Score</strong>
            </div>
          </div>
        </div>
      </section>

      {dishes.length > 0 && (
        <Suspense fallback={null}>
          <PopularGallery dishes={dishes} onSelectDish={setSelectedDish} />
        </Suspense>
      )}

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
              aria-label="Sort dishes"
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

      <section className="container" style={{ marginTop: 32, marginBottom: 40 }}>
        <div
          id="how-it-works-section"
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 24,
            padding: '36px 28px',
            boxShadow: 'var(--shadow-sm)',
            marginBottom: 24,
          }}
        >
          <span className="status-pill">Simple 3-Step Experience</span>
          <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 'clamp(24px, 3vw, 34px)', margin: '12px 0 8px' }}>
            From Kitchen Flame to Your Doorstep
          </h2>
          <p style={{ color: 'var(--ink-muted)', margin: '0 0 24px', maxWidth: 680 }}>
            Every order on CHEFNAVI is cooked fresh, packed with care, and guided turn-by-turn to your exact map pin.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
            <div className="kpi-card" style={{ alignItems: 'flex-start', textAlign: 'left' }}>
              <span style={{ fontSize: 22 }}>📍</span>
              <strong style={{ fontSize: 16, marginTop: 6 }}>1. Pin Exact Location</strong>
              <p style={{ margin: '6px 0 0', fontSize: 13.5, color: 'var(--ink-muted)', lineHeight: 1.6 }}>
                Search by street, landmark, or Tamil Nadu PIN code and fine-tune your delivery pin on the interactive map.
              </p>
            </div>
            <div className="kpi-card" style={{ alignItems: 'flex-start', textAlign: 'left' }}>
              <span style={{ fontSize: 22 }}>🍳</span>
              <strong style={{ fontSize: 16, marginTop: 6 }}>2. Cooked Fresh to Order</strong>
              <p style={{ margin: '6px 0 0', fontSize: 13.5, color: 'var(--ink-muted)', lineHeight: 1.6 }}>
                Partner kitchens accept your order live, prepare dishes fresh, and verify rider pickup with a secure pickup code.
              </p>
            </div>
            <div className="kpi-card" style={{ alignItems: 'flex-start', textAlign: 'left' }}>
              <span style={{ fontSize: 22 }}>🛵</span>
              <strong style={{ fontSize: 16, marginTop: 6 }}>3. Live Track & OTP Handoff</strong>
              <p style={{ margin: '6px 0 0', fontSize: 13.5, color: 'var(--ink-muted)', lineHeight: 1.6 }}>
                Watch your rider approach in real time and confirm delivery safely using your 4-digit Delivery OTP.
              </p>
            </div>
          </div>
        </div>

        <div
          id="coverage-section"
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 24,
            padding: '32px 28px',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 24, alignItems: 'start' }}>
            <div className="coverage-left">
              <span className="status-pill">Tamil Nadu Coverage & Support</span>
              <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 'clamp(22px, 2.8vw, 30px)', margin: '12px 0 10px' }}>
                Built for Speed, Safety & Local Kitchens
              </h2>
              <p style={{ color: 'var(--ink-muted)', lineHeight: 1.7, margin: '0 0 16px', fontSize: 14.5 }}>
                Serving Coimbatore, Tiruppur, Palladam, and surrounding Tamil Nadu neighborhoods with flexible Cash on Delivery and secure online checkout.
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => document.getElementById('menu-section')?.scrollIntoView({ behavior: 'smooth' })}
                >
                  Browse Full Menu
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setPartnerOpen(true)}
                >
                  Become a Partner
                </button>
              </div>
            </div>

            <div className="coverage-faq" style={{ display: 'grid', gap: 12 }}>
              <div style={{ padding: '14px 16px', borderRadius: 14, background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
                <strong style={{ display: 'block', fontSize: 14, marginBottom: 4 }}>What payment methods are supported?</strong>
                <span style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}>
                  You can pay via Cash on Delivery (COD) or online checkout, and use promo codes like <strong>CHEF10</strong> or <strong>CHEF20</strong>.
                </span>
              </div>
              <div style={{ padding: '14px 16px', borderRadius: 14, background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
                <strong style={{ display: 'block', fontSize: 14, marginBottom: 4 }}>How does OTP delivery verification work?</strong>
                <span style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}>
                  When your rider arrives, share the 4-digit OTP shown on your Track Order screen to complete the handoff securely.
                </span>
              </div>
              <div style={{ padding: '14px 16px', borderRadius: 14, background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
                <strong style={{ display: 'block', fontSize: 14, marginBottom: 4 }}>Can kitchens and riders join CHEFNAVI?</strong>
                <span style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}>
                  Yes! Register through the Partner Portal using email OTP verification and pin your location directly on the map.
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {cartOpen && (
        <Suspense fallback={null}>
          <CartDrawer
            key={user?.id || 'guest'}
            isOpen={cartOpen}
            onClose={() => setCartOpen(false)}
            items={cart}
            onIncrement={incrementItem}
            onDecrement={decrementItem}
            onClearCart={() => setCart([])}
            user={user}
            onOpenAuth={() => setAuthOpen(true)}
            onOrderSuccess={handleOrderSuccess}
          />
        </Suspense>
      )}

      {authOpen && (
        <Suspense fallback={null}>
          <AuthModal
            isOpen={authOpen}
            onClose={() => setAuthOpen(false)}
            onAuthSuccess={(loggedInUser) => {
              setUser(loggedInUser);
              if (loggedInUser?.role === 'admin') {
                setAdminOpen(true);
              }
            }}
          />
        </Suspense>
      )}

      {orderSuccessPopup && (
        <div className="overlay center" onClick={() => setOrderSuccessPopup(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420, textAlign: 'center' }}>
            <div style={{ fontSize: 44, marginBottom: 8 }}>🎉</div>
            <h3 style={{ margin: '0 0 8px' }}>Order Placed Successfully!</h3>
            <p style={{ color: 'var(--ink-muted)', fontSize: 14, margin: '0 0 16px' }}>
              Thank you for ordering with <strong>CHEFNAVI</strong>. Your food is being prepared fresh.
            </p>
            <div className="order-card" style={{ textAlign: 'left', marginBottom: 18 }}>
              <div style={{ marginBottom: 6 }}><strong>Order ID:</strong> #{orderSuccessPopup.orderNumber}</div>
              <div style={{ marginBottom: 6 }}><strong>Total:</strong> ₹{orderSuccessPopup.total} ({orderSuccessPopup.paymentMethod})</div>
              <div><strong>Delivering to:</strong> {orderSuccessPopup.customerInfo?.address}</div>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setOrderSuccessPopup(null)}
              >
                Continue
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => {
                  setOrderSuccessPopup(null);
                  setOrdersOpen(true);
                }}
              >
                Track Order
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedDish && (
        <Suspense fallback={null}>
          <DishModal
            dish={dishes.find(d => d._id === selectedDish._id) || selectedDish}
            onClose={() => setSelectedDish(null)}
            onAdd={addToCart}
          />
        </Suspense>
      )}

      {partnerOpen && (
        <Suspense fallback={null}>
          <PartnerPortalModal
            isOpen={partnerOpen}
            onClose={() => setPartnerOpen(false)}
            onAuthSuccess={(loggedInUser) => {
              setUser(loggedInUser);
              if (loggedInUser?.role === 'restaurant') setRoleView('restaurant');
              if (loggedInUser?.role === 'delivery') setRoleView('delivery');
            }}
          />
        </Suspense>
      )}

      {profileOpen && (
        <Suspense fallback={null}>
          <ProfileModal
            isOpen={profileOpen}
            onClose={() => setProfileOpen(false)}
            user={user}
            onUserUpdated={setUser}
            onOpenOrders={() => setOrdersOpen(true)}
            onLogout={handleLogout}
            onResetTheme={() => setTheme('light')}
          />
        </Suspense>
      )}

      {contactOpen && (
        <Suspense fallback={null}>
          <ContactModal
            isOpen={contactOpen}
            onClose={() => setContactOpen(false)}
          />
        </Suspense>
      )}

      {offersOpen && (
        <Suspense fallback={null}>
          <OffersModal
            isOpen={offersOpen}
            onClose={() => setOffersOpen(false)}
            onApplyOffer={() => {
              setOffersOpen(false);
              setCartOpen(true);
            }}
          />
        </Suspense>
      )}

      <a
        href={`https://wa.me/916379052630?text=${encodeURIComponent(
          'Hii Naveen, my queries is: '
        )}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="WhatsApp Support & Order"
        title="WhatsApp Queries & Order"
        className="whatsapp-fab"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.82 14.07c-.24.68-1.4 1.3-1.95 1.38-.52.08-1.18.11-1.9-.12-.44-.14-1-.33-1.72-.64-3.03-1.31-5-4.35-5.15-4.55-.15-.2-1.23-1.64-1.23-3.13 0-1.49.78-2.22 1.06-2.52.28-.3.61-.38.81-.38.2 0 .41 0 .59.01.19.01.44-.07.69.53.26.62.88 2.14.96 2.3.08.16.13.35.02.55-.11.2-.16.33-.32.51-.16.18-.34.4-.48.54-.16.16-.32.33-.14.65.18.32.81 1.34 1.74 2.17 1.2 1.07 2.21 1.4 2.53 1.56.32.16.51.13.7-.08.19-.21.81-.94 1.03-1.26.22-.32.43-.27.72-.16.29.11 1.85.87 2.17 1.03.32.16.53.24.61.37.08.13.08.76-.16 1.44z" />
        </svg>
        WhatsApp
      </a>

      <Footer onNavAction={handleNavAction} />
    </div>
  );
}
