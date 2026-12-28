import { useRef, useState } from 'react';
import { FaShoppingCart } from 'react-icons/fa';
import { MdHome, MdPerson } from 'react-icons/md';

export const NAV_ITEMS = [
  { id: 'home', label: 'Home' },
  {
    id: 'menu',
    label: 'Menu',
    children: [
      { label: 'Signature Bowls', action: { category: 'Signature Bowls' } },
      { label: 'Wood-Fired Pizza', action: { category: 'Wood-Fired Pizza' } },
      { label: 'Artisan Burgers', action: { category: 'Artisan Burgers' } },
      { label: 'Asian Fusion', action: { category: 'Asian Fusion' } },
      { label: 'Healthy Salads', action: { category: 'Healthy Salads' } },
      { label: 'Desserts', action: { category: 'Desserts' } },
      { label: 'Beverages', action: { category: 'Beverages' } },
    ],
  },
  {
    id: 'specials',
    label: 'Specials',
    children: [
      { label: "Chef's Recommended", action: { sort: 'featured', category: 'All' } },
      { label: 'Pure Veg Picks', action: { vegOnly: true, category: 'All' } },
      { label: 'Spicy Favorites', action: { spicyOnly: true, category: 'All' } },
      { label: 'Top Rated (4.8★+)', action: { sort: 'rating', category: 'All' } },
    ],
  },
  { id: 'offers', label: 'Offers' },
  { id: 'contact', label: 'Contact' },
  { id: 'about', label: 'About' },
];

export default function Navbar({
  search,
  onSearchChange,
  cartCount,
  onOpenCart,
  user,
  onOpenAuth,
  onNavAction,
  theme,
  onToggleTheme,
  onOpenPartner,
  onOpenRoleDashboard,
  onOpenProfile,
}) {
  const [openDropdown, setOpenDropdown] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeTimerRef = useRef(null);

  function handleMouseEnter(id) {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setOpenDropdown(id);
  }

  function handleMouseLeave() {
    closeTimerRef.current = setTimeout(() => {
      setOpenDropdown(null);
    }, 1000);
  }

  function handleItemClick(item) {
    if (item.children) {
      setOpenDropdown((prev) => (prev === item.id ? null : item.id));
      return;
    }
    setOpenDropdown(null);
    onNavAction(item.id);
  }

  function handleSubClick(sub) {
    setOpenDropdown(null);
    onNavAction('sub', sub.action);
  }

  return (
    <>
      <div
        className="top-promo-bar"
        style={{
          background: '#1e293b',
          color: 'rgba(248,250,252,0.88)',
          fontSize: 12,
          borderBottom: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <div
          style={{
            maxWidth: 1240,
            margin: '0 auto',
            padding: '6px 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <span>🔥 Fresh Chef-Curated Meals · 25 Min Delivery · Use Code <strong>CHEF20</strong></span>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" aria-label="Facebook" style={{ color: '#fff' }}>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.6-1.5h1.6V4.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1V11H7.5v3h2.8v8h3.2z" /></svg>
            </a>
            <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" aria-label="Instagram" style={{ color: '#fff' }}>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="2" width="20" height="20" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" /></svg>
            </a>
            <a href="https://youtube.com" target="_blank" rel="noopener noreferrer" aria-label="YouTube" style={{ color: '#fff' }}>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.94 2C5.12 20 12 20 12 20s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z" /><polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02" fill="currentColor" stroke="none" /></svg>
            </a>
            <a href="https://x.com" target="_blank" rel="noopener noreferrer" aria-label="X" style={{ color: '#fff' }}>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
            </a>
            <a href="https://threads.net" target="_blank" rel="noopener noreferrer" aria-label="Threads" style={{ color: '#fff' }}>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.563c-1.108-4.017-3.924-6.06-8.3-6.085-5.736.038-8.606 3.363-8.645 9.956.039 6.592 2.91 9.917 8.645 9.955 2.755-.019 4.863-.703 6.447-2.092 1.72-1.508 2.515-3.635 2.362-6.322-.105-1.855-.817-3.322-2.058-4.243-.594-.441-1.32-.757-2.16-.943-.285 2.047-1.12 3.577-2.487 4.552-1.196.854-2.707 1.247-4.371 1.137-2.615-.173-4.39-1.766-4.525-4.06-.074-1.26.35-2.388 1.194-3.175.878-.82 2.13-1.265 3.622-1.287 1.178-.017 2.265.17 3.24.556-.214-1.22-.77-2.036-1.737-2.502-.77-.37-1.737-.488-2.796-.341l-.29-2.08c1.434-.2 2.773-.043 3.876.49 1.662.801 2.662 2.345 2.97 4.59.68.268 1.304.607 1.855 1.016 1.675 1.244 2.642 3.163 2.798 5.55.197 3.31-.827 6.017-2.963 7.89-1.958 1.716-4.585 2.602-7.807 2.625zm-.416-7.612c1.196.08 2.212-.175 2.937-.693.83-.592 1.375-1.56 1.58-2.815-.79-.253-1.662-.377-2.602-.363-1.736.026-2.818.818-2.752 2.018.07 1.213 1.072 1.773 2.837 1.853z" /></svg>
            </a>
          </div>
        </div>
      </div>
      <header className="navbar">
      <div className="nav-inner">
        <div className="brand" onClick={() => onNavAction('home')}>
          <img
            src="/chefnavi-logo.webp"
            alt=""
            width={40}
            height={40}
            decoding="async"
            style={{ width: 40, height: 40, borderRadius: 12, objectFit: 'cover' }}
          />
          <div className="brand-text">
            <span className="brand-title">CHEFNAVI</span>
            <span className="brand-sub">Gourmet Kitchen</span>
          </div>
        </div>

        <nav className="primary-nav" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => (
            <div
              key={item.id}
              className={`nav-item ${openDropdown === item.id ? 'open' : ''}`}
              onMouseEnter={() => item.children && handleMouseEnter(item.id)}
              onMouseLeave={() => item.children && handleMouseLeave()}
            >
              <button
                type="button"
                className="nav-link"
                onClick={() => handleItemClick(item)}
                aria-expanded={item.children ? openDropdown === item.id : undefined}
              >
                {item.label}
                {item.children && <span className="nav-caret">▾</span>}
              </button>

              {item.children && (
                <div className="nav-dropdown" role="menu">
                  {item.children.map((sub) => (
                    <button
                      key={sub.label}
                      type="button"
                      className="nav-dropdown-item"
                      role="menuitem"
                      onClick={() => handleSubClick(sub)}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>

        <div className="nav-search">
          <span className="nav-search-icon">🔍</span>
          <input
            type="text"
            placeholder="Search dishes..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>

        <div className="nav-actions">
          <button
            type="button"
            className="btn btn-ghost mobile-menu-btn"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle Menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? '✕' : '☰'}
          </button>
          <button
            className="btn btn-ghost desktop-only-action"
            onClick={onToggleTheme}
            title="Toggle Light / Dark Mode"
            style={{ padding: '8px 12px' }}
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>

          {user && (user.role === 'restaurant' || user.role === 'delivery') ? (
            <button className="btn btn-ghost desktop-only-action" onClick={onOpenRoleDashboard}>
              {user.role === 'restaurant' ? '🏪 Kitchen' : '🛵 Rider'}
            </button>
          ) : (
            <button className="btn btn-ghost desktop-only-action" onClick={onOpenPartner}>
              Partners
            </button>
          )}

          {user ? (
            <button className="btn btn-ghost desktop-only-action" onClick={onOpenProfile} title="My Profile">
              👤 {user.name.split(' ')[0]}
            </button>
          ) : (
            <button className="btn btn-ghost desktop-only-action" onClick={onOpenAuth}>
              Sign In
            </button>
          )}

          {(!user || user.role === 'customer') && (
            <button className="btn btn-primary" onClick={onOpenCart} aria-label="Cart" title="Cart">
              <FaShoppingCart size={16} aria-hidden="true" />
              <span className="cart-badge" aria-hidden="true">{cartCount}</span>
            </button>
          )}
        </div>
      </div>

      {mobileOpen && (
        <div className="mobile-drawer" role="region" aria-label="Mobile Navigation">
          <div className="mobile-search">
            <span className="nav-search-icon">🔍</span>
            <input
              type="text"
              placeholder="Search dishes..."
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
            />
          </div>
          <div className="mobile-nav-links">
            {NAV_ITEMS.map((item) => (
              <div key={item.id}>
                <button
                  type="button"
                  className="mobile-nav-link"
                  onClick={() => {
                    if (item.children) {
                      onNavAction('sub', item.children[0].action);
                    } else {
                      onNavAction(item.id);
                    }
                    setMobileOpen(false);
                  }}
                >
                  {item.label}
                </button>
              </div>
            ))}
            <div style={{ display: 'flex', gap: 8, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
              <button
                type="button"
                className="mobile-nav-link"
                style={{ flex: 1, textAlign: 'center' }}
                onClick={() => {
                  onToggleTheme();
                  setMobileOpen(false);
                }}
              >
                {theme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode'}
              </button>
              {user && (user.role === 'restaurant' || user.role === 'delivery') ? (
                <button
                  type="button"
                  className="mobile-nav-link"
                  style={{ flex: 1, textAlign: 'center' }}
                  onClick={() => {
                    onOpenRoleDashboard();
                    setMobileOpen(false);
                  }}
                >
                  {user.role === 'restaurant' ? '🏪 Kitchen' : '🛵 Rider'}
                </button>
              ) : (
                <button
                  type="button"
                  className="mobile-nav-link"
                  style={{ flex: 1, textAlign: 'center' }}
                  onClick={() => {
                    onOpenPartner();
                    setMobileOpen(false);
                  }}
                >
                  🏪 Partners
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
    {mobileOpen && (
    <nav className="mobile-bottom-nav" aria-label="Mobile Quick Navigation">
      <button
        type="button"
        className="mobile-bottom-btn"
        onClick={() => {
          onNavAction('home');
          setMobileOpen(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      >
        <MdHome size={20} aria-hidden="true" />
        <span>Home</span>
      </button>
      <button
        type="button"
        className="mobile-bottom-btn"
        onClick={() => {
          setMobileOpen(false);
          if (user) onOpenProfile();
          else onOpenAuth();
        }}
      >
        <MdPerson size={20} aria-hidden="true" />
        <span>{user ? 'Profile' : 'Sign In'}</span>
      </button>
      {(!user || user.role === 'customer') && (
        <button
          type="button"
          className="mobile-bottom-btn mobile-bottom-cart"
          onClick={() => {
            setMobileOpen(false);
            onOpenCart();
          }}
          aria-label="Open Cart"
        >
          <FaShoppingCart size={18} aria-hidden="true" />
          <span>Cart</span>
          {cartCount > 0 && <span className="mobile-bottom-badge">{cartCount}</span>}
        </button>
      )}
    </nav>
    )}
    </>
  );
}
