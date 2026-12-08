import { useRef, useState } from 'react';
import { FaShoppingCart } from 'react-icons/fa';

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
];

export default function Navbar({
  search,
  onSearchChange,
  cartCount,
  onOpenCart,
  user,
  onOpenAuth,
  onLogout,
  onNavAction,
  theme,
  onToggleTheme,
  onOpenPartner,
  onOpenRoleDashboard,
  onOpenProfile,
}) {
  const [openDropdown, setOpenDropdown] = useState(null);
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
    <header className="navbar">
      <div className="nav-inner">
        <div className="brand" onClick={() => onNavAction('home')}>
          <img
            src="/chefnavi-logo.jpg"
            alt=""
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
            className="btn btn-ghost"
            onClick={onToggleTheme}
            title="Toggle Light / Dark Mode"
            style={{ padding: '8px 12px' }}
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>

          {user && (user.role === 'restaurant' || user.role === 'delivery') ? (
            <button className="btn btn-ghost" onClick={onOpenRoleDashboard}>
              {user.role === 'restaurant' ? '🏪 Kitchen' : '🛵 Rider'}
            </button>
          ) : (
            <button className="btn btn-ghost" onClick={onOpenPartner}>
              Partners
            </button>
          )}

          {user ? (
            <button className="btn btn-ghost" onClick={onOpenProfile} title="My Profile">
              👤 {user.name.split(' ')[0]}
            </button>
          ) : (
            <button className="btn btn-ghost" onClick={onOpenAuth}>
              Sign In
            </button>
          )}

          {user && (
            <button className="btn btn-primary" onClick={onOpenCart} aria-label="Cart" title="Cart">
              <FaShoppingCart size={16} />
              <span className="cart-badge">{cartCount}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
