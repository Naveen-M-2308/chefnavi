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
                src="/chefnavi-logo.jpg"
                alt=""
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
            </div>
          </div>

          <div className="footer-links-col">
            <h4>Navigation</h4>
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
            <h4>External Links</h4>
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
            <h4>Find Our Central Kitchen</h4>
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
