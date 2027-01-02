/**
 * js/components/book-editions.js: the names and the default edition shown in
 * the library and the reading room.
 *
 * Run: node --test tests/frontend/
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SOURCE = fs.readFileSync(path.join(__dirname, '../../js/components/book-editions.js'), 'utf8');

function load(isPhone) {
  const window = { matchMedia: () => ({ matches: isPhone }) };
  vm.runInNewContext(SOURCE, { window });
  return window.RobayerEditions;
}

const print = { assetId: 'a', fileType: 'PDF', displayName: 'PDF edition' };
const phone = { assetId: 'b', fileType: 'PDF', displayName: 'Mobile PDF' };
const epub = { assetId: 'c', fileType: 'EPUB', displayName: 'EPUB edition' };

test('a phone opens the resizable edition, then the phone PDF; a computer opens the print PDF', () => {
  assert.equal(load(true).preferred([print, phone, epub]), epub);
  assert.equal(load(true).preferred([print, phone]), phone);
  assert.equal(load(false).preferred([phone, epub, print]), print);
  assert.equal(load(false).preferred([epub]), epub);
});

test('two PDFs of one book never share a name', () => {
  const editions = load(true);
  assert.equal(editions.describe(epub).name, 'Comfortable reading');
  assert.equal(editions.describe(phone).name, 'Phone PDF');
  assert.equal(editions.describe(print).name, 'Print PDF');
});

test('a cover tries its small copy first, then the full picture, then says it is missing', () => {
  const editions = load(true);
  const img = {};
  let missing = 0;
  const full = '/api/media/file/media/images/books/d6f6d574-5508-45b3-a4d7-3ee89231a11d.jpg';
  editions.showCover(img, full, () => { missing += 1; });
  assert.equal(img.src, '/assets/images/covers/d6f6d574-5508-45b3-a4d7-3ee89231a11d.webp');
  img.onerror();
  assert.equal(img.src, full);
  img.onerror();
  assert.equal(img.hidden, true);
  assert.equal(missing, 1);
});

test('the read link carries the purchase and the edition', () => {
  assert.equal(load(true).readUrl('RWL 1', epub), '/dashboard/read/?ref=RWL%201&assetId=c');
});
