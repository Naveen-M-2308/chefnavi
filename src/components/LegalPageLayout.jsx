import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

export default function LegalPageLayout({
  title,
  subtitle,
  metaDescription,
  lastUpdated,
  badgeText,
  alternateLink,
  sections,
  children,
}) {
  const scopeRef = useRef(null);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = `${title} | CHEFNAVI`;

    let metaEl = document.querySelector('meta[name="description"]');
    const prevDesc = metaEl?.getAttribute('content') || '';
    if (!metaEl) {
      metaEl = document.createElement('meta');
      metaEl.setAttribute('name', 'description');
      document.head.appendChild(metaEl);
    }
    if (metaDescription) {
      metaEl.setAttribute('content', metaDescription);
    }

    window.scrollTo({ top: 0, behavior: 'auto' });

    return () => {
      document.title = prevTitle;
      if (metaEl && prevDesc) metaEl.setAttribute('content', prevDesc);
    };
  }, [title, metaDescription]);

  useEffect(() => {
    const root = scopeRef.current;
    if (!root) return undefined;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }

    let cancelled = false;
    let ctx = null;
    const timer = setTimeout(async () => {
      const [{ default: gsap }] = await Promise.all([import('gsap')]);
      if (cancelled || !scopeRef.current) return;
      ctx = gsap.context(() => {
        gsap.from('.legal-hero-inner > *', {
          y: 16,
          opacity: 0,
          duration: 0.55,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
        gsap.from('.legal-section-block', {
          y: 18,
          opacity: 0,
          duration: 0.55,
          stagger: 0.06,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      }, root);
    }, 60);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (ctx) ctx.revert();
    };
  }, [title]);

  return (
    <div ref={scopeRef} className="legal-page">
      <header className="legal-topbar">
        <div className="legal-topbar-inner">
          <Link to="/" className="legal-brand">
            <img src="/chefnavi-logo.webp" alt="" width={34} height={34} style={{ borderRadius: 10 }} />
            <span>CHEFNAVI</span>
          </Link>
          <div className="legal-topbar-actions">
            {alternateLink && (
              <Link to={alternateLink.to} className="btn btn-ghost btn-sm">
                {alternateLink.label}
              </Link>
            )}
            <Link to="/" className="btn btn-primary btn-sm">
              ← Back to Menu
            </Link>
          </div>
        </div>
      </header>

      <section className="legal-hero">
        <div className="legal-hero-inner">
          <span className="legal-badge">{badgeText}</span>
          <h1>{title}</h1>
          <p className="legal-subtitle">{subtitle}</p>
          <div className="legal-meta">Last Updated: {lastUpdated}</div>
        </div>
      </section>

      <main className="legal-container">
        <aside className="legal-toc" aria-label="Table of Contents">
          <div className="legal-toc-card">
            <h2>Contents</h2>
            <nav>
              <ul>
                {sections.map((sec) => (
                  <li key={sec.id}>
                    <a
                      href={`#${sec.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        document.getElementById(sec.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                    >
                      {sec.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </aside>

        <article className="legal-article">{children}</article>
      </main>

      <footer className="legal-footer">
        <div className="legal-footer-inner">
          <span>© {new Date().getFullYear()} CHEFNAVI Gourmet Kitchen. All rights reserved.</span>
          <div className="legal-footer-links">
            <Link to="/privacy-policy">Privacy Policy</Link>
            <Link to="/terms-of-service">Terms of Service</Link>
            <Link to="/">Home</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
