/**
 * Robayer WealthLab — book page mobile Buy bar (landing-page conversion pass).
 *
 * Progressive enhancement for the server-rendered [data-buy-bar] (see
 * backend/routes/books.ts). On a phone the book page is ~12,000px tall
 * and its only Buy buttons were at the very top and the very bottom, so
 * a visitor convinced halfway down had to scroll all the way back up.
 * This shows a small fixed bar (price + Buy Now) once the hero Buy box
 * has scrolled off the top of the screen, and hides it again whenever
 * the hero Buy box or the closing "Ready to start" section is visible,
 * so the bar never duplicates a Buy button already in view.
 *
 * The bar only shows at phone widths (css/book-page.css keeps it
 * display:none elsewhere), and it carries data-sales-mode, so
 * js/components/book-purchase-state.js hides it for a customer who
 * already owns the book, exactly like every other sales-only element.
 *
 * Tapping the bar never starts checkout on its own with an empty form.
 * The email address is required (see js/components/buy-button.js), so:
 *  - no valid email yet -> scroll the hero Buy box into view and put the
 *    cursor in the email field, without showing an error the visitor
 *    hasn't earned yet;
 *  - a valid email already entered (typed, or filled in for a signed-in
 *    customer by book-purchase-state.js) -> press the hero Buy button,
 *    so checkout runs through buy-button.js's one existing code path
 *    (coupon, consent, UTM attribution and InitiateCheckout tracking
 *    all included), never a second copy of it.
 *
 * Without IntersectionObserver the bar simply never appears and the page
 * works exactly as it did before.
 */

const BOOK_LANDING_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function initBookLanding() {
  const bar = document.querySelector('[data-buy-bar]');
  const buyBox = document.querySelector('#buy');
  if (!bar || !buyBox || bar.hasAttribute('data-bound')) return;
  bar.setAttribute('data-bound', 'true');

  const action = bar.querySelector('[data-buy-bar-action]');
  const closingHeading = document.querySelector('#cta-heading');
  const closingSection = closingHeading ? closingHeading.closest('section') : null;

  function setVisible(visible) {
    bar.classList.toggle('is-visible', visible);
    bar.setAttribute('aria-hidden', visible ? 'false' : 'true');
    if (action) action.tabIndex = visible ? 0 : -1;
  }

  if (action) {
    action.addEventListener('click', (event) => {
      event.preventDefault();
      const emailInput = document.querySelector('#purchase-email');
      const email = emailInput ? emailInput.value.trim() : '';

      if (emailInput && !BOOK_LANDING_EMAIL_PATTERN.test(email)) {
        const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        buyBox.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
        emailInput.focus({ preventScroll: true });
        return;
      }

      const heroBuyButton = buyBox.querySelector('[data-buy-button]');
      if (heroBuyButton) heroBuyButton.click();
    });
  }

  if (!('IntersectionObserver' in window)) return;

  const watched = [buyBox, closingSection].filter(Boolean);
  const onScreen = new Set();

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) onScreen.add(entry.target);
      else onScreen.delete(entry.target);
    });
    // Only once the visitor has scrolled PAST the hero Buy box (it is
    // above the screen, not merely not-yet-reached), and no other Buy
    // button is currently on screen.
    const scrolledPastBuyBox = buyBox.getBoundingClientRect().bottom < 0;
    setVisible(scrolledPastBuyBox && onScreen.size === 0);
  });

  watched.forEach((el) => observer.observe(el));
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initBookLanding);
} else {
  initBookLanding();
}
