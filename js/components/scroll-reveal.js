/**
 * Robayer WealthLab: Scroll motion
 *
 * Headings, cards and similar blocks rise gently into place the first time
 * they scroll into view. js/main.js loads this on every public page; pages
 * that also include it directly are fine, it only ever runs once.
 *
 * Everything stays visible in the HTML and CSS, and the movement is played
 * with the Web Animations API as a block enters the screen. The earlier
 * version hid whole sections until this script revealed them, so a fast
 * scroll, or a script that failed to load, showed blank areas.
 *
 * Opt a block out with [data-no-motion].
 */

(function () {
  const TARGETS = [
    'main h2',
    'main .grid > *',
    'main .feature-banner > *',
    'main .newsletter-band',
    'main .faq__item',
    'main .article-offer',
  ].join(',');

  const RISE = [
    { opacity: 0, transform: 'translateY(18px)' },
    { opacity: 1, transform: 'none' },
  ];
  const STAGGER_MS = 60;
  const MAX_STAGGER_MS = 240;

  function initScrollMotion() {
    if (window.__scrollMotionReady) return;
    window.__scrollMotionReady = true;

    // A browser still holding the older stylesheet hides [data-reveal] sections until they get this class.
    document.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-visible'));

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!('IntersectionObserver' in window) || !Element.prototype.animate) return;

    const observer = new IntersectionObserver((entries) => {
      let order = 0;
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        entry.target.animate(RISE, {
          duration: 420,
          delay: Math.min(order * STAGGER_MS, MAX_STAGGER_MS),
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'backwards',
        });
        order += 1;
      });
    });

    document.querySelectorAll(TARGETS).forEach((el) => {
      // A block inside another moving block would move twice.
      if (el.closest('[data-no-motion]') || el.parentElement.closest(TARGETS)) return;
      // What is already on screen stays still, so the page never flickers as it loads.
      if (el.getBoundingClientRect().top < window.innerHeight && el.offsetParent !== null) return;
      observer.observe(el);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initScrollMotion);
  } else {
    initScrollMotion();
  }
})();
