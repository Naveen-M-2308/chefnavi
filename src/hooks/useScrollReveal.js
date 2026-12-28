import { useEffect } from 'react';

/**
 * Applies independent GSAP + ScrollTrigger section-wise reveal animations
 * to the ChefNavi storefront, respecting prefers-reduced-motion and viewport size.
 * GSAP is dynamically imported after first paint to keep initial TBT and bundle size minimal.
 */
export function useScrollReveal(scopeRef, dependencyKey = 0) {
  useEffect(() => {
    const root = scopeRef?.current;
    if (!root) return undefined;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }

    let cancelled = false;
    let mm = null;
    let refreshTimer = null;

    const init = async () => {
      const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
        import('gsap'),
        import('gsap/ScrollTrigger'),
      ]);
      if (cancelled) return;

      gsap.registerPlugin(ScrollTrigger);
      mm = gsap.matchMedia();

      mm.add(
        {
          isDesktop: '(min-width: 769px) and (prefers-reduced-motion: no-preference)',
          isMobile: '(max-width: 768px) and (prefers-reduced-motion: no-preference)',
          reduceMotion: '(prefers-reduced-motion: reduce)',
        },
        (context) => {
          const { isDesktop, reduceMotion } = context.conditions;
          if (reduceMotion) return;

          const yDist = isDesktop ? 44 : 18;
          const xDist = isDesktop ? 48 : 20;

          // 1. Hero Section: Subtle entrance without hiding the LCP image
          const hero = root.querySelector('.hero-card');
          if (hero) {
            const heroTl = gsap.timeline({ defaults: { ease: 'power3.out', duration: 0.55 } });
            const heroText = hero.querySelectorAll('.hero-pill, .btn, .hero-stat');
            const heroImg = hero.querySelector('.hero-visual img');
            const heroPromo = hero.querySelector('.hero-promo-tag');
            if (heroText.length) {
              heroTl.from(heroText, { opacity: 0, y: yDist * 0.45, stagger: 0.05, clearProps: 'transform,opacity' });
            }
            if (heroImg) {
              heroTl.from(heroImg, { scale: 1.04, duration: 0.7, clearProps: 'transform' }, 0);
            }
            if (heroPromo) {
              heroTl.from(heroPromo, { scale: 0.92, opacity: 0, duration: 0.4, clearProps: 'transform,opacity' }, 0.2);
            }
          }

        // 2. About Section: Split screen reveal + KPI stagger
        const about = root.querySelector('#about-section');
        if (about) {
          const cols = about.querySelectorAll(':scope > div > div:first-child > div');
          if (cols[0]) {
            gsap.from(cols[0], {
              x: -xDist,
              opacity: 0,
              duration: 0.65,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: about, start: 'top 85%', toggleActions: 'play none none none' },
            });
          }
          if (cols[1]) {
            gsap.from(cols[1], {
              x: xDist,
              opacity: 0,
              duration: 0.65,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: about, start: 'top 85%', toggleActions: 'play none none none' },
            });
          }
          const kpis = about.querySelectorAll('.kpi-card');
          if (kpis.length) {
            gsap.from(kpis, {
              y: yDist * 0.6,
              opacity: 0,
              duration: 0.55,
              stagger: 0.08,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: about.querySelector('.kpi-grid') || about, start: 'top 85%', toggleActions: 'play none none none' },
            });
          }
        }

        // 3. Popular Dishes: 3D perspective & horizontal carousel reveal
        const popular = root.querySelector('#popular-section');
        if (popular) {
          const popHead = popular.querySelectorAll('.status-pill, h2');
          if (popHead.length) {
            gsap.from(popHead, {
              y: yDist * 0.5,
              opacity: 0,
              duration: 0.55,
              stagger: 0.08,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: popular, start: 'top 85%', toggleActions: 'play none none none' },
            });
          }
          const galleryCards = popular.querySelectorAll('.gallery-card');
          if (galleryCards.length) {
            gsap.from(galleryCards, {
              rotationY: isDesktop ? 14 : 6,
              y: yDist * 0.5,
              opacity: 0,
              duration: 0.6,
              stagger: 0.06,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: popular, start: 'top 85%', toggleActions: 'play none none none' },
            });
          }
        }

        // 4. Food Categories & Search Filter Bar: Horizontal staggered reveal
        const filterBar = root.querySelector('#menu-section .filter-bar');
        if (filterBar) {
          const pills = filterBar.querySelectorAll('.category-pills .pill, .filter-controls > *');
          if (pills.length) {
            gsap.from(pills, {
              x: isDesktop ? -24 : -12,
              opacity: 0,
              duration: 0.5,
              stagger: 0.05,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: filterBar, start: 'top 85%', toggleActions: 'play none none none' },
            });
          }
        }

        // 5. Food Menu Grid: Sequential grid reveal
        const dishGrid = root.querySelector('#menu-section .dish-grid');
        if (dishGrid) {
          const cards = dishGrid.querySelectorAll('.dish-card');
          if (cards.length) {
            gsap.from(cards, {
              y: yDist * 0.7,
              scale: 0.96,
              opacity: 0,
              duration: 0.55,
              stagger: 0.07,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: dishGrid, start: 'top 85%', toggleActions: 'play none none none' },
            });
          }
        }

        // 6. How It Works: Scroll-driven 3-step timeline reveal
        const howItWorks = root.querySelector('#how-it-works-section');
        if (howItWorks) {
          const head = howItWorks.querySelectorAll('.status-pill, h2, :scope > p');
          if (head.length) {
            gsap.from(head, {
              y: yDist * 0.5,
              opacity: 0,
              duration: 0.55,
              stagger: 0.08,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: howItWorks, start: 'top 85%', toggleActions: 'play none none none' },
            });
          }
          const steps = howItWorks.querySelectorAll('.kpi-card');
          if (steps.length) {
            gsap.from(steps, {
              y: yDist * 0.8,
              opacity: 0,
              duration: 0.6,
              stagger: 0.1,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: howItWorks, start: 'top 82%', toggleActions: 'play none none none' },
            });
          }
        }

        // 7. Coverage & FAQ Section: Diagonal / Blur-to-Focus reveal
        const coverage = root.querySelector('#coverage-section');
        if (coverage) {
          const blocks = coverage.querySelectorAll('.coverage-left, .coverage-faq > div');
          if (blocks.length) {
            gsap.from(blocks, {
              y: yDist * 0.6,
              opacity: 0,
              duration: 0.6,
              stagger: 0.08,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: coverage, start: 'top 85%', toggleActions: 'play none none none' },
            });
          }
        }

        // 8. Footer: Smooth curtain reveal
        const footer = root.querySelector('#site-footer');
        if (footer) {
          const footerCols = footer.querySelectorAll('.footer-grid > div');
          if (footerCols.length) {
            gsap.from(footerCols, {
              y: yDist * 0.6,
              opacity: 0,
              duration: 0.6,
              stagger: 0.08,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: footer, start: 'top 90%', toggleActions: 'play none none none' },
            });
          }
          }
        },
        root
      );

      refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 120);
    };

    let started = false;
    const startInit = () => {
      if (started || cancelled) return;
      started = true;
      window.removeEventListener('scroll', startInit);
      window.removeEventListener('pointerdown', startInit);
      window.removeEventListener('keydown', startInit);
      init();
    };

    window.addEventListener('scroll', startInit, { once: true, passive: true });
    window.addEventListener('pointerdown', startInit, { once: true, passive: true });
    window.addEventListener('keydown', startInit, { once: true, passive: true });
    const idleId = setTimeout(startInit, 1800);

    return () => {
      cancelled = true;
      window.removeEventListener('scroll', startInit);
      window.removeEventListener('pointerdown', startInit);
      window.removeEventListener('keydown', startInit);
      clearTimeout(idleId);
      if (refreshTimer) clearTimeout(refreshTimer);
      if (mm) mm.revert();
    };
  }, [scopeRef, dependencyKey]);
}
