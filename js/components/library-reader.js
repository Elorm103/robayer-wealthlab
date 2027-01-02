/**
 * Robayer WealthLab: In-App Reader — Digital Library Phase 7A
 * (Personal Learning Library, Reader Foundation). Drives
 * dashboard/read/index.html.
 *
 * Establishes the real Read/Download split the Phase 7 gap analysis
 * found missing: Read opens the resource here, in this page, rendered
 * client-side with PDF.js (vendored at js/vendor/pdfjs/ — no CDN, no
 * bundler, matching this codebase's existing "no module system for
 * hand-written code" convention; this file is the one deliberate
 * exception, loaded as `type="module"` specifically so it can
 * `import` PDF.js's own ES-module build, while everything it still
 * needs from the rest of the site — window.CustomerDashboard,
 * window.RobayerOwnership — reaches it the same way it reaches every
 * other classic script, since module scripts share the same
 * `window`).
 *
 * The mint-a-token step below (POST /api/purchases/:reference/read-access)
 * is a NEW, separate route, but it calls the exact same
 * generateDownloadPermission() service function real downloads use,
 * with purpose='view' — see backend/routes/purchases.ts's own header
 * comment. Redemption (GET /api/download/:token) is the SAME single
 * endpoint a download already uses; it never increments
 * deliveries.downloads_used for a 'view' token. Reading never costs a
 * download.
 *
 * Fetches the whole PDF as one blob via a single, single-use token
 * redemption (not pdfjsLib's default URL-based range-request loading,
 * which would need the token to be redeemable multiple times) — see
 * the Phase 7 architecture note on why this is the correct approach
 * for a single-use, short-lived token.
 *
 * Digital Library Phase 7B (Personal Reading Experience) — reading
 * position is now real and server-persisted (POST/GET
 * /api/customer/purchases/:reference/progress, requireCustomerAuth,
 * re-verified against this specific customer's entitlement on every
 * call — see backend/services/customer/libraryProgressService.ts).
 * Writes are debounced (~2s after a page change), flushed immediately
 * on completion and on `pagehide`, and a failed write is swallowed —
 * it never interrupts reading. On open, existing progress resumes the
 * document automatically at its saved page, with a small, honest
 * banner naming that and offering "Start from the beginning" instead —
 * never a forced restart, and never a silent jump with no explanation.
 *
 * AI Reading Assistant integration point (Phase 7C, not built here):
 * the natural mount point is inside `.reader-shell`, below
 * `.reader-toolbar` and above `.reader-canvas-wrap` (or a side panel at
 * wider viewports) — at that point in the DOM this file already knows
 * exactly which resource is open (`reference`, `assetId`) and which
 * page is currently rendered (`currentPage`), the two things a
 * resource-scoped assistant needs as grounding context. No UI for it
 * exists yet; do not add a button here that doesn't do anything.
 */

import * as pdfjsLib from '/js/vendor/pdfjs/pdf.min.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc = '/js/vendor/pdfjs/pdf.worker.min.mjs';

const PDF_MAX_PAGE_WIDTH = 820;
const MAX_CANVAS_PIXELS = 16000000;
const MAX_DRAWN_PAGES = 4;
const RESIZE_DEBOUNCE_MS = 150;

// Phase 9C.4 — EPUB is untrusted content (a ZIP of arbitrary HTML/CSS,
// even when it came from our own generation pipeline): scripts and
// popups must stay disabled forever (allowScriptedContent/allowPopups
// are NEVER set below), and this reader — not the EPUB — owns the
// security policy for everything else. Injected via epub.js's public
// `spine.hooks.serialize` because it fires on each chapter's already-
// serialized HTML string before epub.js ever assigns it to an iframe's
// `srcdoc`, i.e. before the browser gets a chance to load a single
// external resource (see the Phase 9C.1-9C.3 spikes for the evidence
// behind every directive here). Any author-supplied CSP is stripped,
// not trusted, so this policy is always the one actually enforced.
const EPUB_READER_CSP =
  "default-src 'none'; img-src 'self' data: blob:; style-src 'self' blob: 'unsafe-inline'; " +
  "font-src 'self' data: blob:; media-src 'self' data: blob:; script-src 'none'; " +
  "connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none';";

// Comfort settings for EPUB text. Sizes are percentages of the phone's own
// 16px; reader-room.js starts a new reader on the third one (17px).
const EPUB_FONT_SIZE_STEPS = [88, 97, 106, 115, 125, 137, 150, 166, 184];
const EPUB_LINE_HEIGHTS = { tight: 1.4, normal: 1.6, airy: 1.85 };
const EPUB_MARGINS = { narrow: 28, normal: 44, wide: 76 }; // both sides together, and the gutter between two pages
const EPUB_TWO_PAGE_WIDTH = 900;
const EPUB_WIDE_SCREEN = 1300; // past this, the text grows with the page so lines stay a comfortable length
const EPUB_WIDE_MAX_SCALE = 1.3;
const READING_CHARS_PER_MINUTE = 1200; // about 210 words
// Must match the page colours in css/reading-room.css: a stylesheet cannot
// reach inside the book's frame.
const EPUB_PAGE_COLOURS = {
  white: { page: '#FFFFFF', ink: '#1B1D22', accent: '#206F34', line: 'rgba(22, 35, 61, 0.18)' },
  paper: { page: '#FBF8F1', ink: '#22252B', accent: '#206F34', line: 'rgba(22, 35, 61, 0.18)' },
  sepia: { page: '#F1E4CC', ink: '#43321F', accent: '#7A4E12', line: 'rgba(67, 50, 31, 0.25)' },
  night: { page: '#14181F', ink: '#CFCBC0', strong: '#EDE9DE', accent: '#6FCF8F', box: '#222933', line: 'rgba(237, 233, 222, 0.2)' },
};
// How long after a move the drawn page is checked, and then checked again. See checkEpubPagePainted().
const EPUB_PAINT_CHECK_MS = 300;
const EPUB_PAINT_RECHECK_MS = 700;
// Characters between markers, the spacing epub.js uses to work out percentages.
const EPUB_LOCATIONS_COUNT = 1000;

function initLibraryReader() {
  const root = document.querySelector('[data-reader-root]');
  if (!root || root.hasAttribute('data-bound')) return;
  root.setAttribute('data-bound', 'true');

  const loadingEl = document.querySelector('[data-reader-loading]');
  const errorEl = document.querySelector('[data-reader-error]');
  const titleEl = document.querySelector('[data-reader-title]');
  const reviewLinkEl = document.querySelector('[data-reader-review-link]');
  const unsupportedEl = document.querySelector('[data-reader-unsupported]');
  const canvasWrap = document.querySelector('[data-reader-canvas-wrap]');
  const canvas = document.querySelector('[data-reader-canvas]');
  const prevBtn = document.querySelector('[data-reader-prev-page]');
  const nextBtn = document.querySelector('[data-reader-next-page]');
  const zoomInBtn = document.querySelector('[data-reader-zoom-in]');
  const zoomOutBtn = document.querySelector('[data-reader-zoom-out]');
  const fallbackDownloadBtn = document.querySelector('[data-reader-fallback-download]');
  const tocTriggerBtn = document.querySelector('[data-reader-toc-trigger]');
  const tocPanel = document.querySelector('[data-reader-toc-panel]');
  const tocCloseBtn = document.querySelector('[data-reader-toc-close]');
  const tocListEl = document.querySelector('[data-reader-toc-list]');
  const searchTriggerBtn = document.querySelector('[data-reader-search-trigger]');
  const searchPanel = document.querySelector('[data-reader-search-panel]');
  const searchCloseBtn = document.querySelector('[data-reader-search-close]');
  const searchFormEl = document.querySelector('[data-reader-search-form]');
  const searchInputEl = document.querySelector('[data-reader-search-input]');
  const searchStatusEl = document.querySelector('[data-reader-search-status]');
  const searchResultsEl = document.querySelector('[data-reader-search-results]');
  const drawerBackdropEl = document.querySelector('[data-reader-drawer-backdrop]');
  const bookmarkAddBtn = document.querySelector('[data-reader-bookmark-add]');
  const bookmarksTriggerBtn = document.querySelector('[data-reader-bookmarks-trigger]');
  const bookmarksPanel = document.querySelector('[data-reader-bookmarks-panel]');
  const bookmarksCloseBtn = document.querySelector('[data-reader-bookmarks-close]');
  const bookmarksListEl = document.querySelector('[data-reader-bookmarks-list]');
  const bookmarksEmptyEl = document.querySelector('[data-reader-bookmarks-empty]');
  const restartBtn = document.querySelector('[data-rr-restart]');
  const sizeLabelEl = document.querySelector('[data-rr-size-label]');
  const epubRenderErrorEl = document.querySelector('[data-reader-epub-render-error]');
  const epubRenderRetryBtn = document.querySelector('[data-reader-epub-retry]');

  const PROGRESS_WRITE_DEBOUNCE_MS = 2000;

  let comfortableEditionHref = null;
  let alreadyReviewed = false;
  let pdfDoc = null;
  let currentPage = 1;
  let scale = null; // set on first render by fitScaleFor()
  let lastFitScale = null; // the whole-page size, which zoom is measured against
  let resizeTimer = null;
  let currentReference = null;
  let currentAssetId = null;
  let currentProductSlug = null;
  let progressWriteTimer = null;
  let completionAlreadyReported = false;
  /** Drawer auto-close fix — see closeReaderDrawers()'s own comment for the bug this cancels. Shared by both formats (TOC/search are EPUB-only, but the bookmarks drawer is not — see wireBookmarkControls()'s own comment). */
  let drawerHideTimer = null;

  // Phase 9C.5 — EPUB reader state, kept separate from the PDF state
  // above rather than interleaved with it (the two formats are
  // mutually exclusive per page load - only one of these two state
  // groups is ever actually used).
  let epubBook = null;
  let epubRendition = null;
  let epubFileBytes = 0;
  let epubBusy = false;
  let epubLocationsGenerated = false;
  let searching = false;
  let epubCfiSaveTimer = null;
  /**
   * Blank-canvas root-cause fix — confirmed directly by reading the
   * vendored epub.js source (js/vendor/epubjs/epub.min.js), not
   * assumed: Rendition.next()/prev()/display() already share ONE
   * internal queue inside epub.js itself (Rendition.q), but
   * Rendition.resize() bypasses that queue entirely and calls the view
   * manager directly. Worse, epub.js's own DefaultViewManager ALSO
   * installs its own automatic, internally-debounced (50ms)
   * `window.resize` listener whenever the rendition isn't given fixed
   * numeric width/height — which is exactly this reader's own
   * configuration (`renderTo(canvasWrap, {width:'100%', height:'100%'})`,
   * see openEpubReadSession() below). The earlier "mobile reader fix"
   * phase added a SECOND, independently-debounced (150ms) manual
   * `window.resize` listener on top of that already-automatic one —
   * two uncoordinated resize-triggered clear()+relayout cycles firing
   * off the same physical resize event, each capable of clearing the
   * view the other was mid-render into. That duplicate listener is
   * removed below (see wireEpubControls()'s own comment); this queue is
   * this file's OWN external serialization, layered on top of epub.js's
   * internal one, so every resize()/display()/next()/prev() THIS FILE
   * initiates can never overlap each other either.
   */
  let epubOperationChain = Promise.resolve();
  /** The most recent CFI a real, successful relocation confirmed — used both to restore position after a resize (passed as resize()'s own third argument, its native redisplay-target parameter) and as the Retry button's target after a genuine render failure. Never epubRendition.currentLocation() directly, which can be stale/unset mid-failure. */
  let lastKnownGoodCfi = null;
  /** Digital Library 2.0 Phase H — the last spine href a 'library-reader:section-changed' event was dispatched for, so relocations WITHIN a chapter (scrolling/paging, which epub.js also reports via 'relocated') don't re-fire it. */
  let lastDispatchedEpubHref = null;

  const room = window.ReaderRoom;
  room.init((name) => onPreferenceChanged(name));

  document.addEventListener('dashboard:ready', load, { once: true });

  /** See load()'s own comment on why this is a top-level function rather than nested inside load() - every EPUB entry point (legacy and controlled) needs to call this once, after its own controlled-vs-legacy decision is known, not before. */
  function dispatchReaderReady(reference, assetId, productSlug, bookTitle, supportsAi) {
    document.dispatchEvent(
      new CustomEvent('library-reader:ready', {
        detail: { purchaseReference: reference, assetId, productSlug, bookTitle, supportsAi },
      })
    );
  }

  function getQueryParams() {
    const params = new URLSearchParams(window.location.search);
    // Digital Library Phase F — an optional deep-link target for a
    // specific bookmark, set only when arriving from the Library-wide
    // Bookmarks view (a bookmark can belong to a book that isn't
    // currently open, so a plain in-page goTo() there doesn't apply).
    // Absent for every existing link shape (Library card, Continue
    // Reading, resume banner), which all still just open to the
    // customer's real saved progress exactly as before.
    return { reference: params.get('ref'), assetId: params.get('assetId'), jumpPage: params.get('page'), jumpCfi: params.get('cfi') };
  }

  async function renderReaderMeta(purchase, asset) {
    const ownedAssets = (purchase.assets || []).filter((a) => !a.revoked);
    room.setEditions(
      ownedAssets.map((a) => ({
        ...window.RobayerEditions.describe(a),
        current: a.assetId === asset.assetId,
        href: `/dashboard/read/?ref=${encodeURIComponent(purchase.purchaseReference)}&assetId=${encodeURIComponent(a.assetId)}`,
      }))
    );
    const comfortable = ownedAssets.find((a) => a.fileType === 'EPUB');
    comfortableEditionHref =
      comfortable && comfortable.assetId !== asset.assetId
        ? `/dashboard/read/?ref=${encodeURIComponent(purchase.purchaseReference)}&assetId=${encodeURIComponent(comfortable.assetId)}`
        : null;

    if (reviewLinkEl) {
      reviewLinkEl.href = `/books/${encodeURIComponent(purchase.productSlug)}/#reviews`;
      reviewLinkEl.hidden = false;
      try {
        const result = await window.CustomerDashboard.customerFetch('/api/customer/reviews');
        alreadyReviewed = (result.reviews || []).some((r) => r.productSlug === purchase.productSlug);
        reviewLinkEl.querySelector('[data-rr-review-label]').textContent = alreadyReviewed ? 'Edit your review' : 'Write a review';
      } catch {
        // Leaves the default "Write a review" wording in place. Never blocks reading.
      }
    }
  }

  /* Says where the book opened, with a way back to the start. Replaces a
     permanent banner that pushed the page down. */
  function announcePosition(message, restart) {
    room.toast(message, { label: 'Start again', run: restart });
  }

  function announceEnd() {
    if (alreadyReviewed) room.toast('That is the end of the book. Well done.');
    else room.toast('That is the end of the book. Well done.', { label: 'Write a review', run: () => { window.location.href = reviewLinkEl.href; } });
  }

  /* Downloads the book and reports how far it has got, because a few
     megabytes on mobile data is long enough to wonder if it is stuck. */
  async function fetchBook(readUrl) {
    const response = await fetch(readUrl);
    if (!response.ok) throw new Error('bad response');
    const total = Number(response.headers.get('Content-Length'));
    if (!response.body || !total) return response.arrayBuffer();
    const reader = response.body.getReader();
    const parts = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      received += value.length;
      room.opening(received / total);
    }
    const bytes = new Uint8Array(received);
    let offset = 0;
    parts.forEach((part) => {
      bytes.set(part, offset);
      offset += part.length;
    });
    return bytes.buffer;
  }

  async function load() {
    const { reference, assetId, jumpPage, jumpCfi } = getQueryParams();
    if (!reference || !assetId) {
      showError('This reading link is missing information. Please open a resource from My Library.');
      return;
    }

    let purchases;
    try {
      const result = await window.CustomerDashboard.customerFetch('/api/customer/purchases?limit=50');
      purchases = result.purchases || [];
    } catch (error) {
      showError(error.message);
      return;
    }

    const purchase = purchases.find((p) => p.purchaseReference === reference);
    if (!purchase || purchase.status !== 'ready') {
      showError('This resource could not be found in your library. If you believe this is an error, please contact support.');
      return;
    }

    const asset = (purchase.assets || []).find((a) => a.assetId === assetId);
    if (!asset || asset.revoked) {
      showError("This purchase's files are no longer available. If you believe this is an error, please contact support.");
      return;
    }

    loadingEl.hidden = true;
    root.hidden = false;
    titleEl.textContent = purchase.productTitle;
    document.title = `${purchase.productTitle} | Robayer WealthLab`;

    currentReference = reference;
    currentAssetId = assetId;
    currentProductSlug = purchase.productSlug;

    renderReaderMeta(purchase, asset);

    // Phase 8 (Digital Library Observability) — fires once the reader
    // has a confirmed, owned book to show, mirroring how the site's own
    // trackProductView() fires once a book-detail page confirms its
    // slug (js/components/analytics.js). Fires for every format,
    // including the honest-unsupported EPUB path below - "opened the
    // reader for this book" is true either way.
    if (window.RobayerAnalytics) window.RobayerAnalytics.trackLibraryEvent('library-reader-opened', purchase.productSlug);

    // Digital Library Phase 7C (AI Reading Assistant) — the one
    // integration point between the reader and the AI panel
    // (js/components/library-ai-panel.js). Event-based, not a shared
    // module or global mutable state: the panel only ever learns the
    // resource/book title and whether it's a supported format from
    // this one dispatch, and the current page from the page-changed
    // event fired on every render below.
    //
    // Controlled Library Reader - dispatched with the correct supportsAi
    // per actual reading path, not just per file format: PDF's AI
    // support is unaffected by controlled vs. legacy (both report real
    // page numbers), so it dispatches immediately here. EPUB's AI
    // citation-jump relies on real epub.js CFIs the controlled,
    // chapter-scoped reader deliberately does not produce (see
    // openEpubReadSessionControlled()'s own header comment on this
    // disclosed scope reduction) - so for EPUB, dispatchReaderReady()
    // (a top-level function, not nested in load(), so every EPUB entry
    // point below can reach it) is instead called once the
    // controlled-vs-legacy decision is known.
    if (asset.fileType === 'PDF') dispatchReaderReady(reference, assetId, purchase.productSlug, purchase.productTitle, true);

    if (asset.fileType === 'EPUB') {
      // Phase 9C.4 — minimal, CSP-hardened EPUB initialization; see
      // openEpubReadSession()'s own header comment for exactly what
      // this does and, just as importantly, does not do yet.
      room.enter(purchase.productTitle, purchase.coverImageUrl);
      // Controlled Library Reader - tries the protected, chapter-scoped
      // reader session first; falls back to the existing, unmodified
      // whole-file epub.js flow only when the backend explicitly
      // reports the controlled reader is disabled (the documented
      // controlled_reader_enabled rollback path), never on a genuine
      // access denial, which both paths must refuse identically.
      const controlledSession = await mintControlledReaderSession(reference, asset.assetId);
      if (controlledSession.ok) {
        await openEpubReadSessionControlled(reference, asset, controlledSession, jumpCfi);
        return;
      }
      if (!controlledSession.fallback) {
        showError(controlledSession.message);
        return;
      }
      await openEpubReadSession(reference, asset, jumpCfi);
      return;
    }

    if (asset.fileType !== 'PDF') {
      root.hidden = true;
      unsupportedEl.hidden = false;
      wireFallbackDownload(reference, asset);
      return;
    }

    room.enter(purchase.productTitle, purchase.coverImageUrl);

    // A single, fast, indexed lookup - checked before minting the read
    // token so the resume decision is known before the first page ever
    // renders (avoiding a page-1 flash before jumping to the saved
    // page). Failure here is silent and non-fatal: worst case, the
    // customer just starts at page 1 with no resume banner, exactly
    // like a first-time open.
    let savedProgress = null;
    try {
      const result = await window.CustomerDashboard.customerFetch(
        `/api/customer/purchases/${encodeURIComponent(reference)}/progress?assetId=${encodeURIComponent(assetId)}`
      );
      savedProgress = result.progress;
    } catch {
      savedProgress = null;
    }

    const controlledSession = await mintControlledReaderSession(reference, asset.assetId);
    if (controlledSession.ok) {
      await openReadSessionControlled(reference, asset, savedProgress, jumpPage, controlledSession);
      return;
    }
    if (!controlledSession.fallback) {
      showError(controlledSession.message);
      return;
    }
    await openReadSession(reference, asset, savedProgress, jumpPage);
  }

  /**
   * Controlled Library Reader - mints a protected reader session
   * (POST /api/customer/purchases/:reference/reader-session), the one
   * customer-cookie-authenticated step in the whole controlled-reader flow;
   * every subsequent page/chapter fetch is scoped to the returned
   * session token alone (matching the existing GET /api/download/:token
   * bearer-token pattern). `fallback: true` means specifically "the
   * backend reports controlled_reader_enabled is off" - the ONE case that
   * silently reverts to the pre-existing whole-file flow; any other
   * failure (denied entitlement, revoked delivery, etc.) is a real
   * denial both paths must refuse identically, so it is surfaced as an
   * error, never silently retried against the legacy path.
   */
  async function mintControlledReaderSession(reference, assetId) {
    let deviceFingerprint = null;
    try {
      // Best-effort, non-cryptographic deterrence/concurrency signal
      // only - see readerSessionService.ts's own header comment. Never
      // treated as a security boundary by this file or the backend.
      deviceFingerprint = `${navigator.userAgent}|${screen.width}x${screen.height}|${Intl.DateTimeFormat().resolvedOptions().timeZone || ''}`;
    } catch {
      deviceFingerprint = null;
    }

    try {
      const result = await window.CustomerDashboard.customerFetch(`/api/customer/purchases/${encodeURIComponent(reference)}/reader-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assetId, deviceFingerprint }),
      });
      return { ok: true, token: result.token, fileType: result.fileType, totalPages: result.totalPages, spine: result.spine };
    } catch (error) {
      if (error.code === 'CONTROLLED_READER_DISABLED') {
        return { ok: false, fallback: true };
      }
      return { ok: false, fallback: false, message: error.message || 'This resource could not be opened right now. Please try again.' };
    }
  }

  /**
   * A pdf.js "document"-shaped object satisfying exactly the two
   * members this file's existing, unmodified rendering/navigation code
   * already calls (`.numPages`, `.getPage(n)` - see renderPage(),
   * goToPage(), the resume-banner logic above, flushProgressOnUnload())
   * - but backed by a fresh, single-page, watermarked PDF fetched fresh
   * for EVERY page turn, never the whole book loaded once. This is the
   * actual security boundary: every other function in this file that
   * reads from `pdfDoc` is completely unaware anything changed, by
   * design - "do not unnecessarily rewrite the reader."
   */
  function createControlledPdfDocShim(sessionToken, totalPages) {
    return {
      controlled: true,
      numPages: totalPages,
      async getPage(pageNumber) {
        const response = await fetch(`/api/reader/${encodeURIComponent(sessionToken)}/page/${pageNumber}`);
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error((body && body.error && body.error.message) || 'This page could not be loaded.');
        }
        const bytes = await response.arrayBuffer();
        const singlePageDoc = await pdfjsLib.getDocument({ data: bytes }).promise;
        return singlePageDoc.getPage(1);
      },
    };
  }

  /** Controlled counterpart to openReadSession() - identical resume/navigation/progress behavior, the only difference is pdfDoc being the per-page shim above instead of the whole file loaded once. */
  async function openReadSessionControlled(reference, asset, savedProgress, jumpPage, controlledSession) {
    pdfDoc = createControlledPdfDocShim(controlledSession.token, controlledSession.totalPages);
    await startPdfReading(savedProgress, jumpPage);
  }

  // ============================================================
  // Controlled Library Reader - EPUB chapter-scoped reader. A
  // deliberately separate, smaller implementation from
  // openEpubReadSession()/epub.js above, not a shim over it: epub.js's
  // own API fundamentally expects the whole book archive up front,
  // which is exactly what this path must never fetch. Scope,
  // disclosed rather than silently reduced: chapter-level navigation
  // (not epub.js's free-scroll/CFI position), a plain spine-order TOC
  // labeled by manifest id (not nav.xhtml/NCX titles), no in-book
  // search. Progress/bookmarks reuse the EXISTING endpoints unchanged,
  // storing a `spine:{href}` marker in the existing `cfi` field as the
  // chapter-granularity position - the legacy epub.js reader (used
  // whenever controlled_reader_enabled is off) is completely unaffected
  // and keeps its full CFI-precise behavior.
  // ============================================================

  let controlledEpubSpine = [];
  let controlledEpubChapterIndex = 0;
  let controlledEpubSessionToken = null;

  function controlledEpubIframe() {
    return canvasWrap.querySelector('[data-controlled-epub-frame]');
  }

  function applyControlledEpubTheme(iframeEl) {
    const doc = iframeEl.contentDocument;
    if (!doc || !doc.documentElement) return;
    const colours = EPUB_PAGE_COLOURS[room.theme];
    [doc.documentElement, doc.body].filter(Boolean).forEach((el) => {
      el.style.setProperty('background-color', colours.page, 'important');
      el.style.setProperty('color', colours.ink, 'important');
    });
  }

  async function renderControlledEpubChapter(index, options) {
    options = options || {};
    if (index < 0 || index >= controlledEpubSpine.length) return;
    controlledEpubChapterIndex = index;
    const href = controlledEpubSpine[index].href;

    canvasWrap.innerHTML = '';
    const iframe = document.createElement('iframe');
    iframe.setAttribute('data-controlled-epub-frame', '');
    iframe.style.width = '100%';
    iframe.style.height = '100%';
    iframe.style.border = 'none';
    canvasWrap.appendChild(iframe);

    let response;
    try {
      response = await fetch(`/api/reader/${encodeURIComponent(controlledEpubSessionToken)}/chapter/${encodeURIComponent(href)}`);
    } catch {
      showError('This resource could not be opened right now. Please try again, or use My Library.');
      return;
    }
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      showError((body && body.error && body.error.message) || 'This chapter could not be loaded.');
      return;
    }
    const html = await response.text();
    iframe.srcdoc = html;
    await new Promise((resolve) => {
      iframe.addEventListener('load', resolve, { once: true });
    });
    applyControlledEpubTheme(iframe);

    const chapterPercent = Math.round(((index + 1) / controlledEpubSpine.length) * 100);
    room.setStatus({
      chapter: `Chapter ${index + 1} of ${controlledEpubSpine.length}`,
      place: `${chapterPercent}%`,
      fraction: controlledEpubSpine.length > 1 ? index / (controlledEpubSpine.length - 1) : 1,
    });
    highlightActiveTocEntry(href);

    // Phase 5 fix — real chapter-index percentage, not the always-0
    // computeEpubPercent() fallback (see scheduleEpubProgressSave()'s
    // own comment); reuses the exact value just computed for the
    // visible progress bar above, so the two can never disagree.
    if (!options.skipProgressSave) scheduleEpubProgressSave(`spine:${href}`, chapterPercent);

    document.dispatchEvent(
      new CustomEvent('library-reader:page-changed', { detail: { currentPage: index + 1, totalPages: controlledEpubSpine.length } })
    );
    // Phase 4 (Robayer AI chapter-context architecture) — same event the
    // legacy epub.js path already dispatches (see handleEpubRelocated()'s
    // own comment on 'library-reader:section-changed'), so
    // library-ai-panel.js has one uniform way to learn the reader's
    // current chapter href regardless of which EPUB path is active.
    document.dispatchEvent(new CustomEvent('library-reader:section-changed', { detail: { href } }));
  }

  /** Controlled-path counterpart to flushEpubProgressOnUnload() (which is epub.js/epubRendition-specific and cannot be reused here): best-effort, synchronous-only local cache write on pagehide, matching the existing "a failed/incomplete save must never interrupt reading" discipline. */
  /**
   * Phase 5 fix (Priority D audit finding): this previously wrote only
   * to localStorage, unlike flushEpubProgressOnUnload() (the legacy
   * path's equivalent, which also fires a `keepalive` request) - a
   * customer who changed chapter and closed the tab within the same
   * PROGRESS_WRITE_DEBOUNCE_MS window as that change would have that
   * final chapter never reach the server at all, only this device's
   * local cache. Mirrors flushEpubProgressOnUnload()'s own reasoning for
   * why a manual keepalive fetch is used here instead of the async
   * customerFetch() saveEpubProgress() normally goes through.
   */
  function flushControlledEpubProgressOnUnload() {
    if (controlledEpubSpine.length === 0) return;
    const href = controlledEpubSpine[controlledEpubChapterIndex] && controlledEpubSpine[controlledEpubChapterIndex].href;
    if (!href) return;
    if (epubCfiSaveTimer) clearTimeout(epubCfiSaveTimer);
    const cfi = `spine:${href}`;
    try {
      localStorage.setItem(epubProgressKey(currentAssetId), JSON.stringify({ cfi, updatedAt: Date.now() }));
    } catch {
      // non-fatal
    }
    const percentComplete = Math.round(((controlledEpubChapterIndex + 1) / controlledEpubSpine.length) * 100);
    const csrf = window.CustomerDashboard.getCsrfToken();
    const headers = { 'Content-Type': 'application/json' };
    if (csrf) headers['X-Customer-CSRF-Token'] = csrf;
    fetch(`/api/customer/purchases/${encodeURIComponent(currentReference)}/progress`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ assetId: currentAssetId, cfi, percentComplete }),
      keepalive: true,
    }).catch(() => {});
  }

  function wireControlledEpubControls() {
    window.addEventListener('pagehide', flushControlledEpubProgressOnUnload);
    wireTurnButtons();
    restartBtn.addEventListener('click', () => {
      room.closeSheet();
      renderControlledEpubChapter(0);
    });
    const step = (direction) => {
      const target = controlledEpubChapterIndex + direction;
      if (target < 0 || target >= controlledEpubSpine.length) return false;
      return renderControlledEpubChapter(target);
    };
    room.attach({
      kind: 'basic',
      next: () => step(1),
      prev: () => step(-1),
      seek: (fraction) => renderControlledEpubChapter(Math.round(fraction * (controlledEpubSpine.length - 1))),
    });

    if (bookmarkAddBtn) {
      bookmarkAddBtn.hidden = false;
      wireBookmarkControls(
        () => ({ cfi: `spine:${controlledEpubSpine[controlledEpubChapterIndex].href}` }),
        (position) => {
          if (typeof position.cfi === 'string' && position.cfi.startsWith('spine:')) {
            const href = position.cfi.slice('spine:'.length);
            const idx = controlledEpubSpine.findIndex((item) => item.href === href);
            if (idx !== -1) renderControlledEpubChapter(idx);
          }
        }
      );
    }
    // wireDrawers() wires both TOC and Search open/close, but only
    // the TOC trigger is ever unhidden above - the search button stays
    // hidden (its default state), so its own listener here is simply
    // unreachable, not a functional gap. Neither depends on
    // epubRendition, so this is safe to reuse as-is in the controlled path.
    if (tocTriggerBtn) tocTriggerBtn.hidden = false;
    wireDrawers(null);
  }

  async function openEpubReadSessionControlled(reference, asset, controlledSession, jumpCfi) {
    controlledEpubSessionToken = controlledSession.token;
    controlledEpubSpine = controlledSession.spine || [];
    if (controlledEpubSpine.length === 0) {
      showError('This resource could not be opened right now. Please try again, or download it instead from My Library.');
      return;
    }

    canvasWrap.classList.add('reader-canvas-wrap--epub');
    tocListEl.innerHTML = '';
    renderTocItems(
      controlledEpubSpine.map((item, i) => ({ label: `Chapter ${i + 1}`, href: item.href })),
      tocListEl,
      (href) => {
        const idx = controlledEpubSpine.findIndex((item) => item.href === href);
        if (idx !== -1) renderControlledEpubChapter(idx);
      }
    );

    wireControlledEpubControls();

    let startIndex = 0;
    let resumeNotice = null;
    if (jumpCfi && jumpCfi.startsWith('spine:')) {
      const idx = controlledEpubSpine.findIndex((item) => item.href === jumpCfi.slice('spine:'.length));
      if (idx !== -1) {
        startIndex = idx;
        resumeNotice = 'Jumped to your bookmark.';
      }
    } else {
      const savedCfi = await loadEpubProgress(reference, asset.assetId);
      if (savedCfi && savedCfi.startsWith('spine:')) {
        const idx = controlledEpubSpine.findIndex((item) => item.href === savedCfi.slice('spine:'.length));
        if (idx !== -1) {
          startIndex = idx;
          resumeNotice = 'Resumed from where you left off.';
        }
      }
    }

    await renderControlledEpubChapter(startIndex, { skipProgressSave: true });

    room.ready();
    if (resumeNotice) announcePosition(resumeNotice, () => renderControlledEpubChapter(0));

    dispatchReaderReady(reference, asset.assetId, currentProductSlug, titleEl.textContent, false);
  }

  function wireFallbackDownload(reference, asset) {
    fallbackDownloadBtn.addEventListener('click', async () => {
      fallbackDownloadBtn.disabled = true;
      const defaultLabel = fallbackDownloadBtn.textContent;
      fallbackDownloadBtn.textContent = 'Preparing…';
      try {
        const data = await window.CustomerDashboard.customerFetch(`/api/purchases/${encodeURIComponent(reference)}/downloads`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ assetId: asset.assetId }),
        });
        window.location.href = data.downloadUrl;
      } catch (error) {
        showError(error.message || 'Could not start the download. Please try again, or use My Library.');
      } finally {
        fallbackDownloadBtn.disabled = false;
        fallbackDownloadBtn.textContent = defaultLabel;
      }
    });
  }

  async function openReadSession(reference, asset, savedProgress, jumpPage) {
    let readUrl;
    try {
      const permission = await window.CustomerDashboard.customerFetch(`/api/purchases/${encodeURIComponent(reference)}/read-access`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assetId: asset.assetId }),
      });
      readUrl = permission.readUrl;
    } catch (error) {
      showError(error.message || 'This resource could not be opened right now. Please try again.');
      return;
    }

    let bytes;
    try {
      bytes = await fetchBook(readUrl);
    } catch {
      showError('This book could not be opened right now. Please check your connection and try again.');
      return;
    }

    try {
      pdfDoc = await pdfjsLib.getDocument({ data: bytes }).promise;
    } catch {
      showError('This file could not be displayed. Please try again, or download it instead from My Library.');
      return;
    }
    await startPdfReading(savedProgress, jumpPage);
  }

  /* Shared by both PDF paths (whole file, or page by page through the
     controlled reader). An explicit jump target, from a library bookmark,
     wins over the saved position: it is this moment's actual request. */
  async function startPdfReading(savedProgress, jumpPage) {
    const jumpPageNum = jumpPage ? parseInt(jumpPage, 10) : NaN;
    const validJump = Number.isInteger(jumpPageNum) && jumpPageNum >= 1 && jumpPageNum <= pdfDoc.numPages;
    const canResume =
      !validJump &&
      savedProgress &&
      savedProgress.status !== 'completed' &&
      typeof savedProgress.currentPage === 'number' &&
      savedProgress.currentPage > 1 &&
      savedProgress.currentPage <= pdfDoc.numPages;

    currentPage = validJump ? jumpPageNum : canResume ? savedProgress.currentPage : 1;
    if (canResume && savedProgress.currentPage >= pdfDoc.numPages) completionAlreadyReported = true;
    wireControls();
    window.addEventListener('pagehide', flushProgressOnUnload);

    try {
      await renderPage(currentPage);
    } catch (error) {
      showError(error.message || 'This book could not be opened right now. Please try again.');
      return;
    }
    room.ready();
    loadPdfContents();

    if (validJump) {
      announcePosition(`Opened at your bookmark, page ${jumpPageNum}.`, () => goToPage(1));
    } else if (canResume) {
      if (window.RobayerAnalytics) window.RobayerAnalytics.trackLibraryEvent('library-resume-shown', currentProductSlug);
      announcePosition(`Welcome back. Page ${savedProgress.currentPage} of ${pdfDoc.numPages}.`, () => {
        if (window.RobayerAnalytics) window.RobayerAnalytics.trackLibraryEvent('library-resume-restarted', currentProductSlug);
        goToPage(1);
      });
    } else if (canvasWrap.clientWidth < TRIM_BELOW_WIDTH && comfortableEditionHref) {
      // A full-size print page shrunk to a phone: offer the edition made for it.
      const href = comfortableEditionHref;
      room.toast('These pages are made for printing.', { label: 'Use easy reading', run: () => window.location.assign(href) });
    }
  }

  /* A PDF carries its own chapter list (its "outline") when the designer
     added one. Entries are resolved to page numbers once, up front. */
  let pdfChapters = []; // [{ label, page }] in page order

  async function loadPdfContents() {
    if (!pdfDoc.getOutline) return;
    try {
      const outline = await pdfDoc.getOutline();
      if (!outline || outline.length === 0) return;
      const toItem = async (entry) => {
        let page = null;
        try {
          const dest = typeof entry.dest === 'string' ? await pdfDoc.getDestination(entry.dest) : entry.dest;
          if (dest && dest[0]) page = (typeof dest[0] === 'number' ? dest[0] : await pdfDoc.getPageIndex(dest[0])) + 1;
        } catch {
          page = null; // a broken entry shows as plain text, never a dead button
        }
        return { label: entry.title || '', href: page ? String(page) : null, subitems: await Promise.all((entry.items || []).map(toItem)) };
      };
      const items = await Promise.all(outline.map(toItem));
      // Only the top level counts as a chapter; the sections inside one are for the contents list.
      const flat = items.filter((item) => item.href).map((item) => ({ label: item.label.trim(), page: Number(item.href) }));
      if (flat.length === 0) return;
      pdfChapters = flat.sort((a, b) => a.page - b.page);
      tocListEl.innerHTML = '';
      renderTocItems(items, tocListEl, (href) => goToPage(Number(href)));
      tocTriggerBtn.hidden = false;
      reportPdfPosition(currentPage);
    } catch {
      // No chapter list: the button simply stays hidden.
    }
  }

  function reportPdfPosition(pageNumber) {
    let chapter = null;
    let nextChapterPage = null;
    for (const entry of pdfChapters) {
      if (entry.page <= pageNumber) chapter = entry;
      else {
        nextChapterPage = entry.page;
        break;
      }
    }
    const left = nextChapterPage ? nextChapterPage - pageNumber - 1 : pdfDoc.numPages - pageNumber;
    room.setStatus({
      chapter: chapter ? chapter.label : titleEl.textContent,
      place: `Page ${pageNumber} of ${pdfDoc.numPages}`,
      aside: !chapter ? `${Math.round((pageNumber / pdfDoc.numPages) * 100)}% read` : left > 0 ? `${left} ${left === 1 ? 'page' : 'pages'} left in chapter` : 'Last page of chapter',
      fraction: pdfDoc.numPages > 1 ? (pageNumber - 1) / (pdfDoc.numPages - 1) : 1,
    });
    if (chapter) highlightActiveTocEntry(String(chapter.page));
  }


  /**
   * The reader's "Aa" choices, as CSS for one chapter.
   *
   * White and Paper leave the book's own colours alone (they were designed
   * for a light page). Night recolours everything, because a navy heading
   * or a cream box from the book would otherwise be unreadable on a dark
   * page. `data-rr-box` marks elements that had a background of their own,
   * see prepareEpubPage().
   */
  function epubPageCss() {
    const prefs = room.prefs;
    const colours = EPUB_PAGE_COLOURS[room.theme];
    const leading = EPUB_LINE_HEIGHTS[prefs.leading];
    const paged = prefs.flow === 'paged';
    let css = `
      html { font-size: ${epubFontPercent()}% !important; background: ${colours.page} !important; -webkit-text-size-adjust: 100%; }
      body { font-size: 1rem !important; color: ${colours.ink} !important; background: ${colours.page} !important; }
      body, p, li, dd, blockquote { line-height: ${leading} !important; }
      p { text-wrap: pretty; orphans: 2; widows: 2; }
      h1, h2, h3, h4 { text-wrap: balance; break-after: avoid; }
      p, li, h1, h2, h3, h4, td, th, blockquote { overflow-wrap: break-word; }
      a { color: ${colours.accent} !important; }
      table { max-width: 100% !important; }
      table[data-rr-tight] { font-size: 0.78em !important; }
      table[data-rr-wide] { display: block !important; overflow-x: auto !important; }
      table[data-rr-stack], [data-rr-stack] tbody, [data-rr-stack] tr, [data-rr-stack] td, [data-rr-stack] tr > th { display: block !important; width: auto !important; min-width: 0 !important; }
      table[data-rr-stack] { border: 0 !important; background: none !important; }
      [data-rr-stack] thead, [data-rr-stack] [data-rr-head] { display: none !important; }
      [data-rr-stack] tr { margin: 0 0 12px !important; padding: 12px 16px !important; border: 1px solid ${colours.line} !important; border-radius: 12px; }
      [data-rr-stack] td, [data-rr-stack] tr > th { padding: 0 0 8px !important; border: 0 !important; background: none !important; text-align: left !important; }
      [data-rr-stack] tr > :first-child { font-weight: 600; }
      [data-rr-stack] tr > :last-child { padding-bottom: 0 !important; }
      [data-rr-stack] tr > :not(:first-child)::before { display: block; content: attr(data-rr-label); font-size: 0.78em; font-weight: 400; opacity: 0.75; }
      tr, img, figure { break-inside: avoid; }
      img, svg { max-width: 100% !important; }
      pre { white-space: pre-wrap !important; }
    `;
    if (paged) {
      css += `
      img, svg { max-height: 88vh !important; object-fit: contain; }
      /* A box that hides its overflow cannot be split between pages, so a tall one would be cut off. */
      body *:not([data-rr-wide]):not(svg):not(svg *) { overflow: visible !important; }`;
    } else {
      css += `
      html { overflow-x: hidden; }
      body { box-sizing: border-box; max-width: 42rem !important; margin: 0 auto !important; padding: 8px ${EPUB_MARGINS[prefs.margin] / 2}px 72px !important; }
      img, svg { height: auto; }`;
    }
    if (prefs.font === 'sans') {
      css += `
      body, body *:not(code):not(pre) { font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif !important; }`;
    }
    if (room.theme === 'night') {
      css += `
      body * { color: inherit !important; border-color: ${colours.line} !important; }
      body h1, body h2, body h3, body h4, body h5, body strong, body th { color: ${colours.strong} !important; }
      body a, body a * { color: ${colours.accent} !important; }
      [data-rr-box] { background: ${colours.box} !important; }
      img { filter: brightness(0.88); }`;
    }
    return css;
  }

  function epubFontPercent() {
    const percent = EPUB_FONT_SIZE_STEPS[Math.min(EPUB_FONT_SIZE_STEPS.length - 1, room.prefs.size)];
    const scale = Math.min(EPUB_WIDE_MAX_SCALE, Math.max(1, canvasWrap.clientWidth / EPUB_WIDE_SCREEN));
    return Math.round(percent * scale);
  }

  function writeEpubPageCss(doc) {
    let style = doc.getElementById('rr-page-style');
    if (!style) {
      style = doc.createElement('style');
      style.id = 'rr-page-style';
      doc.head.appendChild(style);
    }
    style.textContent = epubPageCss();
  }

  /* Runs for each chapter after its own styles load and before it is measured into pages. */
  function prepareEpubPage(contents) {
    const doc = contents.document;
    // One book follows the phone's dark setting by itself. The page colour is
    // the reader's choice here, so the two must not fight.
    Array.from(doc.styleSheets).forEach((sheet) => {
      try {
        for (let i = sheet.cssRules.length - 1; i >= 0; i -= 1) {
          const rule = sheet.cssRules[i];
          if (rule.media && /prefers-color-scheme/.test(rule.media.mediaText)) sheet.deleteRule(i);
        }
      } catch {
        // A sheet that cannot be read cannot be adjusted either.
      }
    });
    doc.body.querySelectorAll('*').forEach((el) => {
      const style = doc.defaultView.getComputedStyle(el);
      const clear = style.backgroundColor === 'transparent' || /^rgba\(.*,\s*0\)$/.test(style.backgroundColor);
      if (!clear || style.backgroundImage !== 'none') el.setAttribute('data-rr-box', '');
    });
    writeEpubPageCss(doc);
    fitEpubTables(doc);
    // epub.js counted the chapter's pages before the tables were tightened;
    // without a recount a chapter can end on an empty page.
    contents.expand();
  }

  /* Tables are made to fit first by tightening the text. One that still cannot
     fit is stacked: each row becomes a small card with its values labelled
     from the header. Only a table without a plain header row is left as a
     strip the finger can slide. */
  function fitEpubTables(doc) {
    const tables = Array.from(doc.querySelectorAll('table'));
    if (tables.length === 0) return;
    const column = epubColumnWidth();
    const before = doc.body.style.cssText;
    doc.body.style.cssText = `${before}; width: ${column}px !important; max-width: ${column}px !important; padding: 0 !important; margin: 0 !important;`;
    tables.forEach((table) => {
      table.removeAttribute('data-rr-tight');
      table.removeAttribute('data-rr-wide');
      table.removeAttribute('data-rr-stack');
      if (table.offsetWidth <= column + 1) return;
      table.setAttribute('data-rr-tight', '');
      if (table.offsetWidth > column + 1) {
        table.removeAttribute('data-rr-tight');
        table.setAttribute(labelEpubTable(table) ? 'data-rr-stack' : 'data-rr-wide', '');
      }
    });
    doc.body.style.cssText = before;
  }

  /* Notes each cell's column name on the cell. False when the table has no simple header to take names from. */
  function labelEpubTable(table) {
    const rows = Array.from(table.rows);
    const head = rows[0] && Array.from(rows[0].cells);
    if (rows.length < 2 || !head.every((cell) => cell.tagName.toLowerCase() === 'th')) return false;
    if (table.querySelector('[colspan]:not([colspan="1"]), [rowspan]:not([rowspan="1"]), table')) return false;
    if (rows.some((row) => row.cells.length !== head.length)) return false;
    rows[0].setAttribute('data-rr-head', '');
    rows.slice(1).forEach((row) => Array.from(row.cells).forEach((cell, index) => cell.setAttribute('data-rr-label', head[index].textContent.trim())));
    return true;
  }

  function epubColumnWidth() {
    const gap = EPUB_MARGINS[room.prefs.margin];
    const width = canvasWrap.clientWidth;
    if (room.prefs.flow === 'scroll') return Math.min(width, 42 * 16 * (epubFontPercent() / 100)) - gap;
    return width >= EPUB_TWO_PAGE_WIDTH ? width / 2 - gap : width - gap;
  }

  function injectReaderCsp(output, section) {
    let html = section.output;
    html = html.replace(/<meta[^>]+http-equiv=["']content-security-policy["'][^>]*>/gi, '');
    const cspTag = `<meta http-equiv="Content-Security-Policy" content="${EPUB_READER_CSP}">`;
    if (/<head[^>]*>/i.test(html)) {
      html = html.replace(/<head([^>]*)>/i, (match, attrs) => `<head${attrs}>${cspTag}`);
    } else {
      html = html.replace(/<html[^>]*>/i, (match) => `${match}<head>${cspTag}</head>`);
    }
    section.output = html;
  }

  /** Phase 9C.4 — the vendored bundle is a classic UMD script (window.ePub), not an ES module PDF.js's own import can sit next to; loaded on demand, once, only when an EPUB is actually opened. */
  let epubJsLoading = null;
  function loadEpubJsLibrary() {
    if (window.ePub) return Promise.resolve();
    if (epubJsLoading) return epubJsLoading;
    epubJsLoading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/js/vendor/epubjs/epub.min.js';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Could not load the EPUB reader library.'));
      document.head.appendChild(script);
    });
    return epubJsLoading;
  }

  /**
   * Serializes every epub.js-mutating call this file makes — display(),
   * next(), prev(), resize() — through one promise chain, so two never
   * execute concurrently against the same rendition. See the
   * epubOperationChain declaration above for the exact vendored-source
   * evidence this is fixing. A rejected operation never breaks the
   * chain for the next queued one; it surfaces a real, visible render-
   * error state instead of leaving the canvas silently blank (see
   * showEpubRenderError() below) — never console-only, and never
   * masked with display:none/visibility:hidden on content that's
   * genuinely still there.
   */
  /**
   * How long a single queued operation is allowed to block the rest of
   * the queue before this file forces the queue to move on regardless
   * of whether the underlying epub.js call has actually settled. Real
   * chapter transitions in this book measured well under 2s; this is a
   * bound on correctness (the queue must never deadlock), not a
   * normal-path timing budget — see this function's own comment for
   * why it's needed at all.
   */
  const EPUB_BUSY_SAFETY_TIMEOUT_MS = 8000;

  function queueEpubOperation(operation) {
    const run = () => {
      epubBusy = true;
      // Most page turns finish well under this, so they never flicker.
      const slowTimer = setTimeout(() => canvasWrap.classList.add('reader-canvas-wrap--slow'), 350);
      let safetyTimer;
      const attempt = Promise.resolve()
        .then(operation)
        .then(() => {
          clearTimeout(safetyTimer);
          hideEpubRenderError();
        })
        .catch((error) => {
          clearTimeout(safetyTimer);
          console.error('[library-reader] EPUB operation failed', error);
          showEpubRenderError();
        });
      const safetyTimeout = new Promise((resolve) => {
        safetyTimer = setTimeout(() => {
          console.error('[library-reader] EPUB operation exceeded the safety timeout, releasing the queue without it');
          resolve();
        }, EPUB_BUSY_SAFETY_TIMEOUT_MS);
      });
      return Promise.race([attempt, safetyTimeout]).then(() => {
        clearTimeout(slowTimer);
        epubBusy = false;
        canvasWrap.classList.remove('reader-canvas-wrap--slow');
        if (epubRendition && epubRendition.currentLocation && epubRendition.currentLocation().start) hideEpubRenderError();
      });
    };
    epubOperationChain = epubOperationChain.then(run, run);
    return epubOperationChain;
  }


  /**
   * A true fallback for a genuine render failure — a queued operation
   * actually threw/rejected — never a mask for content that's still
   * really there. Self-heals the moment any later operation succeeds or
   * a real relocation fires (see handleEpubRelocated()), so it never
   * lingers once the reader has recovered.
   */
  function showEpubRenderError() {
    if (epubRenderErrorEl) epubRenderErrorEl.hidden = false;
  }
  function hideEpubRenderError() {
    if (epubRenderErrorEl) epubRenderErrorEl.hidden = true;
  }

  /**
   * Defensive safety net beyond queueEpubOperation()'s own .catch() —
   * confirmed live, not hypothetical: a genuinely malformed CFI (e.g.
   * corrupted saved progress/bookmark data) can make epub.js's internal
   * CFI parsing throw a plain, UNCAUGHT error on a delayed tick inside
   * its own queue internals, decoupled from the promise
   * queueEpubOperation() is actually chained to — one that never
   * reaches that function's own .catch() no matter how it's written,
   * because by the time it fires the operation's own promise has
   * already settled (however it settled) and the queue has moved on.
   * Gated on canvasWrap being marked busy, `epubBusy` (i.e.
   * a queued operation is genuinely still in flight right now) —
   * confirmed live this matters: without that gate, a stray error from
   * an ALREADY-superseded failed attempt can arrive after a LATER,
   * genuinely successful operation already hid the error state, and
   * incorrectly re-show it over content that's actually fine. Also
   * scoped to errors that plausibly originate from epub.js itself
   * (checked via the error's own filename/stack) so this never
   * mistakes an unrelated page error for a render failure.
   */
  function looksLikeEpubJsError(source) {
    return typeof source === 'string' && /epub\.min\.js|epubjs/i.test(source);
  }
  window.addEventListener('error', (event) => {
    if (!epubRendition || !epubBusy) return;
    if (!looksLikeEpubJsError(event.filename) && !looksLikeEpubJsError(event.error && event.error.stack)) return;
    console.error('[library-reader] Uncaught EPUB render error', event.error || event.message);
    showEpubRenderError();
  });
  window.addEventListener('unhandledrejection', (event) => {
    if (!epubRendition || !epubBusy) return;
    const stack = event.reason && event.reason.stack;
    if (!looksLikeEpubJsError(stack)) return;
    console.error('[library-reader] Unhandled EPUB render rejection', event.reason);
    showEpubRenderError();
  });

  async function openEpubReadSession(reference, asset, jumpCfi) {
    dispatchReaderReady(reference, asset.assetId, currentProductSlug, titleEl.textContent, true);
    let readUrl;
    try {
      const permission = await window.CustomerDashboard.customerFetch(`/api/purchases/${encodeURIComponent(reference)}/read-access`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assetId: asset.assetId }),
      });
      readUrl = permission.readUrl;
    } catch (error) {
      showError(error.message || 'This resource could not be opened right now. Please try again.');
      return;
    }

    let arrayBuffer;
    try {
      [arrayBuffer] = await Promise.all([fetchBook(readUrl), loadEpubJsLibrary()]);
    } catch {
      showError('This book could not be opened right now. Please check your connection and try again.');
      return;
    }
    epubFileBytes = arrayBuffer.byteLength;

    canvas.style.display = 'none'; // PDF.js's target; an EPUB draws into an epub.js-managed iframe beside it
    canvasWrap.classList.add('reader-canvas-wrap--epub');

    try {
      epubBook = window.ePub(arrayBuffer);
      await epubBook.ready;
    } catch {
      showError('This file could not be displayed. Please try again, or download it instead from My Library.');
      return;
    }

    // Registered on the book, not the rendition: it must be in place before
    // any chapter is turned into a page, and it survives a change of layout.
    epubBook.spine.hooks.serialize.register(injectReaderCsp);

    epubBook.loaded.navigation
      .then((nav) => {
        tocListEl.innerHTML = '';
        renderTocItems(nav.toc, tocListEl);
        nameEpubChapters(nav.toc);
      })
      .catch(() => {
        // No usable table of contents: the drawer stays empty, reading is unaffected.
      });

    const savedCfi = await loadEpubProgress(reference, asset.assetId);
    const displayTarget = jumpCfi || savedCfi;
    let openedAtTarget = Boolean(displayTarget);
    try {
      await startEpubRendition(displayTarget || undefined);
    } catch {
      // A saved place from an older version of the file may no longer exist.
      openedAtTarget = false;
      if (!jumpCfi) clearEpubProgress(asset.assetId);
      try {
        await startEpubRendition();
      } catch {
        showError('This file could not be displayed. Please try again, or download it instead from My Library.');
        return;
      }
    }

    wireEpubControls();
    wireDrawers(runEpubSearch);
    room.ready();
    ensureEpubLocationsGenerated();

    if (openedAtTarget) {
      if (!jumpCfi && window.RobayerAnalytics) window.RobayerAnalytics.trackLibraryEvent('library-resume-shown', currentProductSlug);
      announcePosition(jumpCfi ? 'Opened at your bookmark.' : 'Welcome back. This is where you stopped.', () => {
        if (!jumpCfi && window.RobayerAnalytics) window.RobayerAnalytics.trackLibraryEvent('library-resume-restarted', currentProductSlug);
        queueEpubOperation(() => epubRendition.display());
      });
    }
  }

  /**
   * Lays the book out as pages to turn, or as one long scroll per chapter.
   * Called again when the reader switches between the two or changes the
   * margins, because epub.js fixes both when a rendition is created.
   */
  async function startEpubRendition(target) {
    if (epubRendition) epubRendition.destroy();
    const paged = room.prefs.flow === 'paged';
    epubRendition = epubBook.renderTo(canvasWrap, {
      width: '100%',
      height: '100%',
      flow: paged ? 'paginated' : 'scrolled-doc',
      spread: paged ? 'auto' : 'none',
      minSpreadWidth: EPUB_TWO_PAGE_WIDTH,
      gap: EPUB_MARGINS[room.prefs.margin],
    });
    epubRendition.on('relocated', handleEpubRelocated);
    epubRendition.on('rendered', cleanupDuplicateEpubContainers);
    epubRendition.hooks.content.register(prepareEpubPage);
    await epubRendition.display(target);
    canvasWrap.querySelectorAll('iframe').forEach((frame) => { frame.title = 'Book page'; });

    room.attach({
      kind: 'epub',
      layer: paged,
      next: () => stepEpub(1),
      prev: () => stepEpub(-1),
      seek: (fraction) => {
        if (!epubLocationsGenerated) return;
        queueEpubOperation(() => epubRendition.display(epubBook.locations.cfiFromPercentage(Math.min(fraction, 0.9999))));
      },
      describe: (fraction) => `${Math.round(fraction * 100)}%`,
      hit: epubHit,
      scrollerAt: (x, y) => {
        const el = epubElementAt(x, y);
        const table = el && el.closest('[data-rr-wide]');
        return table && table.scrollWidth > table.clientWidth + 2 ? table : null;
      },
    });
    if (!paged && epubRendition.manager && epubRendition.manager.container) room.followScroll(epubRendition.manager.container);
  }

  function stepEpub(direction) {
    const at = epubRendition.location;
    const stuck = at && (direction > 0 ? at.atEnd : at.atStart);
    if (stuck && (room.prefs.flow === 'paged' || direction < 0 || epubScrolledToEnd())) {
      if (direction > 0) announceEnd();
      return false;
    }
    const before = epubViewMark();
    return queueEpubOperation(() => {
      if (room.prefs.flow === 'scroll') return epubAdvancePage(direction);
      return direction > 0 ? epubRendition.next() : epubRendition.prev();
    }).then(() => {
      // epub.js does not always report the last page as the end, so "nothing
      // moved" is the dependable sign that there is nowhere further to go.
      const after = epubViewMark();
      if (after.frame !== before.frame || after.left !== before.left || after.top !== before.top) return true;
      const last = epubRendition.location && epubRendition.location.start.index >= epubBook.spine.spineItems.length - 1;
      if (direction > 0 && last) announceEnd();
      return false;
    });
  }

  /**
   * Safety net for side-by-side pages. An earlier version of this reader was
   * moved off them because, in that layout, pages beyond the first could be
   * laid out yet never drawn. That does not happen with the current layout
   * (every page of every book was checked), but browsers differ, and a blank
   * page is the worst thing a reader can show. So after each move the words
   * that belong on the page are checked to be really there, and if they are
   * not, twice in a row, this device is moved to the scrolling layout.
   */
  let epubPaintTimer = null;
  function checkEpubPagePainted() {
    clearTimeout(epubPaintTimer);
    if (room.prefs.flow !== 'paged') return;
    const look = (again) => {
      if (room.prefs.flow !== 'paged' || epubBusy || epubPageIsPainted()) return;
      if (again) {
        epubPaintTimer = setTimeout(() => look(false), EPUB_PAINT_RECHECK_MS);
        return;
      }
      console.error('[library-reader] page text was laid out but not drawn; using the scrolling layout');
      room.setPref('flow', 'scroll');
      room.toast('Changed to scrolling, so every page shows properly on this phone.');
    };
    epubPaintTimer = setTimeout(() => look(true), EPUB_PAINT_CHECK_MS);
  }

  /* True when some of the words placed on the visible page can be found there, or the page has none (a picture). */
  function epubPageIsPainted() {
    const area = canvasWrap.getBoundingClientRect();
    let expected = false;
    for (const frame of canvasWrap.querySelectorAll('iframe')) {
      const doc = frame.contentDocument;
      if (!doc || !doc.body) continue;
      const box = frame.getBoundingClientRect();
      const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
      const range = doc.createRange();
      while (walker.nextNode()) {
        if (!walker.currentNode.textContent.trim()) continue;
        range.selectNodeContents(walker.currentNode);
        for (const rect of range.getClientRects()) {
          const x = rect.left + rect.width / 2;
          const y = rect.top + rect.height / 2;
          if (rect.width < 2 || x + box.left < area.left || x + box.left > area.right || y + box.top < area.top || y + box.top > area.bottom) continue;
          expected = true;
          const el = doc.elementFromPoint(x, y);
          if (el && (el === walker.currentNode.parentElement || (el !== doc.body && el !== doc.documentElement))) return true;
        }
      }
    }
    return !expected;
  }

  function epubViewMark() {
    const container = epubRendition.manager && epubRendition.manager.container;
    return { frame: canvasWrap.querySelector('iframe'), left: container ? container.scrollLeft : 0, top: container ? container.scrollTop : 0 };
  }

  function epubScrolledToEnd() {
    const container = epubRendition.manager && epubRendition.manager.container;
    return Boolean(container) && container.scrollTop + container.clientHeight >= container.scrollHeight - 1;
  }

  /* What is under a finger. The tap itself lands on a clear layer above the
     book's frame, so the point is looked up inside the frame instead. */
  function epubElementAt(x, y) {
    for (const frame of canvasWrap.querySelectorAll('iframe')) {
      const box = frame.getBoundingClientRect();
      if (x < box.left || x > box.right || y < box.top || y > box.bottom || !frame.contentDocument) continue;
      return frame.contentDocument.elementFromPoint(x - box.left, y - box.top);
    }
    return null;
  }

  function epubHit(x, y) {
    const el = epubElementAt(x, y);
    if (!el || !el.closest) return null;
    const link = el.closest('a[href]');
    if (link) {
      return {
        link: () => {
          // epub.js gives in-book links a handler; anything else goes to a new tab.
          if (typeof link.onclick === 'function') link.onclick(new Event('click'));
          else if (/^(https?|mailto):/i.test(link.href)) window.open(link.href, '_blank', 'noopener');
        },
      };
    }
    const at = epubRendition.location;
    if (el.tagName === 'IMG' && el.clientWidth > 140 && at && at.start.index > 0) return { image: { src: el.src, alt: el.alt } };
    return null;
  }

  /* Applies an "Aa" change without losing the reader's place. */
  function onPreferenceChanged(name) {
    const controlledFrame = controlledEpubIframe();
    if (controlledFrame) applyControlledEpubTheme(controlledFrame);
    if (!epubBook || !epubRendition) return;
    if (name === 'theme') {
      epubRendition.getContents().forEach((contents) => writeEpubPageCss(contents.document));
      return;
    }
    const at = epubRendition.location;
    const cfi = (at && at.start && at.start.cfi) || lastKnownGoodCfi || undefined;
    queueEpubOperation(() => startEpubRendition(cfi));
  }

  /* Chapter names for the lines around the page. Front matter without its own
     contents entry keeps the name of whatever came before it. */
  let epubChapterNames = [];
  function nameEpubChapters(toc) {
    const byFile = new Map();
    const collect = (items) => items.forEach((item) => {
      const file = (item.href || '').split('#')[0];
      if (file && !byFile.has(file)) byFile.set(file, item.label.trim());
      if (item.subitems) collect(item.subitems);
    });
    collect(toc);
    const contentsFile = epubBook.packaging && epubBook.packaging.navPath;
    if (contentsFile && !byFile.has(contentsFile)) byFile.set(contentsFile, 'Contents');
    let name = null;
    epubChapterNames = epubBook.spine.spineItems.map((item) => {
      name = byFile.get(item.href) || name;
      return name;
    });
    const at = epubRendition && epubRendition.location;
    if (at) reportEpubPosition(at);
  }

  /* locations[] holds one marker every EPUB_LOCATIONS_COUNT characters, so the
     markers left in this chapter give an honest estimate of the time left. */
  function epubMinutesLeftInChapter(location) {
    const markers = epubBook.locations._locations || [];
    const spineOf = (cfi) => (cfi.match(/^epubcfi\(\/\d+\/(\d+)/) || [])[1];
    const here = spineOf(location.start.cfi);
    const from = epubBook.locations.locationFromCfi(location.start.cfi);
    if (!here || typeof from !== 'number' || from < 0) return null;
    let left = 0;
    for (let i = from; i < markers.length && spineOf(markers[i]) === here; i += 1) left += 1;
    return (left * EPUB_LOCATIONS_COUNT) / READING_CHARS_PER_MINUTE;
  }

  function reportEpubPosition(location, percent) {
    const known = epubLocationsGenerated && typeof percent === 'number';
    room.setStatus({
      chapter: epubChapterNames[location.start.index] || titleEl.textContent,
      place: known ? `${percent}%` : '',
      fraction: known ? percent / 100 : undefined,
      minutes: epubLocationsGenerated && percent !== 100 ? epubMinutesLeftInChapter(location) : null,
      minutesIn: 'chapter',
    });
  }

  /**
   * How much of the viewport a single Next/Prev press scrolls by, as a
   * fraction of the chapter container's own height. Deliberately not
   * 1.0 — a small overlap (matching the "keep the last line or two in
   * view" convention real e-readers and PDF viewers already use) so a
   * page turn never drops the customer mid-sentence with no visual
   * continuity from the page before.
   */
  const EPUB_PAGE_SCROLL_OVERLAP = 0.92;

  /**
   * Bound on how long epubAdvancePage() will wait, after a chapter
   * transition, for that chapter's content to actually become visible
   * before giving up and surfacing the EXISTING render-error/Retry
   * state (showEpubRenderError() - never a new UI element, never a
   * silently blank canvas). NOT a normal-path timing budget - every
   * transition measured in this environment resolves in well under
   * 100ms - a correctness bound for the rare case content genuinely
   * never appears, matching EPUB_BUSY_SAFETY_TIMEOUT_MS's own
   * reasoning above (queueEpubOperation()).
   */
  const EPUB_CHAPTER_PAINT_TIMEOUT_MS = 4000;
  const EPUB_CHAPTER_PAINT_POLL_MS = 50;

  /**
   * A real, condition-checked wait - never a blind fixed-duration
   * delay - for the new chapter's text to actually be painted/
   * hit-testable, not merely present in the DOM. Exists because
   * epub.js's own next()/prev() promise (confirmed in the vendored
   * source: Rendition._display() resolves once manager.display()'s
   * promise settles) resolves once the new section's view has been
   * built and its render/content hooks have run - it does NOT wait for
   * the browser to have actually PAINTED that content on screen, and
   * those are two different moments. This reader's own architecture
   * investigation (see openEpubReadSession()'s header comment) already
   * established that document.elementFromPoint() - not DOM/text
   * presence alone - is the only reliable signal for "is this content
   * actually rendered", since a real customer-reported blank-page bug
   * previously reproduced with the DOM/text fully present the whole
   * time. Walks every real (non-whitespace) text node's own laid-out
   * position via Range.getClientRects() rather than one fixed
   * coordinate, so a chapter that starts with a wide top margin or
   * empty heading space can't produce a false "not painted yet" read.
   * Resolves true the moment ANY real text position hit-tests to a
   * real element; resolves false only once EPUB_CHAPTER_PAINT_TIMEOUT_MS
   * has genuinely elapsed with nothing ever confirmed.
   */
  function waitForEpubChapterPaint() {
    return new Promise((resolve) => {
      const deadline = Date.now() + EPUB_CHAPTER_PAINT_TIMEOUT_MS;
      const check = () => {
        const iframe = canvasWrap.querySelector('iframe');
        const doc = iframe && iframe.contentDocument;
        const body = doc && doc.body;
        if (doc && body) {
          const walker = doc.createTreeWalker(body, NodeFilter.SHOW_TEXT, {
            acceptNode(node) {
              return node.textContent.trim().length > 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
            },
          });
          const range = doc.createRange();
          let node = walker.nextNode();
          while (node) {
            range.selectNodeContents(node);
            for (const rect of range.getClientRects()) {
              if (rect.width <= 0 || rect.height <= 0) continue;
              const el = doc.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
              if (el && el !== doc.documentElement && el !== body) {
                resolve(true);
                return;
              }
            }
            node = walker.nextNode();
          }
        }
        if (Date.now() >= deadline) {
          resolve(false);
          return;
        }
        setTimeout(check, EPUB_CHAPTER_PAINT_POLL_MS);
      };
      check();
    });
  }

  /**
   * Turns a Next/Prev press into "page" navigation for the
   * 'scrolled-doc' flow (see openEpubReadSession()'s own header comment
   * on that flow choice) — a flow with no inherent page concept of its
   * own; epub.js's next()/prev() jump a whole SECTION at a time under
   * it, which is correct chapter-boundary behavior but too coarse to
   * be this reader's only Next/Prev granularity. Only ever touches the
   * DOM through epub.js's own public APIs — manager.scrollBy() for the
   * within-chapter case (the exact same method epub.js's own internal
   * next()/prev() call for its paginated-vertical mode; confirmed in
   * the vendored source), epubRendition.next()/prev() for genuine
   * chapter transitions. Never a raw scrollTop/scrollLeft assignment,
   * a forced reflow, a resize, or any of the other techniques this
   * phase's investigation tried and rejected for the old flow.
   *
   * `direction` is 1 for Next, -1 for Prev. Boundary detection reads
   * the manager's own live container (`epubRendition.manager.container`)
   * rather than re-querying `.epub-container` from this file's own DOM
   * lookup, so this can never target a stale/duplicate container (see
   * cleanupDuplicateEpubContainers()'s own header comment for why more
   * than one can transiently exist).
   */
  async function epubAdvancePage(direction) {
    const manager = epubRendition && epubRendition.manager;
    const container = manager && manager.container;
    if (!container) return;
    const atEdge =
      direction > 0
        ? container.scrollTop + container.clientHeight >= container.scrollHeight - 1
        : container.scrollTop <= 1;
    if (atEdge) {
      await (direction > 0 ? epubRendition.next() : epubRendition.prev());
      // See waitForEpubChapterPaint()'s own header comment for exactly
      // why this is needed on top of next()/prev()'s own promise, and
      // why it's a bounded, condition-checked wait rather than a
      // fixed-duration delay. A false result throws (never a silent
      // no-op) so queueEpubOperation()'s existing catch() surfaces the
      // existing render-error/Retry UI, exactly like any other genuine
      // navigation failure.
      const painted = await waitForEpubChapterPaint();
      if (!painted) throw new Error('EPUB chapter content did not become visible after navigation');
      return;
    }
    const amount = container.clientHeight * EPUB_PAGE_SCROLL_OVERLAP * direction;
    const maxScrollTop = container.scrollHeight - container.clientHeight;
    const targetScrollTop = Math.min(Math.max(container.scrollTop + amount, 0), maxScrollTop);
    manager.scrollBy(0, targetScrollTop - container.scrollTop, false);
  }

  function wireEpubControls() {
    wireTurnButtons();
    paintEpubSize();
    zoomOutBtn.addEventListener('click', () => setEpubFontSize(room.prefs.size - 1));
    zoomInBtn.addEventListener('click', () => setEpubFontSize(room.prefs.size + 1));
    tocTriggerBtn.hidden = false;
    searchTriggerBtn.hidden = false;
    restartBtn.addEventListener('click', () => {
      room.closeSheet();
      queueEpubOperation(() => epubRendition.display());
    });

    window.addEventListener('pagehide', flushEpubProgressOnUnload);

    if (epubRenderRetryBtn) {
      epubRenderRetryBtn.addEventListener('click', () => {
        queueEpubOperation(() => epubRendition.display(lastKnownGoodCfi || undefined));
      });
    }

    // EPUB citations carry a real cfi (see backend/services/libraryKnowledge/epubExtractor.ts);
    // the PDF side listens for the same event with a page number.
    document.addEventListener('library-ai-panel:go-to-page', (event) => {
      if (event.detail.cfi) queueEpubOperation(() => epubRendition.display(event.detail.cfi));
    });

    wireBookmarkControls(
      () => {
        const at = epubRendition && epubRendition.location;
        const cfi = at && at.start && at.start.cfi;
        if (!cfi) return null;
        return { format: 'EPUB', cfi, label: epubChapterNames[at.start.index] || null };
      },
      (bookmark) => {
        if (bookmark.cfi) queueEpubOperation(() => epubRendition.display(bookmark.cfi));
      }
    );
  }

  function wireTurnButtons() {
    prevBtn.addEventListener('click', () => room.turn(-1, { keepBars: true }));
    nextBtn.addEventListener('click', () => room.turn(1, { keepBars: true }));
  }

  function wireDrawers(search) {
    tocTriggerBtn.addEventListener('click', () => openReaderDrawer(tocPanel));
    tocCloseBtn.addEventListener('click', closeReaderDrawers);
    searchTriggerBtn.addEventListener('click', () => {
      openReaderDrawer(searchPanel);
      searchInputEl.focus({ preventScroll: true });
    });
    searchCloseBtn.addEventListener('click', closeReaderDrawers);
    drawerBackdropEl.addEventListener('click', closeReaderDrawers);
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && (!tocPanel.hidden || !searchPanel.hidden || !bookmarksPanel.hidden)) closeReaderDrawers();
    });
    searchFormEl.addEventListener('submit', (event) => {
      event.preventDefault();
      if (search) search(searchInputEl.value);
    });
  }

  /**
   * Phase 9C.5 — TOC and search share one drawer treatment (see
   * css/components.css's .reader-drawer); only one is ever open at a
   * time.
   *
   * Drawer auto-close fix — real, pre-existing bug (present since
   * a038e5b, well before this fix): openReaderDrawer() calls
   * closeReaderDrawers() first, to close whichever OTHER drawer might
   * already be open. But closeReaderDrawers() unconditionally scheduled
   * a 220ms-delayed `hidden = true` on ALL panels regardless of what
   * happened next - so that stale timeout fired 220ms after every
   * single open, hiding the drawer that had just been opened. Confirmed
   * directly: a drawer was genuinely visible at 100ms and force-hidden
   * by 300-400ms, every time, for both TOC and Search independently.
   *
   * The fix is in closeReaderDrawers()'s own timeout callback, not
   * here: it now only hides a panel that is STILL actually meant to be
   * closed at the moment the timeout fires (i.e. still lacks
   * `reader-drawer--open`) — never one a later openReaderDrawer() call
   * already reopened (and re-added `--open` to) in the meantime. This
   * is deliberately not "cancel the timer on open": doing that would
   * leave whichever drawer was open a moment ago with `hidden` never
   * set back to `true` when switching straight from one drawer to
   * another (e.g. TOC → Search) — invisible via the CSS transform, but
   * still present in the tab order/accessibility tree, a real if subtle
   * regression this design avoids. The 220ms delay itself is
   * unchanged - it still exists purely so the close transition
   * (`--open` class removal) has time to finish playing before the
   * panel leaves the accessibility tree.
   */
  function openReaderDrawer(panel) {
    closeReaderDrawers();
    panel.hidden = false;
    drawerBackdropEl.hidden = false;
    requestAnimationFrame(() => {
      panel.classList.add('reader-drawer--open');
      drawerBackdropEl.classList.add('reader-drawer-backdrop--visible');
    });
  }
  function closeReaderDrawers() {
    tocPanel.classList.remove('reader-drawer--open');
    searchPanel.classList.remove('reader-drawer--open');
    bookmarksPanel.classList.remove('reader-drawer--open');
    drawerBackdropEl.classList.remove('reader-drawer-backdrop--visible');
    if (drawerHideTimer) clearTimeout(drawerHideTimer);
    drawerHideTimer = setTimeout(() => {
      if (!tocPanel.classList.contains('reader-drawer--open')) tocPanel.hidden = true;
      if (!searchPanel.classList.contains('reader-drawer--open')) searchPanel.hidden = true;
      if (!bookmarksPanel.classList.contains('reader-drawer--open')) bookmarksPanel.hidden = true;
      if (!drawerBackdropEl.classList.contains('reader-drawer-backdrop--visible')) drawerBackdropEl.hidden = true;
      drawerHideTimer = null;
    }, 220);
  }


  function wireBookmarkControls(getPosition, goTo) {
    bookmarkAddBtn.hidden = false;
    bookmarksTriggerBtn.hidden = false;

    const findHere = () => {
      const here = getPosition();
      return here && savedBookmarks.find((b) => (here.format === 'PDF' ? b.pageNumber === here.pageNumber : b.cfi === here.cfi));
    };
    const showSaved = () => {
      const saved = Boolean(findHere());
      bookmarkAddBtn.classList.toggle('rr-icon--saved', saved);
      bookmarkAddBtn.setAttribute('aria-pressed', String(saved));
    };
    paintBookmarkButton = showSaved;
    fetchBookmarks().then(showSaved);
    document.addEventListener('library-reader:page-changed', showSaved);

    bookmarkAddBtn.addEventListener('click', async () => {
      const position = getPosition();
      if (!position) return;
      bookmarkAddBtn.disabled = true;
      const existing = findHere();
      if (existing) {
        try {
          await removeBookmark(existing);
          room.toast('Bookmark removed.');
        } catch {
          room.toast('The bookmark was not removed. Please try again.');
        } finally {
          bookmarkAddBtn.disabled = false;
        }
        return;
      }
      try {
        await window.CustomerDashboard.customerFetch(`/api/customer/purchases/${encodeURIComponent(currentReference)}/bookmarks`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ assetId: currentAssetId, ...position }),
        });
        await fetchBookmarks();
        showSaved();
        room.toast('Bookmark saved.');
        if (window.RobayerAnalytics) window.RobayerAnalytics.trackLibraryEvent('library-bookmark-added', currentProductSlug);
      } catch {
        room.toast('The bookmark was not saved. Please try again.');
      } finally {
        bookmarkAddBtn.disabled = false;
      }
    });

    bookmarksTriggerBtn.addEventListener('click', () => {
      openReaderDrawer(bookmarksPanel);
      loadBookmarksList(goTo);
    });
    bookmarksCloseBtn.addEventListener('click', closeReaderDrawers);
  }

  /* What is bookmarked in this book, so the button can show it and a second
     tap removes the bookmark instead of saving the same page twice. */
  let savedBookmarks = [];
  let paintBookmarkButton = () => {};

  async function fetchBookmarks() {
    try {
      const result = await window.CustomerDashboard.customerFetch(
        `/api/customer/purchases/${encodeURIComponent(currentReference)}/bookmarks?assetId=${encodeURIComponent(currentAssetId)}`
      );
      savedBookmarks = result.bookmarks || [];
    } catch {
      // Not worth interrupting reading for; the list simply shows what is known.
    }
    return savedBookmarks;
  }

  async function removeBookmark(bookmark) {
    await window.CustomerDashboard.customerFetch(`/api/customer/bookmarks/${encodeURIComponent(bookmark.id)}`, { method: 'DELETE' });
    savedBookmarks = savedBookmarks.filter((b) => b.id !== bookmark.id);
    paintBookmarkButton();
  }

  async function loadBookmarksList(goTo) {
    bookmarksListEl.innerHTML = '';
    bookmarksEmptyEl.hidden = true;
    const bookmarks = await fetchBookmarks();
    paintBookmarkButton();

    if (bookmarks.length === 0) {
      bookmarksEmptyEl.hidden = false;
      return;
    }

    bookmarks.forEach((bookmark) => {
      const row = document.createElement('div');
      row.className = 'reader-bookmark-item';

      const goBtn = document.createElement('button');
      goBtn.type = 'button';
      goBtn.className = 'reader-bookmark-item__go';
      const labelEl = document.createElement('span');
      labelEl.className = 'reader-bookmark-item__label';
      labelEl.textContent = bookmark.label || (bookmark.format === 'PDF' ? `Page ${bookmark.pageNumber}` : 'Saved position');
      const metaEl = document.createElement('span');
      metaEl.className = 'reader-bookmark-item__meta';
      const savedDate = new Date(bookmark.createdAt);
      metaEl.textContent = Number.isNaN(savedDate.getTime()) ? '' : `Saved ${savedDate.toLocaleDateString()}`;
      goBtn.appendChild(labelEl);
      goBtn.appendChild(metaEl);
      goBtn.addEventListener('click', () => {
        closeReaderDrawers();
        goTo(bookmark);
      });

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'reader-bookmark-item__delete';
      deleteBtn.setAttribute('aria-label', 'Remove this bookmark');
      deleteBtn.textContent = '×';
      deleteBtn.addEventListener('click', async () => {
        deleteBtn.disabled = true;
        try {
          await removeBookmark(bookmark);
          row.remove();
          if (!bookmarksListEl.children.length) bookmarksEmptyEl.hidden = false;
        } catch {
          deleteBtn.disabled = false;
        }
      });

      row.appendChild(goBtn);
      row.appendChild(deleteBtn);
      bookmarksListEl.appendChild(row);
    });
  }

  /**
   * Phase 9C.5 — a parent-only heading (a <span>, not an <a>, in this
   * project's own real book's nav.xhtml - confirmed real, not
   * hypothetical, in the Phase 9C.1 spike) has no href to navigate
   * to. Rendered as inert heading text; only entries epub.js's own
   * navigation actually resolved a real href for become clickable, so
   * `rendition.display()` is never called with a fabricated target.
   */
  /**
   * `onSelect`, added for the controlled EPUB reader (Controlled Library
   * Library): defaults to the pre-existing epub.js navigation
   * (`epubRendition.display()`) when omitted, so every existing legacy
   * caller is completely unaffected. The controlled path passes its own
   * chapter-index navigation instead - epubRendition does not exist in
   * that path at all, so reusing the old default there would either
   * throw or silently fail.
   */
  function renderTocItems(items, container, onSelect) {
    const select = onSelect || ((href) => queueEpubOperation(() => epubRendition.display(href)));
    const list = document.createElement('ul');
    list.className = container === tocListEl ? 'reader-toc__list' : 'reader-toc__sublist';
    items.forEach((item) => {
      const li = document.createElement('li');
      if (item.href) {
        const link = document.createElement('button');
        link.type = 'button';
        link.className = 'reader-toc__link';
        link.dataset.href = item.href;
        link.textContent = item.label.trim();
        link.addEventListener('click', () => {
          closeReaderDrawers();
          select(item.href);
        });
        li.appendChild(link);
      } else {
        const heading = document.createElement('span');
        heading.className = 'reader-toc__heading';
        heading.textContent = item.label.trim();
        li.appendChild(heading);
      }
      if (item.subitems && item.subitems.length) renderTocItems(item.subitems, li, onSelect);
      list.appendChild(li);
    });
    container.appendChild(list);
  }

  function highlightActiveTocEntry(href) {
    tocListEl.querySelectorAll('.reader-toc__link').forEach((link) => {
      link.classList.toggle('reader-toc__link--active', link.dataset.href === href);
    });
  }

  /**
   * Phase 9C.10 — real, confirmed bug: this vendored epub.js build can
   * end up with TWO `.epub-container` elements inside the same host
   * (`canvasWrap`) after `renderTo()`/`display()` — one genuinely
   * empty-looking (its iframe present, its chapter text already
   * loaded into `contentDocument`, but collapsed to `height: 0`
   * because it was laid out before `.reader-canvas-wrap--epub` gave
   * the host a definite height) and, appended after it, a second one
   * that IS correctly sized and is the one `epubRendition.manager`
   * itself actually tracks going forward. `canvasWrap.querySelector('iframe')`-
   * style DOM lookups (and a real visitor's eyes) find the first,
   * stale one - reproduced directly, isolated from every other part
   * of this file, by inspecting `.epub-container` elements one at a
   * time. Removing every `.epub-container` except the manager's own
   * current `stage.container` is a defensive cleanup that works
   * regardless of why the extra one appears (a future epub.js update
   * that stops duplicating it makes this a no-op, not a break) -
   * called after every render, not just the first, since chapter
   * navigation can in principle hit the same path again.
   */
  function cleanupDuplicateEpubContainers() {
    if (!epubRendition || !epubRendition.manager || !epubRendition.manager.stage) return;
    const activeContainer = epubRendition.manager.stage.container;
    canvasWrap.querySelectorAll('.epub-container').forEach((el) => {
      if (el !== activeContainer) el.remove();
    });
  }

  /** Phase 9C.5 — fires on every chapter/page change; drives the progress indicator, TOC highlight, and debounced resume save all from the one epub.js event, rather than polling. */
  function handleEpubRelocated(location) {
    checkEpubPagePainted();
    const cfi = location && location.start && location.start.cfi;
    if (!cfi) return;
    lastKnownGoodCfi = cfi;
    hideEpubRenderError();
    // A real 'relocated' event only ever fires once epub.js has
    // genuinely displayed something - unambiguous, first-hand proof
    // the canvas is not actually stuck, regardless of what
    // queueEpubOperation()'s own promise bookkeeping currently thinks
    // is still in flight (confirmed live: a sufficiently pathological
    // epub.js-internal failure can leave that bookkeeping believing an
    // operation never finished even after a LATER call has already
    // succeeded and genuinely relocated - trust this actual lifecycle
    // signal over that bookkeeping).
    canvasWrap.classList.remove('reader-canvas-wrap--slow');
    let roundedPct = null;
    if (epubLocationsGenerated) {
      const pct = epubBook.locations.percentageFromCfi(cfi);
      if (typeof pct === 'number' && !Number.isNaN(pct)) {
        roundedPct = Math.round(pct * 100);
      }
    }
    // epub.js's own authoritative "there is no more content past this
    // point" signal, from the SAME relocated event — takes precedence
    // over percentageFromCfi()'s location-bucket math, which divides
    // the book into a fixed number of roughly-equal chunks (as few as
    // a few dozen for a short book) and can therefore report just
    // under 100% at the genuine end, never satisfying
    // libraryProgressService.ts's deriveStatus() `percentComplete >=
    // 100` threshold no matter how many times the reader re-confirms
    // the same position - the exact cause of a finished EPUB getting
    // stuck at 99% and never reaching the library's Completed status.
    if (location.atEnd) roundedPct = 100;
    reportEpubPosition(location, roundedPct);
    paintBookmarkButton();
    if (location.start.href) {
      highlightActiveTocEntry(location.start.href);
      // Digital Library 2.0 Phase H — the one new event this phase adds
      // (the audit found EPUB had no per-chapter equivalent of the
      // existing PDF-only 'library-reader:page-changed'). Fires only
      // when the spine item itself actually changes, not on every
      // scroll/page-turn relocation within the same chapter — mirrors
      // the real href convention library_bookmarks.cfi and
      // library_knowledge_chunks.cfi already use (a real spine href,
      // never a byte-precise CFI).
      if (location.start.href !== lastDispatchedEpubHref) {
        lastDispatchedEpubHref = location.start.href;
        document.dispatchEvent(new CustomEvent('library-reader:section-changed', { detail: { href: location.start.href } }));
      }
    }
    scheduleEpubProgressSave(cfi, location.atEnd ? 100 : undefined);
  }

  /* Measuring the whole book takes a few seconds on a phone, so the result is
     kept on the device. The file's size is part of the key: a corrected
     edition of the book is measured afresh. */
  function ensureEpubLocationsGenerated() {
    if (epubLocationsGenerated || !epubBook) return;
    const key = `robayer_epub_measure_${currentAssetId}_${epubFileBytes}`;
    const done = () => {
      epubLocationsGenerated = true;
      const loc = epubRendition.currentLocation();
      if (loc && loc.start && loc.start.cfi) handleEpubRelocated(loc);
    };
    try {
      const saved = localStorage.getItem(key);
      if (saved) {
        epubBook.locations.load(saved);
        if (epubBook.locations.length() > 0) {
          done();
          return;
        }
      }
    } catch {
      // Unreadable copy: measure again below.
    }
    epubBook.locations
      .generate(EPUB_LOCATIONS_COUNT)
      .then(() => {
        try {
          localStorage.setItem(key, epubBook.locations.save());
        } catch {
          // Storage full or blocked: it is simply measured again next time.
        }
        done();
      })
      .catch(() => {
        // The percentage and slider stay hidden; reading is unaffected.
      });
  }

  function setEpubFontSize(index) {
    room.setPref('size', Math.min(EPUB_FONT_SIZE_STEPS.length - 1, Math.max(0, index)));
    paintEpubSize();
  }

  function paintEpubSize() {
    const index = Math.min(EPUB_FONT_SIZE_STEPS.length - 1, room.prefs.size);
    sizeLabelEl.textContent = `Size ${index + 1} of ${EPUB_FONT_SIZE_STEPS.length}`;
    zoomOutBtn.disabled = index <= 0;
    zoomInBtn.disabled = index >= EPUB_FONT_SIZE_STEPS.length - 1;
  }

  /**
   * Digital Library 2.0 — real, server-persisted EPUB progress,
   * closing the gap Phase 9C.5 deliberately deferred (resume did not
   * survive a different device/browser the way PDF's already did).
   * Reuses the exact same /api/customer/purchases/:reference/progress
   * endpoint PDF writes to (backend/services/customer/
   * libraryProgressService.ts now accepts either {currentPage,
   * totalPages} or {cfi, percentComplete}, never both) - not a second,
   * parallel progress system. localStorage remains as an instant,
   * offline-friendly cache (read first, before the network reply can
   * arrive) but the server value is authoritative once it does,
   * matching PDF's own posture exactly.
   */
  function epubProgressKey(assetId) {
    return `robayer_epub_progress_${assetId}`;
  }
  /** Mirrors handleEpubRelocated()'s own percentage computation - 0 before locations finish generating, never a fabricated value. */
  function computeEpubPercent(cfi) {
    if (!epubLocationsGenerated || !epubBook) return 0;
    const pct = epubBook.locations.percentageFromCfi(cfi);
    return typeof pct === 'number' && !Number.isNaN(pct) ? Math.round(pct * 100) : 0;
  }
  /**
   * `explicitPercent` — Phase 5 fix (Priority D audit finding): the
   * controlled, chapter-scoped EPUB path (renderControlledEpubChapter())
   * never loads a real epub.js `Book`, so `computeEpubPercent()`'s own
   * `epubBook.locations.percentageFromCfi()` call was silently
   * unreachable for it (`epubLocationsGenerated`/`epubBook` are only
   * ever set by the LEGACY epub.js init path) - every controlled-reader
   * EPUB progress write was landing as a hardcoded 0%, which
   * deriveStatus() (libraryProgressService.ts) then reported as
   * `not_started` regardless of how much of the book had actually been
   * read. Passing the real, already-computed chapter-index percentage
   * (see renderControlledEpubChapter()'s own setStatus() call) lets
   * the controlled path report a genuine percentage without needing
   * epub.js's locations index at all; omitting it (the legacy path)
   * preserves the exact previous computeEpubPercent(cfi) behavior.
   */
  function scheduleEpubProgressSave(cfi, explicitPercent) {
    if (epubCfiSaveTimer) clearTimeout(epubCfiSaveTimer);
    epubCfiSaveTimer = setTimeout(() => saveEpubProgress(cfi, explicitPercent), PROGRESS_WRITE_DEBOUNCE_MS);
  }
  /** A failed write (local or server) is swallowed on purpose - see writeProgress()'s own header comment; reading must never stop, error, or hesitate because a progress save didn't go through. */
  async function saveEpubProgress(cfi, explicitPercent) {
    const percentComplete = typeof explicitPercent === 'number' ? explicitPercent : computeEpubPercent(cfi);
    try {
      localStorage.setItem(epubProgressKey(currentAssetId), JSON.stringify({ cfi, updatedAt: Date.now() }));
    } catch {
      // non-fatal
    }
    try {
      await window.CustomerDashboard.customerFetch(`/api/customer/purchases/${encodeURIComponent(currentReference)}/progress`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assetId: currentAssetId, cfi, percentComplete }),
      });
    } catch {
      // non-fatal
    }
  }
  /**
   * Guarantees the LATEST CFI is saved even if the debounce timer from
   * the most recent relocation hasn't fired yet when the customer
   * navigates away - the exact same reasoning as flushProgressOnUnload()
   * (PDF's equivalent), including why this bypasses customerFetch()
   * for a manual `keepalive` request instead of calling the async
   * saveEpubProgress() above (which customerFetch() itself cannot
   * outlive a navigating-away page for).
   */
  function flushEpubProgressOnUnload() {
    if (!epubRendition) return;
    if (epubCfiSaveTimer) clearTimeout(epubCfiSaveTimer);
    const loc = epubRendition.currentLocation();
    const cfi = loc && loc.start && loc.start.cfi;
    if (!cfi) return;
    try {
      localStorage.setItem(epubProgressKey(currentAssetId), JSON.stringify({ cfi, updatedAt: Date.now() }));
    } catch {
      // non-fatal
    }
    const csrf = window.CustomerDashboard.getCsrfToken();
    const headers = { 'Content-Type': 'application/json' };
    if (csrf) headers['X-Customer-CSRF-Token'] = csrf;
    // Same atEnd override as handleEpubRelocated() - a customer who
    // reaches the genuine end of the book and immediately closes the
    // tab must not have that completion lost to computeEpubPercent()'s
    // own location-bucket rounding.
    fetch(`/api/customer/purchases/${encodeURIComponent(currentReference)}/progress`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ assetId: currentAssetId, cfi, percentComplete: loc.atEnd ? 100 : computeEpubPercent(cfi) }),
      keepalive: true,
    }).catch(() => {});
  }
  /** Server progress wins when present (the real, cross-device source of truth); the local cache is a fallback for an offline/failed request, not a competing source - matches "server-derived, never trusted verbatim from a second source" elsewhere in this file. */
  async function loadEpubProgress(reference, assetId) {
    try {
      const result = await window.CustomerDashboard.customerFetch(
        `/api/customer/purchases/${encodeURIComponent(reference)}/progress?assetId=${encodeURIComponent(assetId)}`
      );
      if (result.progress && result.progress.format === 'EPUB' && result.progress.cfi) return result.progress.cfi;
    } catch {
      // fall through to the local cache below
    }
    try {
      const raw = localStorage.getItem(epubProgressKey(assetId));
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return typeof parsed.cfi === 'string' ? parsed.cfi : null;
    } catch {
      return null;
    }
  }
  function clearEpubProgress(assetId) {
    try {
      localStorage.removeItem(epubProgressKey(assetId));
    } catch {
      // non-fatal
    }
  }

  async function runEpubSearch(query) {
    const trimmed = query.trim();
    if (searching || !trimmed || !epubBook) return;
    searching = true;
    searchStatusEl.textContent = 'Searching…';
    searchResultsEl.innerHTML = '';
    const results = [];
    try {
      for (const item of epubBook.spine.spineItems) {
        await item.load(epubBook.load.bind(epubBook));
        item.find(trimmed).forEach((match) => {
          results.push({
            where: epubChapterNames[item.index] || '',
            excerpt: match.excerpt,
            open: () => queueEpubOperation(() => epubRendition.display(match.cfi)),
          });
        });
        item.unload();
      }
    } catch {
      // Partial results are still worth showing.
    }
    searching = false;
    renderSearchResults(results, trimmed);
  }

  /* Page text is read once per visit; the first search of a long PDF takes a
     moment, later ones are immediate. */
  const pdfPageText = new Map();
  async function runPdfSearch(query) {
    const trimmed = query.trim();
    if (searching || !trimmed || !pdfDoc) return;
    searching = true;
    searchStatusEl.textContent = 'Searching…';
    searchResultsEl.innerHTML = '';
    const results = [];
    const needle = trimmed.toLowerCase();
    try {
      for (let page = 1; page <= pdfDoc.numPages && results.length < 200; page += 1) {
        if (!pdfPageText.has(page)) {
          const content = await (await pdfDoc.getPage(page)).getTextContent();
          pdfPageText.set(page, content.items.map((item) => item.str + (item.hasEOL ? ' ' : '')).join('').replace(/\s+/g, ' '));
        }
        const text = pdfPageText.get(page);
        const at = text.toLowerCase().indexOf(needle);
        if (at === -1) continue;
        const from = Math.max(0, at - 60);
        const to = Math.min(text.length, at + needle.length + 80);
        results.push({
          where: `Page ${page}`,
          excerpt: `${from > 0 ? '…' : ''}${text.slice(from, to).trim()}${to < text.length ? '…' : ''}`,
          open: () => goToPage(page),
        });
      }
    } catch {
      // Partial results are still worth showing.
    }
    searching = false;
    renderSearchResults(results, trimmed);
  }

  function renderSearchResults(results, query) {
    searchResultsEl.innerHTML = '';
    if (!results.length) {
      searchStatusEl.textContent = `Nothing found for "${query}".`;
      return;
    }
    searchStatusEl.textContent = `Found in ${results.length} ${results.length === 1 ? 'place' : 'places'}.`;
    results.forEach((result) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'reader-search-result';
      if (result.where) {
        const where = document.createElement('strong');
        where.className = 'rr-found__where';
        where.textContent = result.where;
        btn.appendChild(where);
      }
      btn.appendChild(document.createTextNode(result.excerpt));
      btn.addEventListener('click', () => {
        closeReaderDrawers();
        result.open();
      });
      searchResultsEl.appendChild(btn);
    });
  }

  function wireControls() {
    wireTurnButtons();
    zoomInBtn.addEventListener('click', () => { if (scale !== null) setScale(scale + lastFitScale * 0.25); });
    zoomOutBtn.addEventListener('click', () => { if (scale !== null) setScale(scale - lastFitScale * 0.25); });
    restartBtn.addEventListener('click', () => {
      room.closeSheet();
      goToPage(1);
    });

    // Citations in the AI Reading Assistant jump here without either file
    // needing to know how the other works.
    document.addEventListener('library-ai-panel:go-to-page', (event) => goToPage(event.detail.pageNumber));

    // Turning the phone should re-fit the page; an address bar sliding away
    // (height only) should not undo the reader's zoom.
    let lastWidth = canvasWrap.clientWidth;
    window.addEventListener('resize', () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (canvasWrap.clientWidth === lastWidth) return;
        lastWidth = canvasWrap.clientWidth;
        refitAndRerender();
      }, RESIZE_DEBOUNCE_MS);
    });

    wireBookmarkControls(
      () => ({ format: 'PDF', pageNumber: currentPage, label: `Page ${currentPage}` }),
      (bookmark) => goToPage(bookmark.pageNumber)
    );
    wireDrawers(pdfDoc.controlled ? null : runPdfSearch);
    searchTriggerBtn.hidden = Boolean(pdfDoc.controlled);

    const step = (direction) => {
      const target = currentPage + direction;
      if (target < 1) return false;
      if (target > pdfDoc.numPages) {
        announceEnd();
        return false;
      }
      return goToPage(target);
    };
    room.attach({
      kind: 'pdf',
      next: () => step(1),
      prev: () => step(-1),
      seek: (fraction) => goToPage(1 + Math.round(fraction * (pdfDoc.numPages - 1))),
      describe: (fraction) => `Page ${1 + Math.round(fraction * (pdfDoc.numPages - 1))} of ${pdfDoc.numPages}`,
      isZoomed,
      doubleTap: (x, y) => zoomAround(isZoomed() ? lastFitScale : lastFitScale * 2, x, y),
      pinch: (ratio, finished, x, y) => {
        if (!finished) {
          if (x !== undefined) pinchPoint = { x, y };
          canvas.style.transform = `scale(${Math.min(4, Math.max(0.6, ratio))})`;
          return;
        }
        zoomAround(scale * ratio, pinchPoint.x, pinchPoint.y).then(() => { canvas.style.transform = ''; });
      },
    });
  }

  let pinchPoint = { x: 0, y: 0 };
  function isZoomed() {
    return lastFitScale !== null && scale > lastFitScale * 1.02;
  }

  /* Zooms and keeps the touched spot under the finger. */
  async function zoomAround(next, x, y) {
    const before = canvas.getBoundingClientRect();
    const fx = (x - before.left) / before.width;
    const fy = (y - before.top) / before.height;
    await setScale(next);
    const after = canvas.getBoundingClientRect();
    canvasWrap.scrollLeft += after.left + fx * after.width - x;
    canvasWrap.scrollTop += after.top + fy * after.height - y;
  }

  async function goToPage(page) {
    if (!pdfDoc || page < 1 || page > pdfDoc.numPages) return false;
    const turned = page !== currentPage;
    currentPage = page;
    try {
      await renderPage(currentPage);
      if (turned) canvasWrap.scrollTop = 0;
      return true;
    } catch (error) {
      room.toast(error.message || 'This page could not be loaded. Please try again.');
      return false;
    }
  }

  /* Never smaller than the whole page, never larger than four times it. */
  async function setScale(next) {
    if (!pdfDoc || lastFitScale === null) return;
    scale = Math.min(lastFitScale * 4, Math.max(lastFitScale, next));
    try {
      await renderPage(currentPage);
    } catch (error) {
      room.toast(error.message || 'This page could not be loaded. Please try again.');
    }
  }

  function paintPdfSize() {
    sizeLabelEl.textContent = isZoomed() ? `${Math.round((scale / lastFitScale) * 100)}%` : 'Whole page';
    zoomOutBtn.disabled = !isZoomed();
    zoomInBtn.disabled = scale >= lastFitScale * 4;
    canvasWrap.classList.toggle('reader-canvas-wrap--zoomed', isZoomed());
  }

  /** Phase 9A — the CSS-pixel width actually available for the page to fill: clientWidth already includes padding, so it's subtracted back out. fitScaleFor() divides this into the width of the part of the page being shown. */
  function getWrapContentWidth() {
    const style = window.getComputedStyle(canvasWrap);
    const paddingX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    return Math.max(200, canvasWrap.clientWidth - paddingX);
  }


  /* The whole width of the page, capped on a computer so a line of text stays
     a comfortable length. A page never opens wider than the screen, so no line
     has to be dragged sideways. */
  function fitScaleFor(box) {
    return Math.min(getWrapContentWidth(), PDF_MAX_PAGE_WIDTH) / box.width;
  }

  /* Paper needs wide margins; a phone screen does not. On a phone the empty
     border is left out, so the words fill the screen and read about a third
     larger. The trim is the same for every page of the book, so the text
     never jumps about from one page to the next. Covers and other pages that
     run to the edge are shown whole. */
  const TRIM_BELOW_WIDTH = 700;
  const pageBoxes = new Map(); // page number -> { x, y, width, height } in page units
  let bookColumn = null;

  /* Where the ink is on a page, from a thumbnail of it. Null when the page is
     blank or its picture runs to the edge. */
  async function findInk(pageNumber) {
    const page = await pdfDoc.getPage(pageNumber);
    const full = page.getViewport({ scale: 1 });
    const ratio = 200 / full.width;
    const viewport = page.getViewport({ scale: ratio });
    const thumb = document.createElement('canvas');
    thumb.width = Math.round(viewport.width);
    thumb.height = Math.round(viewport.height);
    const context = thumb.getContext('2d', { willReadFrequently: true });
    context.fillStyle = '#FFFFFF';
    context.fillRect(0, 0, thumb.width, thumb.height);
    await page.render({ canvasContext: context, viewport }).promise;
    const { data, width, height } = context.getImageData(0, 0, thumb.width, thumb.height);
    let left = width, right = -1, top = height, bottom = -1;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const at = (y * width + x) * 4;
        if (data[at] > 244 && data[at + 1] > 244 && data[at + 2] > 244) continue;
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
    if (right < 0 || left <= 2 || right >= width - 3) return null;
    return { left: left / ratio, right: (right + 1) / ratio, top: top / ratio, bottom: (bottom + 1) / ratio };
  }

  async function findBookColumn() {
    const total = pdfDoc.numPages;
    // The controlled reader sends one page per request, so only this page is looked at there.
    const wanted = pdfDoc.controlled ? [] : [0.2, 0.35, 0.5, 0.65, 0.8].map((f) => Math.min(total, Math.max(1, Math.round(f * total))));
    const found = [];
    for (const n of new Set(wanted)) {
      const ink = await findInk(n);
      if (ink) found.push(ink);
    }
    if (found.length < 2) return null;
    const middle = (key) => found.map((f) => f[key]).sort((a, b) => a - b)[Math.floor(found.length / 2)];
    return { left: middle('left'), right: middle('right'), top: Math.min(...found.map((f) => f.top)), bottom: Math.max(...found.map((f) => f.bottom)) };
  }

  async function pageBox(pageNumber) {
    if (pageBoxes.has(pageNumber)) return pageBoxes.get(pageNumber);
    const page = await pdfDoc.getPage(pageNumber);
    const full = page.getViewport({ scale: 1 });
    let box = { x: 0, y: 0, width: full.width, height: full.height };
    if (canvasWrap.clientWidth < TRIM_BELOW_WIDTH) {
      try {
        if (bookColumn === null) bookColumn = (await findBookColumn()) || false;
        const ink = await findInk(pageNumber);
        if (ink) {
          const all = bookColumn ? [ink, bookColumn] : [ink];
          const pad = full.width * 0.035;
          const x = Math.max(0, Math.min(...all.map((b) => b.left)) - pad);
          const y = Math.max(0, Math.min(...all.map((b) => b.top)) - pad);
          const right = Math.min(full.width, Math.max(...all.map((b) => b.right)) + pad);
          const bottom = Math.min(full.height, Math.max(...all.map((b) => b.bottom)) + pad);
          // A page with one short line on it must not be blown up to fill the screen.
          const width = Math.max(right - x, full.width * 0.6);
          box = { x: Math.max(0, Math.min(x - (width - (right - x)) / 2, full.width - width)), y, width, height: bottom - y };
        }
      } catch {
        // The whole page is always a safe answer.
      }
    }
    pageBoxes.set(pageNumber, box);
    return box;
  }

  async function refitAndRerender() {
    if (!pdfDoc) return;
    try {
      scale = null;
      pageBoxes.clear();
      bookColumn = null;
      await renderPage(currentPage);
    } catch (error) {
      room.toast(error.message || 'This page could not be loaded. Please try again.');
    }
  }

  /**
   * Pages are drawn on a spare canvas and then shown in one step, so a turn
   * never flashes white. The pages either side are drawn ahead of time while
   * the reader is on this one, which is what makes the next turn instant.
   */
  const drawnPages = new Map(); // "page@zoom@width" -> canvas, oldest first
  let renderTicket = 0;

  async function drawPage(pageNumber, zoom) {
    const key = `${pageNumber}@${zoom.toFixed(4)}@${getWrapContentWidth()}`;
    if (drawnPages.has(key)) return drawnPages.get(key);
    const page = await pdfDoc.getPage(pageNumber);
    const box = await pageBox(pageNumber);
    const fit = fitScaleFor(box);
    const atScale = fit * zoom;
    const size = { width: box.width * atScale, height: box.height * atScale };
    // Phones refuse canvases past roughly 16 million pixels, so a deep zoom
    // gives up a little sharpness instead of going blank.
    const sharpness = Math.min(window.devicePixelRatio || 1, Math.sqrt(MAX_CANVAS_PIXELS / (size.width * size.height)));
    const viewport = page.getViewport({
      scale: atScale * sharpness,
      offsetX: -box.x * atScale * sharpness,
      offsetY: -box.y * atScale * sharpness,
    });
    const picture = document.createElement('canvas');
    picture.width = Math.floor(size.width * sharpness);
    picture.height = Math.floor(size.height * sharpness);
    await page.render({ canvasContext: picture.getContext('2d'), viewport }).promise;
    const drawn = { picture, width: size.width, height: size.height, fit, scale: atScale };
    drawnPages.set(key, drawn);
    while (drawnPages.size > MAX_DRAWN_PAGES) {
      const [oldest, old] = drawnPages.entries().next().value;
      old.picture.width = 0; // hands the memory back at once on iOS
      drawnPages.delete(oldest);
    }
    return drawn;
  }

  async function renderPage(pageNumber) {
    renderTicket += 1;
    const ticket = renderTicket;
    const zoom = scale === null || lastFitScale === null ? 1 : scale / lastFitScale;
    const drawn = await drawPage(pageNumber, zoom);
    if (ticket !== renderTicket) return; // the reader has already moved on
    lastFitScale = drawn.fit;
    scale = drawn.scale;

    canvas.width = drawn.picture.width;
    canvas.height = drawn.picture.height;
    canvas.style.width = `${drawn.width}px`;
    canvas.style.height = `${drawn.height}px`;
    canvas.toggleAttribute('data-cover', pageNumber === 1);
    canvas.getContext('2d').drawImage(drawn.picture, 0, 0);

    prevBtn.disabled = pageNumber <= 1;
    nextBtn.disabled = pageNumber >= pdfDoc.numPages;
    paintPdfSize();
    reportPdfPosition(pageNumber);
    scheduleProgressWrite(pageNumber, pdfDoc.numPages);
    document.dispatchEvent(new CustomEvent('library-reader:page-changed', { detail: { currentPage: pageNumber, totalPages: pdfDoc.numPages } }));

    // The controlled reader sends one page per request, so nothing is fetched ahead there.
    if (pdfDoc.controlled || isZoomed()) return;
    const ahead = [pageNumber + 1, pageNumber - 1].filter((n) => n >= 1 && n <= pdfDoc.numPages);
    (async () => {
      for (const n of ahead) {
        if (ticket !== renderTicket) return;
        await drawPage(n, 1);
      }
    })().catch(() => {
      // Drawing ahead is a courtesy; the real turn reports any real problem.
    });
  }

  /**
   * Debounced by design - a customer flipping through several pages in
   * quick succession should produce one write, not one per page. The
   * final page (completion) always writes immediately: it is the one
   * event worth confirming without delay, and it only ever fires once
   * per session (completionAlreadyReported guards a customer sitting on
   * the last page and re-triggering a render, e.g. via zoom).
   */
  function scheduleProgressWrite(pageNumber, totalPages) {
    if (progressWriteTimer) clearTimeout(progressWriteTimer);

    if (pageNumber >= totalPages) {
      if (!completionAlreadyReported) {
        completionAlreadyReported = true;
        writeProgress(pageNumber, totalPages);
      }
      return;
    }

    progressWriteTimer = setTimeout(() => writeProgress(pageNumber, totalPages), PROGRESS_WRITE_DEBOUNCE_MS);
  }

  /**
   * A failed write is swallowed on purpose - reading must never stop,
   * error, or even visibly hesitate because a progress save didn't go
   * through. The next successful page-change write simply supersedes
   * it; nothing about this being a background, best-effort operation
   * is shown to the customer.
   */
  async function writeProgress(currentPageValue, totalPagesValue) {
    try {
      await window.CustomerDashboard.customerFetch(`/api/customer/purchases/${encodeURIComponent(currentReference)}/progress`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assetId: currentAssetId, currentPage: currentPageValue, totalPages: totalPagesValue }),
      });
    } catch {
      // Silent by design - see this function's own header comment.
    }
  }

  /**
   * Guarantees the LATEST position is saved even if the debounce timer
   * from the most recent page change hasn't fired yet when the
   * customer navigates away. Unconditional (not gated on a pending
   * timer) - it's a cheap, idempotent safety net, and correctly
   * detecting "is there truly an unflushed change" isn't worth the
   * extra state for what is, at worst, one redundant write of the
   * already-current page. `keepalive` lets the request outlive the
   * page; a plain customerFetch() call would be aborted by navigation
   * before it completes. CSRF header attached manually - customerFetch()
   * doesn't support `keepalive`, so this bypasses it for this one call
   * while keeping the same header convention dashboard-auth.js uses.
   */
  function flushProgressOnUnload() {
    if (!pdfDoc) return;
    if (progressWriteTimer) clearTimeout(progressWriteTimer);
    const csrf = window.CustomerDashboard.getCsrfToken();
    const headers = { 'Content-Type': 'application/json' };
    if (csrf) headers['X-Customer-CSRF-Token'] = csrf;
    fetch(`/api/customer/purchases/${encodeURIComponent(currentReference)}/progress`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ assetId: currentAssetId, currentPage, totalPages: pdfDoc.numPages }),
      keepalive: true,
    }).catch(() => {});
  }

  function showError(message) {
    room.leave();
    root.hidden = true;
    loadingEl.hidden = true;
    errorEl.hidden = false;
    errorEl.textContent = message || 'Something went wrong. Please refresh and try again.';
  }
}

document.addEventListener('partials:loaded', initLibraryReader);
document.addEventListener('DOMContentLoaded', initLibraryReader);
