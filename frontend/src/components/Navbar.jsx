import { useState } from 'react';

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
  {
    id: 'catering',
    label: 'Catering',
    children: [
      { label: 'Corporate Lunch Boxes', action: { scrollTo: 'site-footer' } },
      { label: 'Private Chef Events', action: { scrollTo: 'site-footer' } },
      { label: 'Party Platters', action: { scrollTo: 'site-footer' } },
    ],
  },
  { id: 'offers', label: 'Offers' },
  { id: 'track', label: 'Track Order' },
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
  onOpenAdmin,
}) {
  const [openDropdown, setOpenDropdown] = useState(null);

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
          <div className="brand-mark">C</div>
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
              onMouseEnter={() => item.children && setOpenDropdown(item.id)}
              onMouseLeave={() => item.children && setOpenDropdown(null)}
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
          {user?.role === 'admin' && (
            <button className="btn btn-ghost" onClick={onOpenAdmin} style={{ borderColor: 'var(--accent)', color: 'var(--accent-dark)' }}>
              Admin
            </button>
          )}
          {user ? (
            <button className="btn btn-ghost" onClick={onLogout} title="Sign out">
              {user.name.split(' ')[0]} · Sign out
            </button>
          ) : (
            <button className="btn btn-ghost" onClick={onOpenAuth}>
              Sign In
            </button>
          )}

          <button className="btn btn-primary" onClick={onOpenCart}>
            Cart
            <span className="cart-badge">{cartCount}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
