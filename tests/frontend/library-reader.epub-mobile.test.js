/**
 * Mobile EPUB reader regression tests.
 *
 * Originally (mobile overflow fix): `epubRendition.themes.fontSize()`
 * changes the font but never re-runs epub.js's own paginated-layout
 * measurement, and EPUB mode had no resize/orientation listener at all
 * (unlike the PDF path). Confirmed live against a real, isolated
 * epub.js + real minimal EPUB fixture: the rendered iframe stayed
 * exactly within its 375px-wide mobile container (iframeWidth ===
 * iframeContentScrollWidth, no internal overflow) both at 100% and
 * 150% font size, with that fix in place.
 *
 * Blank-canvas fix (this phase) — that same manual `window.resize`
 * listener turned out to be the deeper problem: confirmed directly in
 * the vendored epub.js source that DefaultViewManager already installs
 * its OWN automatic, internally-debounced `window.resize` listener
 * whenever the rendition isn't given fixed numeric width/height (this
 * reader's own configuration). Keeping both meant two independent,
 * differently-timed resize-triggered clear()+relayout cycles could fire
 * off the same physical resize event and race each other — the actual
 * root cause of EPUB content intermittently disappearing. The tests
 * below now assert that listener is GONE, and that every epub.js-
 * mutating call this file makes (display/next/prev/resize) is routed
 * through queueEpubOperation()'s serialization queue instead, so none
 * of them can ever run concurrently with each other or with epub.js's
 * own remaining internal automatic resize handling.
 *
 * library-reader.js's EPUB logic lives entirely inside closure-scoped
 * functions (setEpubFontSize, wireEpubControls, queueEpubOperation)
 * that aren't exposed for direct unit testing, and extracting them
 * purely for testability would be a larger refactor than this fix
 * calls for. These are therefore structural/contract tests — they
 * assert the actual fix is present in the shipped source, which is
 * exactly what would silently regress if someone touched this code
 * later without knowing why it's there. The real, empirical
 * verification (does the real "Understanding the Ghana Stock Exchange"
 * EPUB actually stay visible through navigation/font-size/resize) is
 * the live QA in this phase's report, not these tests.
 *
 * Reading room (January 2027): the reader turns side-by-side pages again,
 * and offers scrolling as a choice. The blank-page failure that once ruled
 * side-by-side pages out was re-tested page by page with real pixels, and
 * checkEpubPagePainted() moves a device to scrolling if it ever recurs.
 * Changing the text size or margins now rebuilds the layout at the same
 * place, which replaces the earlier fontSize()-then-resize() pair.
 *
 * Run: node --test tests/frontend/
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SOURCE = fs.readFileSync(path.join(__dirname, '../../js/components/library-reader.js'), 'utf8');

function fnBody(name) {
  const start = SOURCE.indexOf(`function ${name}(`);
  assert.ok(start !== -1, `function ${name} must exist in library-reader.js`);
  let depth = 0;
  let i = SOURCE.indexOf('{', start);
  const bodyStart = i;
  for (; i < SOURCE.length; i++) {
    if (SOURCE[i] === '{') depth++;
    if (SOURCE[i] === '}') {
      depth--;
      if (depth === 0) break;
    }
  }
  return SOURCE.slice(bodyStart, i + 1);
}

test('changing the text size lays the book out again at the same place, through the shared queue, so pages are never measured against the old size', () => {
  assert.match(fnBody('setEpubFontSize'), /room\.setPref\('size'/, 'the size must go through the saved preferences, which report the change');
  const body = fnBody('onPreferenceChanged');
  assert.match(body, /epubRendition\.location/, 'must read the current place before rebuilding');
  assert.match(body, /queueEpubOperation\(\(\) => startEpubRendition\(cfi\)\)/, 'must rebuild at that place and through the queue; an unqueued rebuild can race a page turn');
});

test('wireEpubControls() does NOT register its own window resize listener — the blank-canvas root cause was TWO uncoordinated ones (this file\'s manual listener duplicating epub.js\'s own internal automatic one)', () => {
  const body = fnBody('wireEpubControls');
  assert.doesNotMatch(body, /window\.addEventListener\('resize',/, 'a manual window resize listener here would duplicate epub.js\'s own internal DefaultViewManager resize handling (confirmed in the vendored source) and race it — see this function\'s own comment for the full evidence');
});

test('every page turn goes through stepEpub(), which queues it, so a turn can never race another turn or a rebuild', () => {
  const step = fnBody('stepEpub');
  assert.match(step, /return queueEpubOperation\(\(\) => \{\s*if \(room\.prefs\.flow === 'scroll'\) return epubAdvancePage\(direction\);\s*return direction > 0 \? epubRendition\.next\(\) : epubRendition\.prev\(\);/, 'both layouts must turn inside the queue, and scrolling must move by a screen, not a whole chapter');
  const start = fnBody('startEpubRendition');
  assert.match(start, /next: \(\) => stepEpub\(1\)/);
  assert.match(start, /prev: \(\) => stepEpub\(-1\)/);
  assert.doesNotMatch(fnBody('wireEpubControls'), /epubRendition\.(next|prev)\(\)/, 'buttons and keys must not turn pages directly');
});

test('epubAdvancePage() — the \'scrolled-doc\'-flow page-turn implementation — only ever uses epub.js\'s own public manager.scrollBy()/rendition.next()/rendition.prev() APIs, never a raw scrollTop/scrollLeft assignment or any forced-repaint technique', () => {
  const body = fnBody('epubAdvancePage');
  assert.match(body, /manager\.scrollBy\(/, 'within-chapter page turns must go through epub.js\'s own public manager.scrollBy(), not a raw container.scrollTop assignment');
  assert.match(body, /epubRendition\.next\(\)/, 'reaching the bottom of a chapter must fall through to a real chapter transition via epubRendition.next()');
  assert.match(body, /epubRendition\.prev\(\)/, 'reaching the top of a chapter must fall through to a real chapter transition via epubRendition.prev()');
  assert.doesNotMatch(body, /\.scrollLeft\s*=/, 'must never manipulate scrollLeft directly — this reader no longer uses a horizontally-paginated flow');
  assert.doesNotMatch(body, /removeChild|insertBefore|appendChild/, 'must never detach/reattach the iframe — that technique was tried and rejected (it also destroys injected theme/CSS state); see openEpubReadSession()\'s own header comment on the flow choice');
  assert.doesNotMatch(body, /setTimeout|requestAnimationFrame/, 'epubAdvancePage() itself must contain no timing logic of its own — any wait for content to become visible must live in, and be bounded by, a dedicated, separately-tested function (waitForEpubChapterPaint()), not an inline delay here');
  assert.match(body, /waitForEpubChapterPaint\(\)/, 'a chapter transition (the atEdge branch) must verify the new content actually became visible before considering the navigation complete — see waitForEpubChapterPaint()\'s own header comment for why next()/prev() resolving is not by itself sufficient proof of that');
  assert.match(body, /if\s*\(!painted\)\s*throw/, 'if content never becomes visible within the bound, this must throw (so queueEpubOperation()\'s existing catch() surfaces the real render-error/Retry state), never silently return as if navigation succeeded');
});

test('waitForEpubChapterPaint() is a bounded, condition-checked wait for real painted content — never a fixed-duration delay used as the fix', () => {
  const body = fnBody('waitForEpubChapterPaint');
  assert.match(body, /EPUB_CHAPTER_PAINT_TIMEOUT_MS/, 'must be bounded by a real timeout constant, so a genuinely-failed transition can never hang the reader indefinitely');
  assert.match(body, /elementFromPoint\(/, 'must verify real paint/hit-testability (the same technique that root-caused this reader\'s original architecture bug), not just DOM/text presence — DOM text can be present while still not actually painted');
  assert.match(body, /getClientRects\(/, 'must check the real laid-out position of actual text nodes, not one fixed coordinate — a fixed point can land on whitespace/margin and produce a false "not painted" read even when real content is visible elsewhere on the page');
  assert.match(body, /resolve\(true\)/, 'must resolve true as soon as real content is confirmed');
  assert.match(body, /resolve\(false\)/, 'must resolve false (not reject, not hang) once the bound is reached with nothing ever confirmed, so the caller can surface a real error state');
});

test('wireEpubControls() wires the render-error Retry button through queueEpubOperation(), targeting lastKnownGoodCfi', () => {
  const body = fnBody('wireEpubControls');
  assert.match(body, /epubRenderRetryBtn/, 'must reference the retry button');
  assert.match(body, /queueEpubOperation\(\(\) => epubRendition\.display\(lastKnownGoodCfi/, 'retry must re-attempt display() at the last known-good position, through the same serialization queue as everything else');
});

test('queueEpubOperation() serializes calls through one chained promise and surfaces a real render-error state on rejection, rather than swallowing it silently', () => {
  const body = fnBody('queueEpubOperation');
  assert.match(body, /epubOperationChain\s*=\s*epubOperationChain\.then\(run,\s*run\)/, 'must chain onto the shared operation queue so two operations can never run concurrently');
  assert.match(body, /\.catch\(/, 'a rejected operation must be caught, not left to crash the chain');
  assert.match(body, /showEpubRenderError\(\)/, 'a genuine failure must surface the visible render-error state, never fail silently');
  assert.match(body, /hideEpubRenderError\(\)/, 'a successful operation must clear any previously-shown render-error state');
});

test('queueEpubOperation() races its operation against a bounded safety timeout, so the shared queue can never deadlock even if the operation\'s own promise never settles', () => {
  const body = fnBody('queueEpubOperation');
  assert.match(body, /Promise\.race\(\[attempt,\s*safetyTimeout\]\)/, 'must race the operation against an independent timeout — a pathological epub.js-internal failure found live can leave the operation\'s own promise never settling, which would otherwise block every operation queued after it forever, not just look stuck');
  assert.match(body, /setTimeout\(\(\) => \{/, 'the timeout must be a plain setTimeout, not itself chained to the (possibly permanently pending) operation promise');
});

test('tables are fitted before the pages are counted, and the count is taken again afterwards, so a chapter never ends on an empty page', () => {
  const body = fnBody('prepareEpubPage');
  const css = body.indexOf('writeEpubPageCss(doc)');
  const fit = body.indexOf('fitEpubTables(doc)');
  const recount = body.indexOf('contents.expand()');
  assert.ok(css !== -1 && fit > css && recount > fit, 'the order must be styles, tables, recount');
});

test('openEpubReadSession() wires the controls only after the first page is showing, so an early tap cannot race it', () => {
  const body = fnBody('openEpubReadSession');
  const shown = body.lastIndexOf('await startEpubRendition(');
  assert.ok(shown !== -1);
  assert.ok(body.indexOf('wireEpubControls()') > shown, 'wireEpubControls() must come after the first display');
  assert.ok(body.indexOf('room.ready()') > body.indexOf('wireEpubControls()'), 'the opening screen must lift only once the controls work');
});

test('handleEpubRelocated() records lastKnownGoodCfi and clears any render-error state on every real relocation — the self-healing half of the render-error fallback', () => {
  const body = fnBody('handleEpubRelocated');
  assert.match(body, /lastKnownGoodCfi = cfi/);
  assert.match(body, /hideEpubRenderError\(\)/);
});

test('the page styles are registered before the first chapter is displayed and stop images, tables and long words from widening the page', () => {
  const body = fnBody('startEpubRendition');
  const hook = body.indexOf('hooks.content.register(prepareEpubPage)');
  assert.ok(hook !== -1 && hook < body.indexOf('epubRendition.display('), 'even the first chapter must get them');
  const css = fnBody('epubPageCss');
  assert.match(css, /img, svg \{ max-width: 100% !important/);
  assert.match(css, /table \{ max-width: 100% !important/);
  assert.match(css, /overflow-wrap: break-word/);
  assert.match(css, /overflow: visible !important/, 'a box that hides its overflow cannot be split between pages and would be cut off');
});

test('a page whose words were laid out but not drawn is noticed, checked twice, and the device is moved to the scrolling layout', () => {
  assert.match(fnBody('handleEpubRelocated'), /checkEpubPagePainted\(\)/, 'every move must be checked, including jumps and the first page');
  const check = fnBody('checkEpubPagePainted');
  assert.match(check, /room\.setPref\('flow', 'scroll'\)/, 'the fallback is the scrolling layout');
  assert.match(check, /look\(true\)/);
  assert.match(check, /look\(false\)/, 'one early look must not be enough to change the layout');
  const painted = fnBody('epubPageIsPainted');
  assert.match(painted, /getClientRects\(/);
  assert.match(painted, /elementFromPoint\(/, 'text can be present in the document and still not be drawn');
});

test('the AI trigger button, panel title, panel aria-label, and composer label all say "Robayer AI", never the old "WealthLab AI"', () => {
  const html = fs.readFileSync(path.join(__dirname, '../../dashboard/read/index.html'), 'utf8');
  assert.doesNotMatch(html, /WealthLab AI/, 'no user-facing "WealthLab AI" branding should remain in the reader page');
  assert.match(html, /Ask Robayer AI/);
  assert.match(html, /Robayer AI Reading Assistant/);
  assert.match(html, />\s*<span aria-hidden="true">&#10022;<\/span> Robayer AI<\/h2>/);
});
