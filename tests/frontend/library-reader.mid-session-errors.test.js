/**
 * Controlled Library Reader - mid-session PDF error handling
 * regression tests. Real bug found during the pre-commit security
 * review of the earlier secure-reader work: the per-page shim
 * (createControlledPdfDocShim) throws when a page fetch fails - an
 * expired/revoked reader session, or the controlled_reader_enabled
 * kill switch being turned off mid-session (see routes/reader.ts's
 * flag check) - but renderPage() only cleared its `rendering` guard
 * on the SUCCESS path, and none of its three callers (goToPage,
 * setScale, refitAndRerender) caught the rejection. The result:
 * `rendering` stayed stuck `true` forever, which silently disabled
 * every further page turn/zoom/resize - no error shown, no console
 * message a customer would ever see, just a reader that stopped
 * responding. This is exactly the "unhandled promise rejection or
 * silent stall" the fix targets.
 *
 * These are structural/source tests for the same reason
 * library-reader.drawer-timing.test.js's are - this file's functions
 * are closure-scoped and not exposed for direct unit testing.
 *
 * Reading room (January 2027): the `rendering` guard is gone. Each draw
 * takes a ticket and an overtaken draw simply stops, so there is no flag
 * left to get stuck. A failed turn now shows a message over the page the
 * customer is on, instead of replacing the whole reader with an error.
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

test('renderPage() holds no lock that a failed page could leave closed: it uses a ticket, and an overtaken draw stops', () => {
  const body = fnBody('renderPage');
  assert.match(body, /renderTicket \+= 1;/);
  assert.match(body, /if \(ticket !== renderTicket\) return;/);
  assert.doesNotMatch(SOURCE, /\brendering\s*=\s*true/, 'the old on/off guard must not come back');
});

test('goToPage() catches a failed page and tells the customer, instead of letting it reject unhandled', () => {
  const body = fnBody('goToPage');
  assert.match(body, /try\s*\{[\s\S]*await renderPage\(currentPage\)[\s\S]*\}\s*catch\s*\(error\)\s*\{[\s\S]*room\.toast\(/);
});

test('setScale() catches a failed page and tells the customer, instead of letting it reject unhandled', () => {
  const body = fnBody('setScale');
  assert.match(body, /try\s*\{[\s\S]*await renderPage\(currentPage\)[\s\S]*\}\s*catch\s*\(error\)\s*\{[\s\S]*room\.toast\(/);
});

test('refitAndRerender() catches a failed page and tells the customer, instead of letting it reject unhandled', () => {
  const body = fnBody('refitAndRerender');
  assert.match(body, /try\s*\{[\s\S]*await pdfDoc\.getPage\(currentPage\)[\s\S]*await renderPage\(currentPage\)[\s\S]*\}\s*catch\s*\(error\)\s*\{[\s\S]*room\.toast\(/);
});
