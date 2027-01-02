/**
 * Robayer WealthLab: Reading Room
 * --------------------------------------------------
 * Everything around the book in dashboard/read/index.html: the bars
 * that appear when you tap, the "Aa" comfort settings, page-turn
 * gestures, the progress slider, short messages and the opening screen.
 * It knows nothing about PDF.js or epub.js. library-reader.js opens the
 * book and hands this file a small "driver" (next, prev, seek, hit) so
 * both formats feel the same to read.
 *
 * Comfort settings are saved on the reader's own device only.
 */
window.ReaderRoom = (function () {
  const PREFS_KEY = 'robayer_reader_prefs';
  const HINT_KEY = 'robayer_reader_hint_seen';
  const THEMES = { white: '#FFFFFF', paper: '#FBF8F1', sepia: '#F1E4CC', night: '#14181F' };
  const CHOICES = {
    theme: Object.keys(THEMES),
    font: ['serif', 'sans'],
    leading: ['tight', 'normal', 'airy'],
    margin: ['narrow', 'normal', 'wide'],
    flow: ['paged', 'scroll'],
  };
  const DEFAULTS = { theme: null, font: 'serif', leading: 'normal', margin: 'normal', flow: 'paged', size: 3 };

  const TAP_SLOP_PX = 10;
  const SWIPE_MIN_PX = 44;
  const DOUBLE_TAP_MS = 260;
  const SIDE_ZONE = 0.28;
  const FIRST_LOOK_MS = 3200;

  let root = null;
  let shell = null;
  let els = {};
  let driver = null;
  let prefs = load();
  let prefsListener = null;
  let barsTimer = null;
  let toastTimer = null;
  let tapTimer = null;
  let scrubbing = false;
  let pinnedQuery = null;

  function load() {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(PREFS_KEY)) || {};
    } catch {
      saved = {}; // private browsing or damaged value: defaults are fine
    }
    const clean = Object.assign({}, DEFAULTS);
    Object.keys(CHOICES).forEach((name) => {
      if (CHOICES[name].includes(saved[name])) clean[name] = saved[name];
    });
    if (Number.isInteger(saved.size) && saved.size >= 0 && saved.size <= 20) clean.size = saved.size;
    return clean;
  }

  function theme() {
    if (prefs.theme) return prefs.theme;
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'night' : 'paper';
  }

  function setPref(name, value) {
    if (prefs[name] === value) return;
    prefs[name] = value;
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // The choice still applies to this sitting.
    }
    paintPrefs();
    if (prefsListener) prefsListener(name);
  }

  function paintPrefs() {
    const current = theme();
    root.setAttribute('data-rr-theme', current);
    root.querySelectorAll('[data-rr-pref]').forEach((btn) => {
      const name = btn.getAttribute('data-rr-pref');
      const on = btn.getAttribute('data-rr-value') === (name === 'theme' ? current : prefs[name]);
      btn.setAttribute('aria-pressed', String(on));
    });
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    if (document.body.hasAttribute('data-reading-room')) meta.content = THEMES[current];
  }

  function init(listener) {
    prefsListener = listener;
    root = document.querySelector('[data-reader-root]');
    shell = document.querySelector('[data-reader-shell]');
    const q = (name) => root.querySelector(`[data-rr-${name}]`);
    els = {
      stage: root.querySelector('[data-reader-canvas-wrap]'),
      layer: q('gestures'),
      splash: q('splash'),
      splashCover: q('splash-cover'),
      splashTitle: q('splash-title'),
      splashFill: q('splash-fill'),
      splashText: q('splash-text'),
      running: q('running'),
      runningText: q('running-text'),
      foot: q('foot'),
      footLeft: q('foot-left'),
      footRight: q('foot-right'),
      barTitle: q('bar-title'),
      chapter: q('chapter'),
      slider: q('slider'),
      minutes: q('minutes'),
      toast: q('toast'),
      toastText: q('toast-text'),
      toastAction: q('toast-action'),
      sheetBackdrop: q('sheet-backdrop'),
      comfort: q('comfort'),
      options: q('options'),
      editions: q('editions'),
      fullscreen: q('fullscreen'),
      figure: q('figure'),
      figureImg: q('figure-img'),
    };

    root.querySelectorAll('[data-rr-pref]').forEach((btn) => {
      btn.addEventListener('click', () => setPref(btn.getAttribute('data-rr-pref'), btn.getAttribute('data-rr-value')));
    });
    root.querySelectorAll('[data-rr-open]').forEach((btn) => {
      btn.addEventListener('click', () => openSheet(btn.getAttribute('data-rr-open'), btn));
    });
    root.querySelectorAll('[data-rr-sheet-close]').forEach((btn) => btn.addEventListener('click', closeSheet));
    els.sheetBackdrop.addEventListener('click', closeSheet);
    els.running.addEventListener('click', () => toggleBars());
    els.figure.addEventListener('click', (event) => {
      if (event.target === els.figureImg) els.figure.classList.toggle('rr-figure--zoomed');
      else closeFigure();
    });

    els.slider.addEventListener('input', () => {
      scrubbing = true;
      holdBars();
      paintSlider(Number(els.slider.value) / 1000);
      if (driver && driver.describe) els.minutes.textContent = driver.describe(Number(els.slider.value) / 1000);
    });
    els.slider.addEventListener('change', () => {
      scrubbing = false;
      if (driver) driver.seek(Number(els.slider.value) / 1000);
    });

    if (els.fullscreen && document.documentElement.requestFullscreen) {
      els.fullscreen.hidden = false;
      els.fullscreen.addEventListener('click', () => {
        closeSheet();
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen().catch(() => toast('Full screen is not available in this browser.'));
      });
      document.addEventListener('fullscreenchange', () => {
        els.fullscreen.querySelector('[data-rr-label]').textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen';
      });
    }

    pinnedQuery = window.matchMedia('(min-width: 900px) and (hover: hover)');
    const paintPinned = () => {
      shell.classList.toggle('rr--pinned', pinnedQuery.matches);
      if (pinnedQuery.matches) showBars();
    };
    if (pinnedQuery.addEventListener) pinnedQuery.addEventListener('change', paintPinned);
    paintPinned();

    new MutationObserver(() => {
      if (prefs.theme) return;
      paintPrefs();
      if (prefsListener) prefsListener('theme');
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    document.addEventListener('keydown', onKey);
    paintPrefs();
  }

  /* ---------- opening screen ---------- */

  function enter(title, coverUrl) {
    document.body.setAttribute('data-reading-room', '');
    shell.hidden = false;
    els.splashTitle.textContent = title;
    els.barTitle.textContent = title;
    els.runningText.textContent = title;
    if (coverUrl) {
      els.splashCover.hidden = false;
      window.RobayerEditions.showCover(els.splashCover, coverUrl);
    }
    paintPrefs();
  }

  function leave() {
    document.body.removeAttribute('data-reading-room');
    if (shell) shell.hidden = true;
  }

  function opening(fraction) {
    if (fraction === null) {
      els.splashText.textContent = 'Opening your book…';
      return;
    }
    const pct = Math.min(100, Math.round(fraction * 100));
    els.splashFill.style.transform = `scaleX(${pct / 100})`;
    els.splashText.textContent = pct >= 100 ? 'Almost ready…' : `Opening your book… ${pct}%`;
  }

  function ready() {
    if (els.splash.hasAttribute('data-done')) return;
    els.splash.setAttribute('data-done', '');
    setTimeout(() => { els.splash.hidden = true; }, 380);
    showBars();
    let seen = true;
    try {
      seen = localStorage.getItem(HINT_KEY) === '1';
      localStorage.setItem(HINT_KEY, '1');
    } catch {
      // No storage: skip the hint rather than repeat it on every visit.
    }
    if (!seen && !shell.classList.contains('rr--pinned')) {
      shell.classList.add('rr--hint');
      setTimeout(() => shell.classList.remove('rr--hint'), 5200);
    }
    barsTimer = setTimeout(hideBars, seen ? FIRST_LOOK_MS : 5200);
  }

  /* ---------- bars ---------- */

  function showBars() {
    clearTimeout(barsTimer);
    shell.classList.add('rr--bars');
  }
  function hideBars() {
    clearTimeout(barsTimer);
    if (shell.classList.contains('rr--pinned') || scrubbing || openSheetName || (driver && driver.kind === 'basic')) return;
    if (root.querySelector('.rr-bar :focus-visible')) return;
    shell.classList.remove('rr--bars');
  }
  function holdBars() {
    clearTimeout(barsTimer);
  }
  function toggleBars() {
    if (shell.classList.contains('rr--bars')) hideBars();
    else showBars();
  }

  /* ---------- sheets ---------- */

  let openSheetName = null;
  let sheetOpener = null;

  function openSheet(name, opener) {
    if (openSheetName === name) {
      closeSheet();
      return;
    }
    if (openSheetName) els[openSheetName].hidden = true;
    openSheetName = name;
    sheetOpener = opener || null;
    showBars();
    els[name].hidden = false;
    els.sheetBackdrop.hidden = false;
    // Two frames: one to display, one to animate from the start position.
    requestAnimationFrame(() => requestAnimationFrame(() => els[name].classList.add('rr-sheet--open')));
    els[name].tabIndex = -1;
    els[name].focus({ preventScroll: true });
  }

  function closeSheet() {
    if (!openSheetName) return;
    const sheet = els[openSheetName];
    openSheetName = null;
    sheet.classList.remove('rr-sheet--open');
    els.sheetBackdrop.hidden = true;
    setTimeout(() => { if (!sheet.classList.contains('rr-sheet--open')) sheet.hidden = true; }, 220);
    if (sheetOpener) sheetOpener.focus({ preventScroll: true });
    barsTimer = setTimeout(hideBars, 1600);
  }

  /* ---------- messages ---------- */

  function toast(message, action) {
    clearTimeout(toastTimer);
    els.toastText.textContent = message;
    els.toastAction.hidden = !action;
    if (action) {
      els.toastAction.textContent = action.label;
      els.toastAction.onclick = () => {
        els.toast.classList.remove('rr-toast--on');
        action.run();
      };
    }
    els.toast.classList.add('rr-toast--on');
    toastTimer = setTimeout(() => els.toast.classList.remove('rr-toast--on'), action ? 6500 : 2600);
  }

  /* ---------- where you are ---------- */

  function paintSlider(fraction) {
    els.slider.style.setProperty('--rr-fill', `${Math.round(fraction * 1000) / 10}%`);
  }

  function setStatus(status) {
    if (status.chapter) {
      els.chapter.textContent = status.chapter;
      els.runningText.textContent = status.chapter;
    }
    if (status.place) els.footLeft.textContent = status.place;
    const left = status.minutes == null ? '' : minutesLabel(status.minutes, status.minutesIn);
    els.footRight.textContent = left || status.aside || '';
    if (!scrubbing) {
      els.minutes.textContent = left || status.aside || '';
      if (typeof status.fraction === 'number') {
        els.slider.value = String(Math.round(status.fraction * 1000));
        els.slider.setAttribute('aria-valuetext', status.place || '');
        els.slider.disabled = false;
        paintSlider(status.fraction);
      }
    }
  }

  function minutesLabel(minutes, where) {
    const rounded = Math.round(minutes);
    if (rounded < 1) return `Less than a minute left in ${where}`;
    return `${rounded} min left in ${where}`;
  }

  /* ---------- page turns ---------- */

  function turn(direction, options) {
    if (!driver) return;
    closeSheet();
    if (!(options && options.keepBars)) hideBars();
    shell.classList.remove('rr--hint');
    const moved = direction > 0 ? driver.next() : driver.prev();
    Promise.resolve(moved).then((ok) => {
      if (ok === false) return;
      els.stage.classList.remove('rr-stage--from-right', 'rr-stage--from-left');
      void els.stage.offsetWidth; // restart the entrance even on quick repeat turns
      els.stage.classList.add(direction > 0 ? 'rr-stage--from-right' : 'rr-stage--from-left');
    });
  }

  function handleTap(x, y, surface) {
    if (openSheetName) {
      closeSheet();
      return;
    }
    const box = surface.getBoundingClientRect();
    const at = (x - box.left) / box.width;
    const zone = at < SIDE_ZONE ? -1 : at > 1 - SIDE_ZONE ? 1 : 0;
    const hit = driver && driver.hit ? driver.hit(x, y) : null;
    if (hit && hit.link) {
      hit.link();
      return;
    }
    const zoomed = driver && driver.isZoomed && driver.isZoomed();
    if (zone !== 0 && !zoomed) {
      turn(zone);
      return;
    }
    if (driver && driver.doubleTap) {
      if (tapTimer) {
        clearTimeout(tapTimer);
        tapTimer = null;
        driver.doubleTap(x, y);
        return;
      }
      tapTimer = setTimeout(() => {
        tapTimer = null;
        toggleBars();
      }, DOUBLE_TAP_MS);
      return;
    }
    if (hit && hit.image) {
      openFigure(hit.image);
      return;
    }
    toggleBars();
  }

  function wireGestures(surface) {
    const pointers = new Map();
    let start = null;
    let pinch = null;
    let scroller = null;

    const reset = () => {
      start = null;
      scroller = null;
      els.stage.style.transform = '';
      els.stage.classList.remove('rr-stage--dragging');
    };

    surface.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2 && driver && driver.pinch) {
        const [a, b] = [...pointers.values()];
        pinch = { distance: Math.hypot(a.x - b.x, a.y - b.y) || 1, ratio: 1 };
        reset();
        return;
      }
      if (pointers.size > 1) {
        reset();
        return;
      }
      start = { x: event.clientX, y: event.clientY, t: event.timeStamp, id: event.pointerId, moved: false };
      scroller = driver && driver.scrollerAt ? driver.scrollerAt(event.clientX, event.clientY) : null;
    });

    surface.addEventListener('pointermove', (event) => {
      const held = pointers.get(event.pointerId);
      if (!held) return;
      const lastX = held.x;
      held.x = event.clientX;
      held.y = event.clientY;
      if (pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch.ratio = Math.hypot(a.x - b.x, a.y - b.y) / pinch.distance;
        driver.pinch(pinch.ratio, false, (a.x + b.x) / 2, (a.y + b.y) / 2);
        return;
      }
      if (!start) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.abs(dx) > TAP_SLOP_PX || Math.abs(dy) > TAP_SLOP_PX) start.moved = true;
      if (scroller) {
        // A wide table under the finger slides instead of turning the page.
        scroller.scrollLeft -= event.clientX - lastX;
        return;
      }
      if (event.pointerType === 'mouse' || (driver && driver.isZoomed && driver.isZoomed())) return;
      if (start.moved && Math.abs(dx) > Math.abs(dy)) {
        els.stage.classList.add('rr-stage--dragging');
        els.stage.style.transform = `translate3d(${dx * 0.4}px, 0, 0)`;
      }
    });

    const end = (event, cancelled) => {
      if (!pointers.has(event.pointerId)) return;
      pointers.delete(event.pointerId);
      if (pinch) {
        if (pointers.size < 2) {
          driver.pinch(pinch.ratio, true);
          pinch = null;
        }
        return;
      }
      if (!start || start.id !== event.pointerId) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      const moved = start.moved;
      const quick = event.timeStamp - start.t < 600;
      const sliding = Boolean(scroller);
      const mouse = event.pointerType === 'mouse';
      const zoomed = driver && driver.isZoomed && driver.isZoomed();
      reset();
      if (cancelled) return;
      if (!moved && quick) {
        handleTap(event.clientX, event.clientY, surface);
        return;
      }
      if (sliding || mouse || zoomed) return;
      if (Math.abs(dx) > SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy) * 1.2) turn(dx < 0 ? 1 : -1);
    };
    surface.addEventListener('pointerup', (event) => end(event, false));
    surface.addEventListener('pointercancel', (event) => end(event, true));
  }

  let lastWheel = 0;
  function wireWheel(surface) {
    surface.addEventListener('wheel', (event) => {
      if (event.ctrlKey) return; // browser zoom
      event.preventDefault();
      const travel = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      if (Math.abs(travel) < 12 || event.timeStamp - lastWheel < 420) return;
      lastWheel = event.timeStamp;
      turn(travel > 0 ? 1 : -1);
    }, { passive: false });
  }

  function onKey(event) {
    if (!driver || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape') {
      if (!els.figure.hidden) closeFigure();
      else if (openSheetName) closeSheet();
      return;
    }
    if (!els.figure.hidden || openSheetName) return;
    if (event.target.closest && event.target.closest('input, textarea, select, [role="dialog"]')) return;
    if (root.querySelector('[role="dialog"]:not([hidden]):not([data-rr-sheet])')) return; // contents, search, assistant
    const onButton = event.target.closest && event.target.closest('button, a');
    if (event.key === 'ArrowRight' || event.key === 'PageDown') turn(1);
    else if (event.key === 'ArrowLeft' || event.key === 'PageUp') turn(-1);
    else if (event.key === ' ' && !onButton) turn(event.shiftKey ? -1 : 1);
    else return;
    event.preventDefault();
  }

  /* ---------- pictures ---------- */

  function openFigure(image) {
    els.figureImg.src = image.src;
    els.figureImg.alt = image.alt || '';
    els.figure.classList.remove('rr-figure--zoomed');
    els.figure.hidden = false;
    els.figure.querySelector('button').focus({ preventScroll: true });
  }
  function closeFigure() {
    els.figure.hidden = true;
    els.figureImg.removeAttribute('src');
  }

  /* ---------- the book itself ---------- */

  /**
   * driver: { kind, next, prev, seek(fraction), describe?(fraction),
   *           hit?(x, y), scrollerAt?(x, y), pinch?, doubleTap?, isZoomed? }
   * next/prev may return false (or a promise of false) when there is
   * nowhere further to go.
   */
  let wiredLayer = false;
  let wiredStage = false;
  function attach(nextDriver) {
    driver = nextDriver;
    shell.setAttribute('data-rr-kind', driver.kind);
    setLayer(Boolean(driver.layer));
    if (driver.layer && !wiredLayer) {
      wiredLayer = true;
      wireGestures(els.layer);
      wireWheel(els.layer);
    }
    if (driver.kind === 'pdf' && !wiredStage) {
      wiredStage = true;
      wireGestures(els.stage);
    }
  }

  function setLayer(on) {
    els.layer.hidden = !on;
  }

  /* In scrolling mode there is no tap layer, so the bars follow the scroll direction. */
  function followScroll(scroller) {
    let last = scroller.scrollTop;
    scroller.addEventListener('scroll', () => {
      const now = scroller.scrollTop;
      const atEnd = now + scroller.clientHeight >= scroller.scrollHeight - 24;
      if (atEnd || now < last - 6) showBars();
      else if (now > last + 6) hideBars();
      last = now;
    }, { passive: true });
  }

  function setEditions(editions) {
    els.editions.innerHTML = '';
    editions.forEach((edition) => {
      const row = document.createElement(edition.current ? 'span' : 'a');
      row.className = 'rr-edition';
      if (edition.current) row.setAttribute('aria-current', 'true');
      else row.href = edition.href;
      const name = document.createElement('strong');
      name.textContent = edition.name;
      const hint = document.createElement('small');
      hint.textContent = edition.current ? 'You are reading this one' : edition.hint;
      row.appendChild(name);
      row.appendChild(hint);
      els.editions.appendChild(row);
    });
    els.editions.parentNode.hidden = editions.length < 2;
  }

  return {
    init, enter, leave, opening, ready, attach, turn, setLayer, followScroll, setStatus, setPref, setEditions, toast, closeSheet, showBars,
    get prefs() { return prefs; },
    get theme() { return theme(); },
    get isOpen() { return Boolean(shell) && !shell.hidden; },
  };
})();
