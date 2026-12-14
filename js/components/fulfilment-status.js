/**
 * Robayer WealthLab: Fulfilment Status Component (Version 1.2 Sprint
 * 2.5, Digital Fulfilment Platform)
 *
 * Drives checkout/callback/index.html, the page a visitor lands on
 * after Paystack redirects them back. Reads `?ref=` from the URL,
 * polls the Worker's fulfilment-status endpoint (payment verification
 * is webhook-driven and asynchronous, so this page cannot assume the
 * purchase is already verified the instant it loads, only that it
 * will be within a few seconds in the normal case), and renders one
 * of three states: processing, ready (with Download buttons), or
 * unavailable.
 *
 * Never renders anything from `purchase_sessions`'s internal status
 * vocabulary or any database id: only the safe, already-mapped
 * fields the API returns (see docs/digital-fulfilment.md's
 * "Security"). Clicking Download re-requests a *fresh* single-use
 * link at that exact moment (never a link embedded ahead of time),
 * matching docs/storage-strategy.md's "the email never contains a
 * permanent link, only a link to request one"; this page follows the
 * identical rule for the same reason.
 */

// Relative: see js/components/newsletter-form.js's equivalent constant.
const FULFILMENT_API_BASE = '';

const POLL_INTERVAL_MS = 3000;
const MAX_POLL_ATTEMPTS = 10; // ~30 seconds: long enough for normal webhook latency, short enough not to spin forever

// The browser Purchase event needs window.RobayerTracking, which
// js/main.js's loadMetaPixel() defines only after two sequential
// requests (site.json, then meta-pixel.js). That load starts on the
// same DOMContentLoaded as this page's first status poll, so an
// already-verified purchase can reach showReady() before the tracking
// layer exists. Wait for it briefly rather than dropping the event.
const TRACKING_READY_CHECK_MS = 250;
const TRACKING_READY_TIMEOUT_MS = 10000;

function initFulfilmentStatus() {
  const root = document.querySelector('[data-fulfilment-root]');
  if (!root || root.hasAttribute('data-bound')) return;
  root.setAttribute('data-bound', 'true');

  const processingEl = root.querySelector('[data-fulfilment-processing]');
  const readyEl = root.querySelector('[data-fulfilment-ready]');
  const unavailableEl = root.querySelector('[data-fulfilment-unavailable]');
  const unavailableMessageEl = root.querySelector('[data-fulfilment-unavailable-message]');
  const productEl = root.querySelector('[data-fulfilment-product]');
  const referenceEl = root.querySelector('[data-fulfilment-reference]');
  const downloadsEl = root.querySelector('[data-fulfilment-downloads]');
  const downloadErrorEl = root.querySelector('[data-fulfilment-download-error]');
  const bundleUpsellEl = root.querySelector('[data-bundle-upsell]');
  const bundleUpsellCopyEl = root.querySelector('[data-bundle-upsell-copy]');
  const bundleUpsellCtaEl = root.querySelector('[data-bundle-upsell-cta]');
  const nextBookEl = root.querySelector('[data-next-book]');

  const searchParams = new URLSearchParams(window.location.search);
  const reference = searchParams.get('ref');
  // Security remediation (Critical Finding C1, security audit
  // 2026-09-15) — the high-entropy value alongside the reference; see
  // backend/utils/fulfilmentUrl.ts's own doc comment. `null` here just
  // means this specific link predates the fix (see migration 0061),
  // in which case the server-side grandfather clause still honors the
  // reference alone — this page never needs to know which case it is.
  const accessToken = searchParams.get('t');
  if (!reference) {
    showUnavailable("We couldn't find a purchase reference in this link.");
    return;
  }

  poll(1);

  async function poll(attempt) {
    let result;
    try {
      result = await fetchStatus(reference);
    } catch {
      // Network/CORS failure: retry the same way a "processing" state
      // would, rather than immediately giving up on a transient blip.
      scheduleNextPoll(attempt);
      return;
    }

    if (!result) {
      showUnavailable('This purchase could not be found. Please check the link or contact support.');
      return;
    }

    if (result.status === 'ready') {
      showReady(result);
      return;
    }

    if (result.status === 'unavailable') {
      showUnavailable();
      return;
    }

    // 'processing'
    scheduleNextPoll(attempt);
  }

  function scheduleNextPoll(attempt) {
    if (attempt >= MAX_POLL_ATTEMPTS) {
      showUnavailable(
        "This is taking longer than usual. Your payment may still be processing. Check your email for your receipt, or contact support with your purchase reference."
      );
      return;
    }
    window.setTimeout(() => poll(attempt + 1), POLL_INTERVAL_MS);
  }

  async function fetchStatus(ref) {
    const query = accessToken ? `?t=${encodeURIComponent(accessToken)}` : '';
    const response = await fetch(`${FULFILMENT_API_BASE}/api/purchases/${encodeURIComponent(ref)}${query}`);
    const body = await response.json();
    if (!response.ok || !body.success) {
      if (body && body.error && body.error.code === 'PURCHASE_NOT_FOUND') return null;
      throw new Error((body && body.error && body.error.message) || 'Unknown error');
    }
    return body.data;
  }

  function showReady(status) {
    processingEl.hidden = true;
    unavailableEl.hidden = true;
    readyEl.hidden = false;

    productEl.textContent = `${status.productTitle} (${status.amountDisplay})`;
    referenceEl.textContent = status.purchaseReference;

    trackPurchaseOnce(status);

    downloadsEl.innerHTML = '';
    status.assets.forEach((asset) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn--accent';
      button.textContent = `Download ${asset.displayName}`;
      button.addEventListener('click', () => requestDownload(reference, asset.assetId, asset.displayName, asset.fileType, button));
      downloadsEl.appendChild(button);
    });

    if (status.assets.length === 0) {
      const notice = document.createElement('p');
      notice.className = 'text-secondary';
      notice.textContent = 'Your download is being prepared. Check back shortly or contact support.';
      downloadsEl.appendChild(notice);
    }

    showBundleUpsellIfEligible(status);
    showNextBookIfEligible(status);
  }

  /**
   * Post-purchase "next book" suggestion. status.nextBook is null unless
   * the Worker (fulfilmentService.ts's computeNextBook()) decided,
   * server-side, that this buyer does not already own the suggested
   * book. Only renders what the server sent, as text (never HTML). The
   * CTA is a plain link to the book's own page, where the normal
   * checkout flow handles any purchase.
   */
  function showNextBookIfEligible(status) {
    if (!nextBookEl || !status.nextBook) return;

    const book = status.nextBook;
    nextBookEl.querySelector('[data-next-book-title]').textContent = book.title;
    nextBookEl.querySelector('[data-next-book-pitch]').textContent = book.pitch;
    nextBookEl.querySelector('[data-next-book-price]').textContent = book.priceDisplay;
    const regularEl = nextBookEl.querySelector('[data-next-book-regular]');
    if (book.regularPriceDisplay) {
      regularEl.textContent = book.regularPriceDisplay;
      regularEl.hidden = false;
    }
    const ctaEl = nextBookEl.querySelector('[data-next-book-cta]');
    ctaEl.href = `/books/${encodeURIComponent(book.slug)}/`;
    ctaEl.textContent = `See ${book.title}`;
    nextBookEl.hidden = false;

    // Analytics only, so it must never break the page: a browser that
    // blocks storage makes sessionStorage throw, and an exception here
    // would stop showReady() before the Purchase event is tracked.
    try {
      if (window.RobayerTracking) {
        const guardKey = 'robayer_next_book_viewed_' + status.purchaseReference;
        if (!sessionStorage.getItem(guardKey)) {
          sessionStorage.setItem(guardKey, '1');
          window.RobayerTracking.track('NextBookViewed', {
            content_ids: [book.slug],
            content_name: book.title,
          });
        }
      }
    } catch (err) {
      // Deliberately ignored - see the comment above.
    }
  }

  /**
   * Revenue Engine Phase 6 — status.bundleUpsell is null unless the
   * Worker (fulfilmentService.ts's getFulfilmentStatus()) already
   * determined, server-side, that this exact purchase qualifies for
   * the "complete the collection" offer. This function only ever
   * renders what the server decided; it never computes eligibility
   * itself. The CTA is a plain link to the bundle's own product page
   * — not a checkout call — so buy-button.js there handles the actual
   * purchase through the normal flow.
   */
  function showBundleUpsellIfEligible(status) {
    if (!bundleUpsellEl || !status.bundleUpsell) return;

    const offer = status.bundleUpsell;
    bundleUpsellCopyEl.textContent = `Since you got ${status.productTitle}, complete the collection with all 3 books for ${offer.priceDisplay}${offer.savedDisplay ? ` (save ${offer.savedDisplay})` : ''}.`;
    bundleUpsellCtaEl.href = `/books/${encodeURIComponent(offer.bundleSlug)}/`;
    bundleUpsellEl.hidden = false;

    if (window.RobayerTracking) {
      const guardKey = 'robayer_bundle_upsell_viewed_' + status.purchaseReference;
      if (!sessionStorage.getItem(guardKey)) {
        sessionStorage.setItem(guardKey, '1');
        window.RobayerTracking.track('BundleUpsellViewed', {
          content_ids: [offer.bundleSlug],
          content_name: offer.bundleTitle,
        });
      }
    }
  }

  /**
   * Version 5.0 (Customer Acquisition Phase 3) — the browser-side half
   * of Purchase tracking; services/commerceService.ts's
   * dispatchPurchase() sends the authoritative server-side half via
   * Conversions API from the one place a payment is actually verified
   * (Phase 7). Both use the identical `purchase:{reference}` event_id
   * so Meta's own deduplication collapses them into one conversion,
   * never two — see migration 0040's header comment.
   *
   * showReady() re-runs on every page load that lands on an
   * already-verified purchase (a refresh, or returning to a bookmarked
   * confirmation link) — localStorage (not sessionStorage) guards
   * against re-firing Purchase on any of those, since the real
   * purchase event happened exactly once, no matter how many times
   * this page is viewed afterward.
   *
   * The guard is set only at the moment the event is actually handed to
   * RobayerTracking. If the tracking layer never appears (Pixel not
   * configured, or its script blocked), nothing is recorded and a later
   * visit to this page can still send the event.
   *
   * Storage failures never escape: this runs inside showReady() before
   * the download buttons render. If localStorage is unavailable the
   * event is still sent once for this page view; a later reload may
   * send it again with the same event_id.
   */
  let purchaseTrackingStarted = false;

  function trackPurchaseOnce(status) {
    if (purchaseTrackingStarted) return;
    const guardKey = 'robayer_purchase_tracked_' + status.purchaseReference;
    if (readStoredFlag(guardKey)) return;
    purchaseTrackingStarted = true;
    whenTrackingReady(() => sendPurchase(status, guardKey));
  }

  function readStoredFlag(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function writeStoredFlag(key) {
    try {
      localStorage.setItem(key, '1');
    } catch {
      // Storage unavailable: nothing to persist; see trackPurchaseOnce().
    }
  }

  function whenTrackingReady(callback) {
    if (window.RobayerTracking) {
      callback();
      return;
    }
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      if (window.RobayerTracking) {
        window.clearInterval(timer);
        callback();
      } else if (Date.now() - startedAt >= TRACKING_READY_TIMEOUT_MS) {
        window.clearInterval(timer);
      }
    }, TRACKING_READY_CHECK_MS);
  }

  function sendPurchase(status, guardKey) {
    // Re-checked here: another tab may have sent it while this one waited.
    if (readStoredFlag(guardKey)) return;
    writeStoredFlag(guardKey);

    // content_ids is deliberately omitted here: this status endpoint
    // never exposes the product's own slug/id to the client (see this
    // file's header comment on not exposing internal identifiers), so
    // the authoritative content_ids comes from the server-side
    // Conversions API dispatch (commerceService.ts's dispatchPurchase())
    // instead — Meta's own deduplication merges both into one
    // conversion by event_id regardless.
    const numericValue = parseFloat(String(status.amountDisplay).replace(/[^0-9.]/g, ''));
    window.RobayerTracking.track(
      'Purchase',
      {
        value: Number.isFinite(numericValue) ? numericValue : undefined,
        currency: 'GHS',
        content_name: status.productTitle,
        transaction_id: status.purchaseReference,
      },
      { eventId: 'purchase:' + status.purchaseReference }
    );
  }

  function showUnavailable(message) {
    processingEl.hidden = true;
    readyEl.hidden = true;
    unavailableEl.hidden = false;
    if (message) unavailableMessageEl.textContent = message;
  }

  async function requestDownload(ref, assetId, displayName, fileType, button) {
    clearDownloadError();
    const defaultLabel = button.textContent;
    button.disabled = true;
    button.textContent = 'Preparing…';

    try {
      const response = await fetch(`${FULFILMENT_API_BASE}/api/purchases/${encodeURIComponent(ref)}/downloads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assetId, accessToken }),
      });
      const body = await response.json();

      if (!response.ok || !body.success || !body.data || !body.data.downloadUrl) {
        throw new Error((body && body.error && body.error.message) || 'This download is not available right now.');
      }

      // Version 5.0 (Customer Acquisition Phase 4) — Meta has no
      // standard "download" event, so this is a custom one (per that
      // phase's own "if a standard event is unsuitable" instruction).
      // Fired once a real, single-use download link was genuinely
      // minted for this asset — the closest honest signal available
      // client-side, since the actual file transfer that follows is a
      // full-page navigation this script has no further visibility
      // into (see this function's own header comment on why it's a
      // navigation, not fetch+blob).
      if (window.RobayerTracking) {
        window.RobayerTracking.track('Download', {
          content_ids: [assetId],
          content_name: displayName,
          content_type: fileType,
        });
      }

      // A direct navigation, not fetch+blob: GET /api/download/:token's
      // successful response *is* the file (Content-Disposition:
      // attachment); the browser handles the actual file save.
      window.location.href = `${FULFILMENT_API_BASE}${body.data.downloadUrl}`;
      button.textContent = defaultLabel;
      button.disabled = false;
    } catch (error) {
      const message = error instanceof TypeError
        ? 'Could not reach the server. Please check your connection and try again.'
        : error.message;
      showDownloadError(message);
      button.textContent = defaultLabel;
      button.disabled = false;
    }
  }

  function showDownloadError(message) {
    downloadErrorEl.textContent = message;
    downloadErrorEl.hidden = false;
  }

  function clearDownloadError() {
    downloadErrorEl.hidden = true;
    downloadErrorEl.textContent = '';
  }
}

document.addEventListener('partials:loaded', initFulfilmentStatus);
document.addEventListener('DOMContentLoaded', initFulfilmentStatus);
