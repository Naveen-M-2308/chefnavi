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
          const scatterX = [-38, 34, -26, 42, -30, 28];
          const scatterY = [28, -22, 36, -18, 24, -28];
          const scatterRot = [-7, 6, -5, 8, -4, 5];

          const galleryCards = popular.querySelectorAll('.gallery-card');
          if (galleryCards.length) {
            gsap.from(galleryCards, {
              x: (i) => scatterX[i % scatterX.length] * (isDesktop ? 1 : 0.45),
              y: (i) => scatterY[i % scatterY.length] * (isDesktop ? 1 : 0.45),
              rotation: (i) => scatterRot[i % scatterRot.length] * (isDesktop ? 1 : 0.45),
              scale: 0.88,
              opacity: 0,
              duration: 0.65,
              stagger: 0.055,
              ease: 'back.out(1.25)',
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

        // 5. Food Menu Grid: Scatter gallery reveal
        const dishGrid = root.querySelector('#menu-section .dish-grid');
        if (dishGrid) {
          const cards = dishGrid.querySelectorAll('.dish-card');
          if (cards.length) {
            const menuScatterX = [-42, 36, -28, 40, -34, 30];
            const menuScatterY = [32, -24, 38, -20, 26, -30];
            const menuScatterRot = [-6, 5, -4, 7, -5, 4];
            gsap.from(cards, {
              x: (i) => menuScatterX[i % menuScatterX.length] * (isDesktop ? 1 : 0.4),
              y: (i) => menuScatterY[i % menuScatterY.length] * (isDesktop ? 1 : 0.45),
              rotation: (i) => menuScatterRot[i % menuScatterRot.length] * (isDesktop ? 1 : 0.4),
              scale: 0.88,
              opacity: 0,
              duration: 0.65,
              stagger: 0.06,
              ease: 'back.out(1.2)',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: dishGrid, start: 'top 85%', toggleActions: 'play none none none' },
            });
          }
        }

        // 6. Simple 3-Step Experience: Individual zig-zag storytelling + SVG path draw
        const howItWorks = root.querySelector('#how-it-works-section');
        if (howItWorks) {
          const head = howItWorks.querySelectorAll('.journey-pill, .journey-title, .journey-subtitle');
          if (head.length) {
            gsap.from(head, {
              y: yDist * 0.45,
              opacity: 0,
              duration: 0.8,
              stagger: 0.15,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: howItWorks, start: 'top 85%', toggleActions: 'play none none none' },
            });
          }

          const drawPath = howItWorks.querySelector('.zigzag-draw-path');
          if (drawPath && typeof drawPath.getTotalLength === 'function') {
            const pathLen = drawPath.getTotalLength();
            gsap.set(drawPath, { strokeDasharray: pathLen, strokeDashoffset: pathLen });
            gsap.to(drawPath, {
              strokeDashoffset: 0,
              ease: 'none',
              scrollTrigger: {
                trigger: howItWorks.querySelector('.zigzag-timeline') || howItWorks,
                start: 'top 72%',
                end: 'bottom 68%',
                scrub: 0.6,
              },
            });
          }

          const steps = howItWorks.querySelectorAll('.zigzag-step');
          steps.forEach((stepEl, idx) => {
            const fromLeft = idx % 2 === 0;
            const slideX = (fromLeft ? -1 : 1) * (isDesktop ? 64 : 24);
            const tl = gsap.timeline({
              scrollTrigger: { trigger: stepEl, start: 'top 84%', toggleActions: 'play none none none' },
            });

            tl.from(stepEl, {
              x: slideX,
              y: 16,
              scale: 0.96,
              opacity: 0,
              duration: 0.8,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
            });

            const numBadge = stepEl.querySelector('.step-number-badge');
            if (numBadge) {
              tl.from(
                numBadge,
                { scale: 0.65, opacity: 0, duration: 0.6, ease: 'power3.out', clearProps: 'transform,opacity' },
                0.15
              );
            }

            const iconBadge = stepEl.querySelector('.step-icon-badge');
            if (iconBadge) {
              tl.from(
                iconBadge,
                { scale: 0.5, opacity: 0, duration: 0.7, ease: 'back.out(1.6)', clearProps: 'transform,opacity' },
                0.22
              );
            }

            const texts = stepEl.querySelectorAll('.step-content h3, .step-content p');
            if (texts.length) {
              tl.from(
                texts,
                { y: 18, opacity: 0, duration: 0.8, stagger: 0.15, ease: 'power3.out', clearProps: 'transform,opacity' },
                0.18
              );
            }

            const floatArt = stepEl.querySelector('.step-illustration-float');
            if (floatArt) {
              gsap.to(floatArt, {
                y: isDesktop ? -8 : -5,
                duration: 2.6,
                delay: idx * 0.4,
                repeat: -1,
                yoyo: true,
                ease: 'sine.inOut',
              });
            }
          });
        }

        // 7. Coverage & FAQ Section: SVG Border Trace + Split Reveal + Text Mask + Spring CTA + Cascade FAQ
        const coverage = root.querySelector('#coverage-section');
        if (coverage) {
          const covTl = gsap.timeline({
            scrollTrigger: { trigger: coverage, start: 'top 80%', toggleActions: 'play none none none' },
          });

          const borderRect = coverage.querySelector('.coverage-border-rect');
          if (borderRect) {
            gsap.set(borderRect, { strokeDasharray: 100, strokeDashoffset: 100 });
            covTl.to(borderRect, {
              strokeDashoffset: 0,
              duration: 0.8,
              ease: 'power3.out',
            });
          }

          const badge = coverage.querySelector('.coverage-badge');
          if (badge) {
            covTl.from(
              badge,
              { scale: 0.8, opacity: 0, duration: 0.8, ease: 'power3.out', clearProps: 'transform,opacity' },
              0.05
            );
          }

          const lines = coverage.querySelectorAll('.coverage-line-inner');
          if (lines.length) {
            covTl.from(
              lines,
              { yPercent: 110, opacity: 0, duration: 0.8, stagger: 0.15, ease: 'power3.out', clearProps: 'transform,opacity' },
              0.12
            );
          }

          const desc = coverage.querySelector('.coverage-desc');
          if (desc) {
            covTl.from(
              desc,
              { y: 20, opacity: 0, duration: 0.8, ease: 'power3.out', clearProps: 'transform,opacity' },
              0.24
            );
          }

          const ctas = coverage.querySelectorAll('.coverage-cta-btn');
          if (ctas.length) {
            covTl.from(
              ctas,
              { scale: 0.86, y: 14, opacity: 0, duration: 0.8, stagger: 0.15, ease: 'back.out(1.6)', clearProps: 'transform,opacity' },
              0.32
            );
          }

          const faqCards = coverage.querySelectorAll('.coverage-faq-card');
          if (faqCards.length) {
            covTl.from(
              faqCards,
              { x: isDesktop ? 48 : 20, opacity: 0, duration: 0.8, stagger: 0.15, ease: 'power3.out', clearProps: 'transform,opacity' },
              0.2
            );
          }
        }

        // 8. Contact Section: Blur-to-focus upward reveal
        const contact = root.querySelector('#contact-section');
        if (contact) {
          const contactCols = contact.querySelectorAll('.contact-info-col, .contact-form-col');
          if (contactCols.length) {
            gsap.from(contactCols, {
              y: yDist * 0.65,
              opacity: 0,
              duration: 0.65,
              stagger: 0.12,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: contact, start: 'top 85%', toggleActions: 'play none none none' },
            });
          }
        }

        // 9. Footer: Smooth curtain reveal
        const footer = root.querySelector('#site-footer');
        if (footer) {
          const footerTl = gsap.timeline({
            scrollTrigger: { trigger: footer, start: 'top bottom', toggleActions: 'play none none none' },
          });
          footerTl.from(footer, {
            opacity: 0,
            duration: 0.55,
            ease: 'power3.out',
            clearProps: 'opacity',
          });
          const footerCols = footer.querySelectorAll('.footer-grid > div, .footer-bottom');
          if (footerCols.length) {
            footerTl.from(
              footerCols,
              {
                y: yDist * 0.45,
                opacity: 0,
                duration: 0.55,
                stagger: 0.08,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
              },
              0.08
            );
          }
        }
        },
        root
      );

      ScrollTrigger.refresh();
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
