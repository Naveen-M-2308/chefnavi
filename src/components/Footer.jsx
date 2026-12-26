import { NAV_ITEMS } from './Navbar';

export default function Footer({ onNavAction }) {
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer" id="site-footer">
      <div className="footer-inner">
        <div className="footer-grid">
          <div className="footer-brand-col">
            <div className="brand" style={{ color: '#fff', marginBottom: 14 }} onClick={() => onNavAction('home')}>
              <img
                src="/chefnavi-logo.webp"
                alt=""
                width={40}
                height={40}
                loading="lazy"
                decoding="async"
                style={{ width: 40, height: 40, borderRadius: 12, objectFit: 'cover' }}
              />
              <div className="brand-text">
                <span className="brand-title">CHEFNAVI</span>
                <span className="brand-sub" style={{ color: 'rgba(255,255,255,0.6)' }}>
                  Gourmet Kitchen
                </span>
              </div>
            </div>
            <p className="footer-desc">
              Chef-curated meals prepared fresh to order with locally sourced ingredients and
              delivered piping hot across Bengaluru in 25 minutes.
            </p>
            <div className="footer-contact">
              <div>📍 42 Indiranagar 100 Feet Rd, Bengaluru 560038</div>
              <div>📞 +91 80 4123 9876 · 🕒 10:00 AM – 11:30 PM</div>
            </div>

            <div className="social-links" aria-label="Social Media Links">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                title="Instagram"
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="2" width="20" height="20" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                </svg>
              </a>
              <a
                href="https://x.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="X (Twitter)"
                title="X (Twitter)"
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
              <a
                href="https://youtube.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube"
                title="YouTube"
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.94 2C5.12 20 12 20 12 20s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z" />
                  <polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02" fill="currentColor" stroke="none" />
                </svg>
              </a>
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                title="Facebook"
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                  <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.6-1.5h1.6V4.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1V11H7.5v3h2.8v8h3.2z" />
                </svg>
              </a>
              <a
                href="https://threads.net"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Threads"
                title="Threads"
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                  <path d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.563c-1.108-4.017-3.924-6.06-8.3-6.085-5.736.038-8.606 3.363-8.645 9.956.039 6.592 2.91 9.917 8.645 9.955 2.755-.019 4.863-.703 6.447-2.092 1.72-1.508 2.515-3.635 2.362-6.322-.105-1.855-.817-3.322-2.058-4.243-.594-.441-1.32-.757-2.16-.943-.285 2.047-1.12 3.577-2.487 4.552-1.196.854-2.707 1.247-4.371 1.137-2.615-.173-4.39-1.766-4.525-4.06-.074-1.26.35-2.388 1.194-3.175.878-.82 2.13-1.265 3.622-1.287 1.178-.017 2.265.17 3.24.556-.214-1.22-.77-2.036-1.737-2.502-.77-.37-1.737-.488-2.796-.341l-.29-2.08c1.434-.2 2.773-.043 3.876.49 1.662.801 2.662 2.345 2.97 4.59.68.268 1.304.607 1.855 1.016 1.675 1.244 2.642 3.163 2.798 5.55.197 3.31-.827 6.017-2.963 7.89-1.958 1.716-4.585 2.602-7.807 2.625zm-.416-7.612c1.196.08 2.212-.175 2.937-.693.83-.592 1.375-1.56 1.58-2.815-.79-.253-1.662-.377-2.602-.363-1.736.026-2.818.818-2.752 2.018.07 1.213 1.072 1.773 2.837 1.853z" />
                </svg>
              </a>
            </div>
          </div>

          <div className="footer-links-col">
            <h3>Navigation</h3>
            <ul>
              {NAV_ITEMS.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="footer-nav-btn"
                    onClick={() =>
                      item.children
                        ? onNavAction('sub', item.children[0].action)
                        : onNavAction(item.id)
                    }
                  >
                    {item.label}
                  </button>
                  {item.children && (
                    <ul className="footer-subnav">
                      {item.children.slice(0, 3).map((sub) => (
                        <li key={sub.label}>
                          <button
                            type="button"
                            className="footer-subnav-btn"
                            onClick={() => onNavAction('sub', sub.action)}
                          >
                            {sub.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="footer-links-col">
            <h3>External Links</h3>
            <ul>
              <li>
                <a href="https://www.michelin.com" target="_blank" rel="noopener noreferrer">
                  Chef Culinary Journal ↗
                </a>
              </li>
              <li>
                <a href="https://www.fssai.gov.in" target="_blank" rel="noopener noreferrer">
                  FSSAI Hygiene Standards ↗
                </a>
              </li>
              <li>
                <a href="https://www.nutrition.gov" target="_blank" rel="noopener noreferrer">
                  Nutrition & Allergen Guide ↗
                </a>
              </li>
              <li>
                <a href="https://example.com/terms" target="_blank" rel="noopener noreferrer">
                  Terms & Conditions ↗
                </a>
              </li>
              <li>
                <a href="https://example.com/privacy" target="_blank" rel="noopener noreferrer">
                  Privacy Policy ↗
                </a>
              </li>
            </ul>
          </div>

          <div className="footer-map-col">
            <h3>Find Our Central Kitchen</h3>
            <div className="footer-map-frame">
              <iframe
                title="CHEFNAVI Central Kitchen Map"
                src="https://www.openstreetmap.org/export/embed.html?bbox=77.6300%2C12.9680%2C77.6520%2C12.9860&layer=mapnik&marker=12.9784%2C77.6408"
                loading="lazy"
              />
            </div>
            <a
              className="footer-map-link"
              href="https://www.openstreetmap.org/?mlat=12.9784&mlon=77.6408#map=16/12.9784/77.6408"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open larger map in OpenStreetMap ↗
            </a>
          </div>
        </div>

        <div className="footer-bottom">
          <p>© {year} CHEFNAVI Gourmet Kitchen Pvt. Ltd. All rights reserved.</p>
          <p>Crafted with fresh ingredients · FSSAI Lic. No. 11224334000918</p>
        </div>
      </div>
    </footer>
  );
}
