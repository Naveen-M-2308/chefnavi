import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  LuHouse,
  LuUtensilsCrossed,
  LuChefHat,
  LuTag,
  LuInfo,
  LuPhone,
  LuHandshake,
  LuSearch,
  LuSun,
  LuMoon,
  LuUser,
  LuShoppingCart,
} from 'react-icons/lu';
import { MdHome, MdPerson } from 'react-icons/md';

export const NAV_ITEMS = [
  { id: 'home', label: 'Home', tooltip: 'Home', Icon: LuHouse },
  {
    id: 'menu',
    label: 'Menu',
    tooltip: 'Menu',
    Icon: LuUtensilsCrossed,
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
    tooltip: 'Specials',
    Icon: LuChefHat,
    children: [
      { label: "Chef's Recommended", action: { sort: 'featured', category: 'All' } },
      { label: 'Pure Veg Picks', action: { vegOnly: true, category: 'All' } },
      { label: 'Spicy Favorites', action: { spicyOnly: true, category: 'All' } },
      { label: 'Top Rated (4.8★+)', action: { sort: 'rating', category: 'All' } },
    ],
  },
  { id: 'offers', label: 'Offers', tooltip: 'Offers', Icon: LuTag },
  { id: 'about', label: 'About', tooltip: 'About Us', Icon: LuInfo },
  { id: 'contact', label: 'Contact', tooltip: 'Contact Us', Icon: LuPhone },
  { id: 'partners', label: 'Partners', tooltip: 'Partners', Icon: LuHandshake, isPartners: true },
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
  const location = useLocation();
  const navigate = useNavigate();
  const [activeNav, setActiveNav] = useState('home');
  const [openDropdown, setOpenDropdown] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [hoveredId, setHoveredId] = useState(null);

  const headerRef = useRef(null);
  const gsapRef = useRef(null);
  const closeTimerRef = useRef(null);
  const openedByHoverRef = useRef(null);
  const searchTriggerRef = useRef(null);
  const searchInputRef = useRef(null);
  const mobileCloseRef = useRef(null);
  const mobileTriggerRef = useRef(null);
  const iconRefs = useRef({});
  const tooltipRefs = useRef({});

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let cancelled = false;
    import('gsap').then(({ default: gsap }) => {
      if (!cancelled) gsapRef.current = gsap;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (location.pathname === '/admin') setActiveNav('partners');
    else if (location.pathname === '/restaurant') setActiveNav('partners');
    else if (location.pathname === '/delivery') setActiveNav('partners');
    else if (location.pathname === '/') setActiveNav((prev) => prev || 'home');
  }, [location.pathname]);

  useEffect(() => {
    if (!searchOpen) return undefined;
    const t = setTimeout(() => searchInputRef.current?.focus(), 40);
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        searchTriggerRef.current?.focus();
      }
    };
    const onClickOutside = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [searchOpen]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = setTimeout(() => mobileCloseRef.current?.focus(), 50);

    const onKey = (e) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        mobileTriggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      const gsap = gsapRef.current;
      if (gsap) {
        gsap.killTweensOf(Object.values(iconRefs.current));
        gsap.killTweensOf(Object.values(tooltipRefs.current));
      }
    };
  }, []);

  function animateIconIn(id) {
    setHoveredId(id);
    const gsap = gsapRef.current;
    const iconEl = iconRefs.current[id];
    const tipEl = tooltipRefs.current[id];
    if (!gsap || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (iconEl) {
      gsap.to(iconEl, { y: -3, scale: 1.1, duration: 0.2, ease: 'power2.out', overwrite: 'auto' });
    }
    if (tipEl) {
      gsap.fromTo(
        tipEl,
        { opacity: 0, y: -4 },
        { opacity: 1, y: 0, duration: 0.2, ease: 'power2.out', overwrite: 'auto' }
      );
    }
  }

  function animateIconOut(id) {
    setHoveredId((prev) => (prev === id ? null : prev));
    const gsap = gsapRef.current;
    const iconEl = iconRefs.current[id];
    const tipEl = tooltipRefs.current[id];
    if (!gsap || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (iconEl) {
      gsap.to(iconEl, { y: 0, scale: 1, duration: 0.2, ease: 'power2.out', overwrite: 'auto' });
    }
    if (tipEl) {
      gsap.to(tipEl, { opacity: 0, y: -4, duration: 0.16, ease: 'power2.out', overwrite: 'auto' });
    }
  }

  function handleMouseEnter(item) {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    animateIconIn(item.id);
    if (item.children || item.isPartners) {
      openedByHoverRef.current = item.id;
      setOpenDropdown(item.id);
    }
  }

  function handleMouseLeave(item) {
    animateIconOut(item.id);
    if (openedByHoverRef.current === item.id) openedByHoverRef.current = null;
    if (item.children || item.isPartners) {
      closeTimerRef.current = setTimeout(() => {
        setOpenDropdown(null);
      }, 260);
    }
  }

  function handleItemClick(item) {
    if (item.children || item.isPartners) {
      if (openedByHoverRef.current === item.id) {
        openedByHoverRef.current = null;
        setOpenDropdown(item.id);
        return;
      }
      setOpenDropdown((prev) => (prev === item.id ? null : item.id));
      return;
    }
    setActiveNav(item.id);
    setOpenDropdown(null);
    onNavAction(item.id);
  }

  function handleSubClick(parentId, sub) {
    setActiveNav(parentId);
    setOpenDropdown(null);
    onNavAction('sub', sub.action);
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    document.getElementById('menu-section')?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <>
      <header ref={headerRef} className="chefnavi-action-dock-header">
        <div className="dock-shell">
          {/* LEFT: Mobile Hamburger + Brand Identity */}
          <div className="dock-left">
            <button
              ref={mobileTriggerRef}
              type="button"
              className="dock-hamburger"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle Menu"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? '✕' : '☰'}
            </button>

            <a
              href="#top"
              className="dock-brand"
              onClick={(e) => {
                e.preventDefault();
                setActiveNav('home');
                onNavAction('home');
              }}
            >
              <img
                src="/chefnavi-logo.webp"
                alt="CHEFNAVI"
                width={38}
                height={38}
                decoding="async"
                className="dock-logo"
              />
              <div className="dock-brand-text">
                <span className="dock-brand-title">CHEFNAVI</span>
                <span className="dock-brand-sub">Gourmet Kitchen</span>
              </div>
            </a>
          </div>

          {/* CENTER: Icon-Only Navigation with GSAP Tooltips */}
          <nav className="dock-center-nav" aria-label="Primary Navigation">
            {NAV_ITEMS.map((item) => {
              const IconComp = item.Icon;
              const isActive = activeNav === item.id;
              const hasMenu = Boolean(item.children || item.isPartners);
              const isOpen = openDropdown === item.id;
              const tipVisible = hoveredId === item.id;

              return (
                <div
                  key={item.id}
                  className={`dock-nav-item ${isOpen ? 'open' : ''}`}
                  onMouseEnter={() => handleMouseEnter(item)}
                  onMouseLeave={() => handleMouseLeave(item)}
                >
                  <button
                    type="button"
                    className={`dock-nav-btn ${isActive ? 'active' : ''}`}
                    onClick={() => handleItemClick(item)}
                    onFocus={() => animateIconIn(item.id)}
                    onBlur={() => animateIconOut(item.id)}
                    aria-label={item.tooltip}
                    aria-current={isActive ? 'page' : undefined}
                    aria-expanded={hasMenu ? isOpen : undefined}
                    aria-haspopup={hasMenu ? 'menu' : undefined}
                  >
                    <span
                      ref={(el) => {
                        iconRefs.current[item.id] = el;
                      }}
                      className="dock-nav-icon-wrap"
                    >
                      <IconComp size={22} strokeWidth={1.8} aria-hidden="true" />
                    </span>
                  </button>

                  <span
                    ref={(el) => {
                      tooltipRefs.current[item.id] = el;
                    }}
                    className={`dock-tooltip ${tipVisible ? 'visible' : ''}`}
                    role="tooltip"
                  >
                    {item.tooltip}
                  </span>

                  {item.children && (
                    <div className="dock-dropdown" role="menu">
                      {item.children.map((sub) => (
                        <button
                          key={sub.label}
                          type="button"
                          className="dock-dropdown-item"
                          role="menuitem"
                          onClick={() => handleSubClick(item.id, sub)}
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {item.isPartners && (
                    <div className="dock-dropdown" role="menu">
                      {user && (user.role === 'restaurant' || user.role === 'delivery') ? (
                        <button
                          type="button"
                          className="dock-dropdown-item"
                          role="menuitem"
                          onClick={() => {
                            setOpenDropdown(null);
                            onOpenRoleDashboard();
                          }}
                        >
                          {user.role === 'restaurant' ? 'Kitchen Dashboard' : 'Rider Dashboard'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="dock-dropdown-item"
                          role="menuitem"
                          onClick={() => {
                            setOpenDropdown(null);
                            onOpenPartner();
                          }}
                        >
                          Partner Portal (Join / Sign In)
                        </button>
                      )}
                      <button
                        type="button"
                        className="dock-dropdown-item"
                        role="menuitem"
                        onClick={() => {
                          setOpenDropdown(null);
                          navigate('/restaurant');
                        }}
                      >
                        Restaurant Partner
                      </button>
                      <button
                        type="button"
                        className="dock-dropdown-item"
                        role="menuitem"
                        onClick={() => {
                          setOpenDropdown(null);
                          navigate('/delivery');
                        }}
                      >
                        Delivery Partner
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* RIGHT: Action Dock */}
          <div className="dock-right">
            <div className="dock-action-panel">
              <button
                ref={searchTriggerRef}
                type="button"
                className={`dock-action-btn ${searchOpen ? 'active' : ''}`}
                onClick={() => setSearchOpen((prev) => !prev)}
                aria-label="Search dishes"
                aria-expanded={searchOpen}
              >
                <LuSearch size={19} strokeWidth={1.8} aria-hidden="true" />
                <span className="dock-action-label">Search</span>
              </button>

              <button
                type="button"
                className="dock-action-btn dock-desktop-action"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                title="Toggle Light / Dark Mode"
              >
                {theme === 'dark' ? (
                  <LuSun size={19} strokeWidth={1.8} aria-hidden="true" />
                ) : (
                  <LuMoon size={19} strokeWidth={1.8} aria-hidden="true" />
                )}
                <span className="dock-action-label">{theme === 'dark' ? 'Light' : 'Dark'}</span>
              </button>

              <button
                type="button"
                className="dock-action-btn dock-desktop-action"
                onClick={user ? onOpenProfile : onOpenAuth}
                aria-label={user ? 'My Profile' : 'Sign In'}
                title={user ? 'My Profile' : 'Sign In'}
              >
                <LuUser size={19} strokeWidth={1.8} aria-hidden="true" />
                <span className="dock-action-label">{user ? user.name.split(' ')[0] : 'Sign In'}</span>
              </button>

              {(!user || user.role === 'customer') && (
                <button
                  type="button"
                  className="dock-action-btn dock-cart-btn"
                  onClick={onOpenCart}
                  aria-label="Cart"
                  title="Cart"
                >
                  <span className="dock-cart-icon-wrap">
                    <LuShoppingCart size={19} strokeWidth={1.8} aria-hidden="true" />
                    <span className="dock-cart-badge" aria-hidden="true">{cartCount}</span>
                  </span>
                  <span className="dock-action-label">Cart</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Expandable Search Panel */}
        {searchOpen && (
          <div className="dock-search-panel" role="search">
            <form className="dock-search-form" onSubmit={handleSearchSubmit}>
              <LuSearch size={17} strokeWidth={1.8} aria-hidden="true" className="dock-search-svg" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search dishes, kitchens, or flavors..."
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                aria-label="Search dishes"
              />
              {search && (
                <button
                  type="button"
                  className="dock-search-clear"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                className="dock-search-close"
                onClick={() => {
                  setSearchOpen(false);
                  searchTriggerRef.current?.focus();
                }}
                aria-label="Close search"
              >
                ✕
              </button>
            </form>
          </div>
        )}

        {/* Mobile & Tablet Navigation Drawer */}
        {mobileOpen && (
          <div className="mobile-drawer dock-mobile-drawer" role="dialog" aria-modal="true" aria-label="Mobile Navigation">
            <div className="dock-drawer-head">
              <span className="dock-drawer-label">Navigation</span>
              <button
                ref={mobileCloseRef}
                type="button"
                className="dock-drawer-close"
                onClick={() => {
                  setMobileOpen(false);
                  mobileTriggerRef.current?.focus();
                }}
                aria-label="Close Menu"
              >
                ✕
              </button>
            </div>

            <div className="mobile-search">
              <span className="nav-search-icon" aria-hidden="true">🔍</span>
              <input
                type="text"
                placeholder="Search dishes..."
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
              />
            </div>

            <div className="mobile-nav-links">
              {NAV_ITEMS.map((item) => {
                const IconComp = item.Icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`mobile-nav-link dock-mobile-link ${activeNav === item.id ? 'active' : ''}`}
                    aria-current={activeNav === item.id ? 'page' : undefined}
                    onClick={() => {
                      setActiveNav(item.id);
                      if (item.isPartners) {
                        if (user && (user.role === 'restaurant' || user.role === 'delivery')) {
                          onOpenRoleDashboard();
                        } else {
                          onOpenPartner();
                        }
                      } else if (item.children) {
                        onNavAction('sub', item.children[0].action);
                      } else {
                        onNavAction(item.id);
                      }
                      setMobileOpen(false);
                    }}
                  >
                    <IconComp size={18} strokeWidth={1.8} aria-hidden="true" />
                    <span>{item.tooltip}</span>
                  </button>
                );
              })}

              <div className="dock-drawer-footer">
                <button
                  type="button"
                  className="mobile-nav-link dock-mobile-link"
                  onClick={() => {
                    onToggleTheme();
                    setMobileOpen(false);
                  }}
                >
                  {theme === 'dark' ? (
                    <LuSun size={18} strokeWidth={1.8} aria-hidden="true" />
                  ) : (
                    <LuMoon size={18} strokeWidth={1.8} aria-hidden="true" />
                  )}
                  <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
                </button>

                <button
                  type="button"
                  className="mobile-nav-link dock-mobile-link"
                  onClick={() => {
                    if (user) onOpenProfile();
                    else onOpenAuth();
                    setMobileOpen(false);
                  }}
                >
                  <LuUser size={18} strokeWidth={1.8} aria-hidden="true" />
                  <span>{user ? `${user.name.split(' ')[0]} (Profile)` : 'Sign In / Register'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      <nav className="mobile-bottom-nav" aria-label="Mobile Quick Navigation">
        <button
          type="button"
          className="mobile-bottom-btn"
          onClick={() => {
            setActiveNav('home');
            onNavAction('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        >
          <MdHome size={20} aria-hidden="true" />
          <span>Home</span>
        </button>
        <button
          type="button"
          className="mobile-bottom-btn"
          onClick={() => (user ? onOpenProfile() : onOpenAuth())}
        >
          <MdPerson size={20} aria-hidden="true" />
          <span>{user ? 'Profile' : 'Sign In'}</span>
        </button>
        {(!user || user.role === 'customer') && (
          <button
            type="button"
            className="mobile-bottom-btn mobile-bottom-cart"
            onClick={onOpenCart}
            aria-label="Cart"
          >
            <LuShoppingCart size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>Cart</span>
            {cartCount > 0 && <span className="mobile-bottom-badge">{cartCount}</span>}
          </button>
        )}
      </nav>
    </>
  );
}
