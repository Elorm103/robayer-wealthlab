/**
 * Robayer WealthLab: My Library Component — Digital Library
 * Modernization (Phase 5), building on Version 3.5.4's "premium
 * digital bookshelf" foundation. Drives dashboard/index.html.
 *
 * New in this pass, per the approved Phase 1-4 report: a warm welcome
 * header (using only real, session-derived data — no invented name,
 * since no display name is ever collected anywhere in this codebase's
 * signup flow, confirmed during the audit), topic-based grouping using
 * the real products.topic taxonomy (now returned by
 * GET /api/customer/purchases), client-side search and sort, a
 * proactive downloads-used/remaining line per asset, and a redesigned
 * discovery empty state. Recommendations ("Continue your learning")
 * are a separate, independent component — see library-recommendations.js
 * — matching this codebase's established one-script-per-section
 * convention (js/components/admin/admin-live-activity.js et al.).
 *
 * Waits for `dashboard:ready` (dashboard-shell.js's own confirmation
 * that a valid session exists) before fetching anything, so this
 * component never needs its own 401-handling branch.
 *
 * The Download/Read actions reuse `POST /api/purchases/:reference/downloads`
 * -> `GET /api/download/:token` exactly as before — the same one
 * download mechanism, not a second one. Download-limit messaging is
 * shared via js/components/ownership-helpers.js's describeDownloadState().
 */

const TOPIC_LABELS = {
  investing: 'Investing',
  'personal-finance': 'Personal Finance',
  budgeting: 'Budgeting',
  business: 'Business',
  mindset: 'Mindset',
};
const TOPIC_ORDER = ['investing', 'personal-finance', 'budgeting', 'business', 'mindset'];

const TOPIC_SHELVES_FROM = 12;
const TOOLS_FROM = 5;

function initLibraryList() {
  const root = document.querySelector('[data-library-root]');
  if (!root || root.hasAttribute('data-bound')) return;
  root.setAttribute('data-bound', 'true');

  const loadingEl = document.querySelector('[data-library-loading]');
  const listEl = root.querySelector('[data-library-list]');
  const emptyEl = document.querySelector('[data-library-empty]');
  const errorEl = document.querySelector('[data-library-error]');
  const welcomeHeaderEl = document.querySelector('[data-library-welcome-header]');
  const welcomeSubEl = document.querySelector('[data-library-welcome-sub]');
  const toolbarEl = document.querySelector('[data-library-toolbar]');
  const searchInput = document.querySelector('[data-library-search]');
  const sortSelect = document.querySelector('[data-library-sort]');
  const downloadInfoPanel = document.querySelector('[data-download-info-panel]');
  const filterTabsEl = document.querySelector('[data-library-filter-tabs]');

  let allPurchases = [];
  let reviewedSlugs = new Set();
  /** Digital Library Phase 7B — keyed `${purchaseReference}:${assetId}`, populated in load(). Absent entries render no progress line at all, never a fabricated "not started" badge. */
  let progressByKey = new Map();
  /** Digital Library Phase F — 'all' | 'reading' | 'completed' | 'bookmarks'. */
  let activeFilter = 'all';
  /** Lazy-loaded only the first time the Bookmarks tab is actually opened — never fetched for a customer who never looks at it. `null` means "not yet loaded," `[]` means "loaded, genuinely none." */
  let allBookmarks = null;

  document.addEventListener('dashboard:ready', load, { once: true });

  async function load() {
    let result;
    try {
      // Phase J.2.3 — reuses the one shared, page-wide fetch of this
      // endpoint (see library-data.js) instead of issuing its own.
      result = await window.LibraryData.getPurchases();
    } catch (error) {
      showError(error.message);
      return;
    }

    loadingEl.hidden = true;

    if (result.purchases.length === 0) {
      renderEmptyState();
      return;
    }

    allPurchases = result.purchases;

    // Phase J.2.3 — reviews and progress are two genuinely independent
    // reads (neither depends on the other's result), previously awaited
    // one after the other for no reason. Promise.allSettled runs them
    // together and lets either fail on its own without blocking or
    // aborting the other, preserving each original try/catch's non-fatal
    // behavior exactly.
    const [reviewsOutcome, progressOutcome] = await Promise.allSettled([
      window.CustomerDashboard.customerFetch('/api/customer/reviews'),
      window.LibraryData.getProgress(),
    ]);

    if (reviewsOutcome.status === 'fulfilled') {
      reviewedSlugs = new Set((reviewsOutcome.value.reviews || []).map((r) => r.productSlug));
    }
    // Non-fatal on failure - every row's review link falls back to "Leave a Review".

    if (progressOutcome.status === 'fulfilled') {
      progressByKey = new Map((progressOutcome.value.progress || []).map((p) => [`${p.purchaseReference}:${p.assetId}`, p]));
    }
    // Non-fatal on failure - cards simply show no progress line, same as a genuinely first-time-open resource.

    populateWelcome(allPurchases);
    const manyBooks = allPurchases.length >= TOOLS_FROM;
    if (toolbarEl) toolbarEl.hidden = !manyBooks;
    if (downloadInfoPanel) downloadInfoPanel.hidden = false;
    if (filterTabsEl) filterTabsEl.hidden = false;

    root.hidden = false;
    renderLibrary();

    if (searchInput) searchInput.addEventListener('input', renderLibrary);
    if (sortSelect) sortSelect.addEventListener('change', renderLibrary);
    if (filterTabsEl) {
      filterTabsEl.querySelectorAll('[data-library-filter]').forEach((btn) => {
        btn.addEventListener('click', () => setActiveFilter(btn.getAttribute('data-library-filter')));
      });
    }
  }

  /**
   * Digital Library Phase F — the Library's own status filter, kept
   * deliberately as toggle buttons (native, fully keyboard-operable,
   * one clear pressed state) rather than a full ARIA tabs widget with
   * its own roving-tabindex requirements this page doesn't otherwise
   * need. 'bookmarks' is not a filter of owned resources at all - it
   * swaps the whole list to a different real data source, see
   * renderBookmarksView() below.
   */
  function setActiveFilter(filter) {
    activeFilter = filter;
    if (filterTabsEl) {
      filterTabsEl.querySelectorAll('[data-library-filter]').forEach((btn) => {
        const isActive = btn.getAttribute('data-library-filter') === filter;
        btn.classList.toggle('library-filter-tab--active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
      });
    }
    // Search/sort and the downloads explainer apply to owned resources,
    // not to a list of saved positions - hidden while on Bookmarks
    // rather than left visible and inert.
    if (toolbarEl) toolbarEl.hidden = filter === 'bookmarks' || allPurchases.length < TOOLS_FROM;
    if (downloadInfoPanel) downloadInfoPanel.hidden = filter === 'bookmarks';
    if (searchInput) searchInput.value = '';
    renderLibrary();
  }

  function populateWelcome(purchases) {
    if (!welcomeSubEl) return;
    welcomeSubEl.textContent = purchases.length === 1 ? 'Your book is ready when you are.' : `${purchases.length} books, ready when you are.`;
  }

  /** True if any of this purchase's owned assets currently has real, server-persisted progress at the given status - a purchase can own more than one format (Phase 9C.6), so this checks every asset, never just the first. */
  function purchaseHasProgressStatus(purchase, status) {
    return (purchase.assets || []).some((a) => {
      const p = progressByKey.get(`${purchase.purchaseReference}:${a.assetId}`);
      return p && p.status === status;
    });
  }

  function getFilteredSortedPurchases() {
    const query = (searchInput && searchInput.value.trim().toLowerCase()) || '';
    const sortMode = (sortSelect && sortSelect.value) || 'recent';

    let purchases = allPurchases;
    if (activeFilter === 'reading') {
      purchases = purchases.filter((p) => purchaseHasProgressStatus(p, 'in_progress'));
    } else if (activeFilter === 'completed') {
      // A resource with one format completed and another still in
      // progress reads as "currently reading," not "completed" - the
      // two tabs stay mutually exclusive rather than double-listing it.
      purchases = purchases.filter((p) => purchaseHasProgressStatus(p, 'completed') && !purchaseHasProgressStatus(p, 'in_progress'));
    }
    if (query) {
      purchases = purchases.filter((p) => p.productTitle.toLowerCase().includes(query));
    }

    const sorted = purchases.slice();
    if (sortMode === 'alphabetical') {
      sorted.sort((a, b) => a.productTitle.localeCompare(b.productTitle));
    } else if (sortMode === 'accessed') {
      sorted.sort((a, b) => lastAccessedAt(b) - lastAccessedAt(a));
    }
    // 'recent' - the API already returns purchases newest-first; no
    // client-side re-sort needed, preserving the server's own order.
    // isFiltered also covers the reading/completed tabs, not just a
    // search - both read as "show me exactly this," so both flatten the
    // topic grouping below the same way a search does.
    return { purchases: sorted, isFiltered: Boolean(query) || activeFilter !== 'all', isSearch: Boolean(query) };
  }

  /** Real signal: the Read action increments the exact same downloadsUsed/lastDownloadAt as Download, so this genuinely reflects the last time the customer opened or downloaded the file, never an estimate. */
  function lastAccessedAt(purchase) {
    const timestamps = (purchase.assets || [])
      .map((a) => a.lastDownloadAt)
      .filter(Boolean)
      .map((t) => new Date(t.includes('T') ? t : t.replace(' ', 'T') + 'Z').getTime());
    if (timestamps.length === 0) return new Date(purchase.createdAt.includes('T') ? purchase.createdAt : purchase.createdAt.replace(' ', 'T') + 'Z').getTime();
    return Math.max(...timestamps);
  }

  function renderLibrary() {
    if (activeFilter === 'bookmarks') {
      renderBookmarksView();
      return;
    }

    const { purchases, isFiltered, isSearch } = getFilteredSortedPurchases();
    listEl.innerHTML = '';

    if (purchases.length === 0) {
      const noResults = document.createElement('p');
      noResults.className = 'text-secondary';
      if (isSearch) {
        noResults.textContent = 'Nothing matches that search.';
      } else if (activeFilter === 'reading') {
        noResults.textContent = "You're not in the middle of anything right now. Open a book to pick up where you'd start.";
      } else if (activeFilter === 'completed') {
        noResults.textContent = "You haven't completed a book yet.";
      } else {
        noResults.textContent = 'Nothing matches that search.';
      }
      listEl.appendChild(noResults);
      return;
    }

    if (isFiltered || (sortSelect && sortSelect.value !== 'recent')) {
      // A deliberate search or a non-default sort reads as "show me
      // exactly this, in this order" - topic headers would just add
      // noise on top of an already-specific request.
      listEl.appendChild(renderShelf(purchases));
      return;
    }

    // A handful of books reads as one shelf; topics only help once there are many.
    if (purchases.length <= TOPIC_SHELVES_FROM) {
      listEl.appendChild(renderShelf(purchases));
      return;
    }

    const byTopic = new Map();
    const untopiced = [];
    purchases.forEach((purchase) => {
      if (purchase.topic && TOPIC_LABELS[purchase.topic]) {
        if (!byTopic.has(purchase.topic)) byTopic.set(purchase.topic, []);
        byTopic.get(purchase.topic).push(purchase);
      } else {
        untopiced.push(purchase);
      }
    });

    TOPIC_ORDER.forEach((topic) => {
      const items = byTopic.get(topic);
      if (!items || items.length === 0) return; // never render an empty topic section
      listEl.appendChild(renderTopicGroup(TOPIC_LABELS[topic], items));
    });
    if (untopiced.length > 0) {
      listEl.appendChild(renderTopicGroup('More resources', untopiced));
    }
  }

  /**
   * Digital Library Phase F — the Library-wide "Bookmarks" tab. Reuses
   * the existing GET /api/customer/bookmarks endpoint (Digital Library
   * 2.0's own library-wide bookmark listing, already indexed
   * server-side by customer_id - not a new API surface) and joins it
   * client-side against `allPurchases`, the exact same pattern
   * library-continue-reading.js already established for combining
   * progress with purchase metadata. Fetched once, lazily, only the
   * first time this tab is actually opened.
   */
  async function renderBookmarksView() {
    listEl.innerHTML = '';

    if (allBookmarks === null) {
      const loading = document.createElement('p');
      loading.className = 'text-secondary';
      loading.textContent = 'Loading your bookmarks…';
      listEl.appendChild(loading);
      try {
        const result = await window.CustomerDashboard.customerFetch('/api/customer/bookmarks');
        allBookmarks = result.bookmarks || [];
      } catch {
        allBookmarks = [];
      }
      // The customer may have switched tabs again while this request
      // was in flight - a stale response must never overwrite whatever
      // tab is actually showing now.
      if (activeFilter !== 'bookmarks') return;
      listEl.innerHTML = '';
    }

    if (allBookmarks.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'text-secondary';
      empty.textContent = "You haven't saved any bookmarks yet. Open a book and use the bookmark icon to save your place.";
      listEl.appendChild(empty);
      return;
    }

    const purchaseByReference = new Map(allPurchases.map((p) => [p.purchaseReference, p]));
    const list = document.createElement('div');
    list.className = 'library-bookmarks-list';
    allBookmarks.forEach((bookmark) => {
      const purchase = purchaseByReference.get(bookmark.purchaseReference);
      if (!purchase) return; // stale/edge case - the purchase itself is no longer visible to this customer, same discipline as library-continue-reading.js
      list.appendChild(renderBookmarkRow(bookmark, purchase));
    });
    listEl.appendChild(list);
  }

  function renderBookmarkRow(bookmark, purchase) {
    const row = document.createElement('div');
    row.className = 'library-bookmark-row';

    const cover = renderCover(purchase);
    cover.classList.add('library-bookmark-row__cover');
    row.appendChild(cover);

    const body = document.createElement('div');
    body.className = 'library-bookmark-row__body';

    const title = document.createElement('p');
    title.className = 'library-bookmark-row__title';
    title.textContent = purchase.productTitle;
    body.appendChild(title);

    const location = document.createElement('p');
    location.className = 'library-bookmark-row__location';
    // Same honest fallback wording library-reader.js's own in-book
    // bookmarks panel already uses - a real label if the customer gave
    // one, otherwise a real page number for PDF, or "Saved position"
    // for EPUB (an EPUB CFI/href is a real value but not a human-
    // readable chapter title - never presented as if it were one).
    location.textContent = bookmark.label || (bookmark.format === 'PDF' ? `Page ${bookmark.pageNumber}` : 'Saved position');
    body.appendChild(location);

    const date = document.createElement('p');
    date.className = 'library-bookmark-row__date';
    date.textContent = window.RobayerOwnership.formatOwnedDate(bookmark.createdAt);
    body.appendChild(date);

    row.appendChild(body);

    const actions = document.createElement('div');
    actions.className = 'library-bookmark-row__actions';

    const jumpLink = document.createElement('a');
    jumpLink.className = 'btn btn--accent';
    jumpLink.textContent = 'Jump to bookmark';
    const params = new URLSearchParams({ ref: purchase.purchaseReference, assetId: bookmark.assetId });
    if (bookmark.format === 'PDF' && bookmark.pageNumber) params.set('page', String(bookmark.pageNumber));
    if (bookmark.format === 'EPUB' && bookmark.cfi) params.set('cfi', bookmark.cfi);
    jumpLink.href = `/dashboard/read/?${params.toString()}`;
    actions.appendChild(jumpLink);

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn btn--secondary';
    deleteBtn.textContent = 'Delete';
    deleteBtn.setAttribute('aria-label', `Delete bookmark for ${purchase.productTitle}`);
    deleteBtn.addEventListener('click', async () => {
      deleteBtn.disabled = true;
      try {
        await window.CustomerDashboard.customerFetch(`/api/customer/bookmarks/${encodeURIComponent(bookmark.id)}`, { method: 'DELETE' });
        allBookmarks = allBookmarks.filter((b) => b.id !== bookmark.id);
        renderBookmarksView();
      } catch {
        deleteBtn.disabled = false;
      }
    });
    actions.appendChild(deleteBtn);

    row.appendChild(actions);
    return row;
  }

  function renderTopicGroup(label, purchases) {
    const section = document.createElement('section');
    section.className = 'library-group';
    const heading = document.createElement('h2');
    heading.className = 'library-group__heading';
    heading.textContent = label;
    section.appendChild(heading);
    section.appendChild(renderShelf(purchases));
    return section;
  }

  function renderShelf(purchases) {
    const shelf = document.createElement('div');
    shelf.className = 'shelf';
    purchases.forEach((purchase) => shelf.appendChild(renderBook(purchase)));
    return shelf;
  }

  /* A book on the shelf: the cover opens it, one line says where the reader
     is, and everything about the purchase waits behind the "more" button. */
  function renderBook(purchase) {
    const book = document.createElement('article');
    book.className = 'shelf-book';
    const ready = purchase.status === 'ready';
    const owned = (purchase.assets || []).filter((a) => !a.revoked);
    const openable = ready && owned.length > 0;
    const asset = openable ? choosePrimaryReadAsset(purchase, owned) : null;
    const progress = asset ? progressByKey.get(`${purchase.purchaseReference}:${asset.assetId}`) : null;
    const reading = progress && progress.status === 'in_progress';
    const finished = progress && progress.status === 'completed';

    const coverLink = document.createElement(openable ? 'a' : 'div');
    coverLink.className = 'shelf-book__cover';
    if (openable) {
      coverLink.href = window.RobayerEditions.readUrl(purchase.purchaseReference, asset);
      coverLink.setAttribute('aria-label', `${reading ? 'Continue reading' : 'Read'} ${purchase.productTitle}`);
      coverLink.setAttribute('data-library-read-action', '');
    }
    const img = document.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    coverLink.appendChild(img);
    window.RobayerEditions.showCover(img, purchase.coverImageUrl, () => {
      const name = document.createElement('span');
      name.className = 'shelf-book__cover-name';
      name.textContent = purchase.productTitle;
      coverLink.appendChild(name);
    });
    if (reading) {
      const track = document.createElement('span');
      track.className = 'shelf-book__track';
      const fill = document.createElement('i');
      fill.style.width = `${progress.percentComplete}%`;
      track.appendChild(fill);
      coverLink.appendChild(track);
    }
    book.appendChild(coverLink);

    const title = document.createElement('h3');
    title.className = 'shelf-book__title';
    title.textContent = purchase.productTitle;
    book.appendChild(title);

    const foot = document.createElement('div');
    foot.className = 'shelf-book__foot';
    if (ready) {
      const state = document.createElement('span');
      state.className = `shelf-book__state${finished ? ' shelf-book__state--done' : ''}`;
      state.textContent = finished ? 'Finished' : reading ? `${progress.percentComplete}% read` : 'Not started';
      foot.appendChild(state);
    } else {
      foot.appendChild(renderStatusBadge(purchase.status));
    }
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'shelf-book__more';
    more.setAttribute('aria-label', `Editions, downloads and receipt for ${purchase.productTitle}`);
    more.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg>';
    more.addEventListener('click', () => openBookSheet(purchase));
    foot.appendChild(more);
    book.appendChild(foot);
    return book;
  }

  /* One <dialog> is reused for every book. The browser handles focus, Escape
     and the page behind it. */
  let sheet = null;
  function openBookSheet(purchase) {
    if (!sheet) {
      sheet = document.createElement('dialog');
      sheet.className = 'book-sheet';
      sheet.addEventListener('click', (event) => { if (event.target === sheet) sheet.close(); });
      document.body.appendChild(sheet);
    }
    sheet.setAttribute('aria-label', purchase.productTitle);
    sheet.innerHTML = '';
    const inner = document.createElement('div');
    inner.className = 'book-sheet__inner';
    sheet.appendChild(inner);

    const head = document.createElement('header');
    head.className = 'book-sheet__head';
    const heading = document.createElement('div');
    const title = document.createElement('h2');
    title.textContent = purchase.productTitle;
    const bought = document.createElement('p');
    bought.textContent = `Bought ${window.RobayerOwnership.formatOwnedDate(purchase.createdAt)}${purchase.productVersion ? `, version ${purchase.productVersion}` : ''}`;
    heading.appendChild(title);
    heading.appendChild(bought);
    head.appendChild(heading);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'book-sheet__close';
    close.setAttribute('aria-label', 'Close');
    close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    close.addEventListener('click', () => sheet.close());
    head.appendChild(close);
    inner.appendChild(head);

    const statusEl = document.createElement('p');
    statusEl.className = 'text-small mb-0';
    statusEl.hidden = true;
    statusEl.setAttribute('role', 'status');

    const owned = purchase.status === 'ready' ? purchase.assets.filter((a) => !a.revoked) : [];
    if (owned.length > 0) {
      const primary = choosePrimaryReadAsset(purchase, owned);
      const editions = document.createElement('div');
      editions.className = 'book-sheet__editions';
      [primary, ...owned.filter((a) => a !== primary)].forEach((asset) => editions.appendChild(renderEdition(purchase, asset, asset === primary, statusEl)));
      inner.appendChild(editions);
    } else if (purchase.status === 'ready') {
      showStatus(statusEl, window.RobayerOwnership.describeDownloadState(null).message, 'notice');
    }
    inner.appendChild(statusEl);

    const links = document.createElement('div');
    links.className = 'book-sheet__links';
    const addLink = (href, label) => {
      const link = document.createElement('a');
      link.href = href;
      link.textContent = label;
      links.appendChild(link);
    };
    if (purchase.status === 'ready') {
      addLink(`/books/${encodeURIComponent(purchase.productSlug)}/#reviews`, reviewedSlugs.has(purchase.productSlug) ? 'Edit your review' : 'Write a review');
    }
    if (purchase.receiptNumber) addLink(`/api/customer/receipts/${encodeURIComponent(purchase.receiptNumber)}/download`, 'View receipt');
    if (links.children.length) inner.appendChild(links);

    const reference = document.createElement('p');
    reference.className = 'book-sheet__reference';
    reference.textContent = `Reference ${purchase.purchaseReference}`;
    inner.appendChild(reference);

    sheet.showModal();
  }

  function renderEdition(purchase, asset, isPrimary, statusEl) {
    const info = window.RobayerEditions.describe(asset);
    const progress = progressByKey.get(`${purchase.purchaseReference}:${asset.assetId}`);
    const state = window.RobayerOwnership.describeDownloadState(asset);
    const row = document.createElement('div');
    row.className = 'book-edition';

    const text = document.createElement('div');
    text.className = 'book-edition__text';
    const name = document.createElement('strong');
    name.textContent = info.name;
    const hint = document.createElement('small');
    if (progress && progress.status === 'completed') hint.textContent = 'Finished';
    else if (progress && progress.status === 'in_progress') hint.textContent = `${progress.percentComplete}% read`;
    else hint.textContent = info.hint;
    text.appendChild(name);
    text.appendChild(hint);
    row.appendChild(text);

    const actions = document.createElement('div');
    actions.className = 'book-edition__actions';
    const read = document.createElement('a');
    read.className = `btn ${isPrimary ? 'btn--accent' : 'btn--secondary'}`;
    read.href = window.RobayerEditions.readUrl(purchase.purchaseReference, asset);
    read.textContent = 'Read';
    read.setAttribute('aria-label', `Read: ${info.name}`);
    read.setAttribute('data-library-read-action', '');
    actions.appendChild(read);

    const download = document.createElement('button');
    download.type = 'button';
    download.className = 'btn btn--secondary';
    download.textContent = 'Download';
    download.setAttribute('aria-label', `Download: ${info.file}`);
    download.setAttribute('data-library-download-action', '');
    actions.appendChild(download);
    row.appendChild(actions);

    // A used-up download allowance never blocks reading, only the download.
    let usageLine = null;
    const usageText = computeDownloadUsageText(asset);
    if (usageText) {
      usageLine = document.createElement('small');
      usageLine.className = 'book-edition__usage';
      usageLine.textContent = usageText;
      row.appendChild(usageLine);
    }
    if (state.limitReached) {
      download.disabled = true;
      download.classList.add('btn--disabled');
      showStatus(statusEl, state.message, 'notice');
    } else {
      download.addEventListener('click', () => requestDownload(purchase.purchaseReference, asset, download, statusEl, usageLine));
    }
    return row;
  }

  function renderCover(purchase) {
    const cover = document.createElement('div');
    cover.className = 'library-card__cover book-card__cover book-card__cover--compact';
    if (purchase.coverImageUrl) {
      cover.style.backgroundImage = `url('${purchase.coverImageUrl}')`;
      cover.style.backgroundSize = 'cover';
      cover.style.backgroundPosition = 'center';
    } else {
      const placeholder = document.createElement('span');
      placeholder.className = 'book-card__cover-placeholder-text';
      placeholder.setAttribute('aria-hidden', 'true');
      const title = document.createElement('span');
      title.className = 'book-card__cover-placeholder-title';
      title.textContent = purchase.productTitle;
      placeholder.appendChild(title);
      cover.appendChild(placeholder);
    }
    return cover;
  }

  function renderStatusBadge(status) {
    const map = {
      ready: { label: 'Ready', className: 'badge--success' },
      processing: { label: 'Processing', className: 'badge--info' },
      refunded: { label: 'Refunded', className: 'badge--warning' },
      unavailable: { label: 'Unavailable', className: 'badge--error' },
    };
    const info = map[status] || map.unavailable;
    const badge = document.createElement('span');
    badge.className = `badge ${info.className} mb-2`;
    badge.textContent = info.label;
    return badge;
  }

  /**
   * Phase 6.1 fix: the proactive "used / remaining" line's text is
   * computed here, in one place, and reused both at initial render
   * (renderActions() below) and after a live download succeeds
   * (requestDownload() below) - never duplicated. Returns null once
   * the asset is unlimited or the limit is reached; describeDownloadState()'s
   * own warning message takes over at that point instead, so the two
   * never talk over each other. Purely informational; downloadsRemaining
   * is never trusted for anything but display (the atomic check in
   * entitlementService.ts is the real enforcement, unchanged).
   */
  function computeDownloadUsageText(asset) {
    if (asset.maxDownloads === null || asset.downloadExpired) return null;
    if (window.RobayerOwnership.retryOpen(asset)) return window.RobayerOwnership.retryMessage(asset);
    const remaining = asset.downloadsRemaining ?? Math.max(0, asset.maxDownloads - asset.downloadsUsed);
    if (remaining <= 0) return null;
    if (asset.maxDownloads === 1) return 'You can download this file once.';
    return `${asset.downloadsUsed} of ${asset.maxDownloads} downloads used, ${remaining} remaining.`;
  }

  /** Phase 6.1 fix: re-reads the same, already-mutated asset object requestDownload() just updated, and either updates the existing usage line in place or removes it once the limit is reached - so the displayed count can never go stale after a live download the way it did before this fix. No-op if this card never had a usage line to begin with (an unlimited asset never gains one). */
  function refreshDownloadUsageLine(usageLine, asset) {
    if (!usageLine) return;
    const text = computeDownloadUsageText(asset);
    if (text) {
      usageLine.textContent = text;
    } else {
      usageLine.remove();
    }
  }

  /* Whatever they were last reading wins; otherwise the edition that suits this screen. */
  function choosePrimaryReadAsset(purchase, ownedAssets) {
    let best = null;
    let bestReadAt = null;
    for (const asset of ownedAssets) {
      const progress = progressByKey.get(`${purchase.purchaseReference}:${asset.assetId}`);
      if (progress && progress.status !== 'not_started' && progress.lastReadAt) {
        if (!bestReadAt || progress.lastReadAt > bestReadAt) {
          best = asset;
          bestReadAt = progress.lastReadAt;
        }
      }
    }
    return best || window.RobayerEditions.preferred(ownedAssets);
  }

  function showStatus(statusEl, message, tone) {
    const ALERT_CLASS = { error: 'alert--error', notice: 'alert--warning' };
    statusEl.classList.remove('alert', 'alert--error', 'alert--warning', 'alert--info');
    if (!message) {
      statusEl.hidden = true;
      statusEl.textContent = '';
      return;
    }
    statusEl.hidden = false;
    statusEl.textContent = message;
    statusEl.classList.add('alert', ALERT_CLASS[tone] || 'alert--info');
  }

  /**
   * Digital Library Phase 7A: this is now the Download-only path -
   * Read is a plain navigation (see renderActions() above) and never
   * calls this function, so it never reaches asset.downloadsUsed at
   * all. Everything below is otherwise unchanged from before Phase 7A:
   * same endpoint, same atomic entitlement enforcement, same usage-
   * line refresh.
   */
  async function requestDownload(reference, asset, downloadButton, statusEl, usageLine) {
    showStatus(statusEl, null);
    const defaultLabel = downloadButton.textContent;
    downloadButton.disabled = true;
    downloadButton.textContent = 'Downloading…';

    try {
      const data = await window.CustomerDashboard.customerFetch(`/api/purchases/${encodeURIComponent(reference)}/downloads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assetId: asset.assetId }),
      });
      window.location.href = data.downloadUrl;
      window.RobayerOwnership.recordDownload(asset);
      // Phase 6.1 fix: the displayed "used / remaining" line was never
      // refreshed after a successful download, so it kept showing the
      // pre-download count until the page was reloaded. Reads the exact
      // same, just-mutated asset object above - never a second, separate
      // calculation of remaining downloads.
      refreshDownloadUsageLine(usageLine, asset);
      const afterState = window.RobayerOwnership.describeDownloadState(asset);
      if (afterState.limitReached) {
        downloadButton.classList.add('btn--disabled');
        showStatus(statusEl, afterState.message, 'notice');
      } else {
        downloadButton.disabled = false;
      }
    } catch (error) {
      const message =
        error.code === 'DOWNLOAD_NOT_AVAILABLE'
          ? window.RobayerOwnership.describeDownloadState(asset).message ||
            'This download is no longer available. If you believe this is an error, please contact support.'
          : error.message || 'Something went wrong. Please refresh and try again.';
      showStatus(statusEl, message, error.code === 'DOWNLOAD_NOT_AVAILABLE' ? 'notice' : 'error');
      downloadButton.disabled = false;
    } finally {
      downloadButton.textContent = defaultLabel;
    }
  }

  /**
   * A real, invitation-shaped discovery surface instead of one flat
   * sentence - "You haven't built your WealthLab yet," then a small
   * set of featured/bestseller products. Reuses the existing public
   * GET /api/products endpoint (no auth needed, already used elsewhere
   * on public pages) rather than a new backend surface. If that fetch
   * fails for any reason, degrades to the plain "Browse our guides"
   * link already in the static HTML - never a broken-looking page.
   */
  async function renderEmptyState() {
    // The empty state carries its own "You haven't built your
    // WealthLab yet" heading, which would read as a contradiction
    // right underneath "Everything you own, in one place" - the
    // generic welcome header steps aside for this state.
    if (welcomeHeaderEl) welcomeHeaderEl.hidden = true;
    emptyEl.hidden = false;
    const picksEl = emptyEl.querySelector('[data-library-empty-picks]');
    if (!picksEl) return;
    try {
      const data = await fetch('/api/products?featured=true&pageSize=3').then((r) => r.json());
      const items = (data && data.data && data.data.items) || [];
      if (items.length === 0) return;
      picksEl.hidden = false;
      items.forEach((product) => picksEl.appendChild(renderEmptyStatePick(product)));
    } catch {
      // The static "Browse our guides" link already in the HTML covers this - no error state needed for a nice-to-have.
    }
  }

  function renderEmptyStatePick(product) {
    const card = document.createElement('a');
    card.className = 'library-empty-pick';
    card.href = `/books/${encodeURIComponent(product.slug)}/`;
    const cover = document.createElement('div');
    cover.className = 'library-empty-pick__cover book-card__cover book-card__cover--compact';
    if (product.coverImage) {
      cover.style.backgroundImage = `url('${product.coverImage}')`;
      cover.style.backgroundSize = 'cover';
      cover.style.backgroundPosition = 'center';
    }
    const title = document.createElement('p');
    title.className = 'library-empty-pick__title';
    title.textContent = product.title;
    card.appendChild(cover);
    card.appendChild(title);
    return card;
  }

  function showError(message) {
    loadingEl.hidden = true;
    errorEl.hidden = false;
    errorEl.textContent = message || 'Something went wrong. Please refresh and try again.';
  }
}

document.addEventListener('partials:loaded', initLibraryList);
document.addEventListener('DOMContentLoaded', initLibraryList);
