/**
 * Tests: js/components/fulfilment-status.js's post-purchase "next book"
 * card on the checkout callback page.
 *
 * Same technique as fulfilment-status.purchase-tracking.test.js: the
 * real, unmodified source runs in node:vm with stubbed
 * window/document/fetch/storage.
 *
 * Run: node --test tests/frontend/*.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const REF = 'RWL-2026-000190';
const NEXT_BOOK = {
  slug: 'treasury-bills-made-simple',
  title: 'Treasury Bills Made Simple',
  pitch: "Treasury Bills are Ghana's lower-risk, fixed-return option.",
  priceDisplay: 'GH₵39.99',
  regularPriceDisplay: 'GH₵50.00',
};

function element() {
  const attributes = {};
  const children = {};
  return {
    hidden: true,
    textContent: '',
    innerHTML: '',
    href: '#',
    children: [],
    appendChild(child) {
      this.children.push(child);
    },
    setAttribute: (name, value) => {
      attributes[name] = value;
    },
    hasAttribute: (name) => Object.prototype.hasOwnProperty.call(attributes, name),
    querySelector(selector) {
      children[selector] = children[selector] || element();
      return children[selector];
    },
  };
}

function createPage(status, { sessionStorageThrows = false } = {}) {
  const listeners = {};
  const elements = {};
  const root = element();
  root.querySelector = (selector) => {
    if (selector === '[data-bundle-upsell]') return null;
    elements[selector] = elements[selector] || element();
    return elements[selector];
  };
  const storage = {};
  const localStorage = {
    getItem: (key) => (Object.prototype.hasOwnProperty.call(storage, key) ? storage[key] : null),
    setItem: (key, value) => {
      storage[key] = String(value);
    },
  };
  const throwingStorage = {
    getItem() {
      throw new Error('SecurityError: storage disabled');
    },
    setItem() {
      throw new Error('SecurityError: storage disabled');
    },
  };
  const calls = [];
  const window = {
    location: { search: `?ref=${REF}&t=test-access-token` },
    setTimeout: () => 1,
    setInterval: () => 1,
    clearInterval: () => {},
    RobayerTracking: { track: (...args) => calls.push(args) },
  };
  window.window = window;
  const document = {
    querySelector: (selector) => (selector === '[data-fulfilment-root]' ? root : null),
    addEventListener: (event, handler) => {
      listeners[event] = listeners[event] || [];
      listeners[event].push(handler);
    },
    createElement: () => element(),
  };
  const sandbox = {
    window,
    document,
    localStorage,
    sessionStorage: sessionStorageThrows ? throwingStorage : localStorage,
    URLSearchParams,
    fetch: async () => ({ ok: true, json: async () => ({ success: true, data: status }) }),
    Date: { now: () => 0 },
    console: { warn() {}, error() {} },
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../js/components/fulfilment-status.js'), 'utf8'), sandbox, {
    filename: 'fulfilment-status.js',
  });
  return {
    calls,
    elements,
    async load() {
      for (const handler of listeners.DOMContentLoaded || []) handler();
      for (let i = 0; i < 10; i++) await new Promise((resolve) => setImmediate(resolve));
    },
  };
}

function readyStatus(nextBook) {
  return {
    status: 'ready',
    purchaseReference: REF,
    productTitle: 'Understanding the Ghana Stock Exchange',
    amountDisplay: 'GH₵49.99',
    assets: [],
    bundleUpsell: null,
    nextBook,
  };
}

test('shows the next book card with title, reason, sale price, regular price and a link to its page', async () => {
  const page = createPage(readyStatus(NEXT_BOOK));
  await page.load();

  const card = page.elements['[data-next-book]'];
  assert.equal(card.hidden, false);
  assert.equal(card.querySelector('[data-next-book-title]').textContent, 'Treasury Bills Made Simple');
  assert.equal(card.querySelector('[data-next-book-pitch]').textContent, NEXT_BOOK.pitch);
  assert.equal(card.querySelector('[data-next-book-price]').textContent, 'GH₵39.99');
  assert.equal(card.querySelector('[data-next-book-regular]').textContent, 'GH₵50.00');
  assert.equal(card.querySelector('[data-next-book-regular]').hidden, false);
  assert.equal(card.querySelector('[data-next-book-cta]').href, '/books/treasury-bills-made-simple/');
  assert.equal(card.querySelector('[data-next-book-cta]').textContent, 'See Treasury Bills Made Simple');

  const viewed = page.calls.filter(([name]) => name === 'NextBookViewed');
  assert.equal(viewed.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(viewed[0][1])), {
    content_ids: ['treasury-bills-made-simple'],
    content_name: 'Treasury Bills Made Simple',
  });
});

test('keeps the regular price hidden when no sale is live', async () => {
  const page = createPage(readyStatus({ ...NEXT_BOOK, priceDisplay: 'GH₵50.00', regularPriceDisplay: null }));
  await page.load();

  const card = page.elements['[data-next-book]'];
  assert.equal(card.hidden, false);
  assert.equal(card.querySelector('[data-next-book-regular]').hidden, true);
});

test('leaves the card hidden when the server sends no suggestion', async () => {
  const page = createPage(readyStatus(null));
  await page.load();

  assert.equal(page.elements['[data-next-book]'].hidden, true);
  assert.equal(page.calls.filter(([name]) => name === 'NextBookViewed').length, 0);
});

test('still shows the card and still sends Purchase when the browser blocks sessionStorage', async () => {
  const page = createPage(readyStatus(NEXT_BOOK), { sessionStorageThrows: true });
  await page.load();

  assert.equal(page.elements['[data-next-book]'].hidden, false);
  assert.equal(page.calls.filter(([name]) => name === 'Purchase').length, 1);
});
