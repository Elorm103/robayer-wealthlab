/**
 * Regression tests: js/components/fulfilment-status.js's browser-side
 * Meta Purchase event on the checkout callback page.
 *
 * The bug: js/main.js's loadMetaPixel() defines window.RobayerTracking
 * only after two sequential requests (site.json, then meta-pixel.js),
 * started on the same DOMContentLoaded as this page's first status
 * poll. For a purchase that was already verified when the customer
 * landed, the first poll returned "ready" before the tracking layer
 * existed, and trackPurchaseOnce() returned without sending anything.
 *
 * Same technique as main.affiliate-click.test.js: the real, unmodified
 * source files run in node:vm with stubbed window/document/fetch/
 * localStorage, plus a manual clock so the wait-and-timeout behaviour
 * is deterministic.
 *
 * Run: node --test tests/frontend/
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const REF = 'RWL-2026-000182';
const READY_STATUS = {
  status: 'ready',
  purchaseReference: REF,
  productTitle: 'Understanding the Ghana Stock Exchange',
  amountDisplay: 'GH₵49.99',
  assets: [],
  bundleUpsell: null,
};

function element() {
  const attributes = {};
  return {
    hidden: true,
    textContent: '',
    innerHTML: '',
    children: [],
    appendChild(child) {
      this.children.push(child);
    },
    setAttribute: (name, value) => {
      attributes[name] = value;
    },
    hasAttribute: (name) => Object.prototype.hasOwnProperty.call(attributes, name),
  };
}

const THROWING_STORAGE = {
  getItem() {
    throw new Error('SecurityError: storage disabled');
  },
  setItem() {
    throw new Error('QuotaExceededError');
  },
};

/**
 * storageMode: 'normal' (default), 'throws' (getItem/setItem throw), or
 * 'inaccessible' (merely reading the localStorage global throws, as when
 * the browser blocks site storage entirely).
 */
function createPage({ storage = {}, storageMode = 'normal' } = {}) {
  const listeners = {};
  const intervals = new Map();
  let nextTimerId = 1;
  let now = 0;
  const elements = {};
  const root = element();
  root.querySelector = (selector) => {
    if (selector === '[data-bundle-upsell]') return null;
    elements[selector] = elements[selector] || element();
    return elements[selector];
  };

  const localStorage = {
    getItem: (key) => (Object.prototype.hasOwnProperty.call(storage, key) ? storage[key] : null),
    setItem: (key, value) => {
      storage[key] = String(value);
    },
  };

  const window = {
    location: { search: `?ref=${REF}&t=test-access-token` },
    setTimeout: () => nextTimerId++,
    setInterval: (fn, ms) => {
      const id = nextTimerId++;
      intervals.set(id, { fn, ms });
      return id;
    },
    clearInterval: (id) => intervals.delete(id),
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
    sessionStorage: localStorage,
    URLSearchParams,
    fetch: async () => ({ ok: true, json: async () => ({ success: true, data: READY_STATUS }) }),
    Date: { now: () => now },
    console: { warn() {}, error() {} },
  };
  if (storageMode === 'inaccessible') {
    Object.defineProperty(sandbox, 'localStorage', {
      get() {
        throw new Error('SecurityError: access to localStorage is denied');
      },
    });
  } else {
    sandbox.localStorage = storageMode === 'throws' ? THROWING_STORAGE : localStorage;
  }
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../js/components/fulfilment-status.js'), 'utf8'), sandbox, {
    filename: 'fulfilment-status.js',
  });

  return {
    sandbox,
    storage,
    intervals,
    elements,
    /** Fires the given page events (DOMContentLoaded by default) and lets the first status poll resolve. */
    async load(events = ['DOMContentLoaded']) {
      for (const event of events) for (const handler of listeners[event] || []) handler();
      for (let i = 0; i < 10; i++) await new Promise((resolve) => setImmediate(resolve));
    },
    /** Advances the manual clock, running due interval callbacks. */
    advance(ms) {
      const target = now + ms;
      while (now < target && intervals.size > 0) {
        const step = Math.min(...[...intervals.values()].map((t) => t.ms));
        now += step;
        for (const [, timer] of [...intervals]) timer.fn();
      }
      now = target;
    },
    /** Installs a RobayerTracking layer that records calls. */
    installRecordingTracker() {
      const calls = [];
      window.RobayerTracking = { track: (...args) => calls.push(args) };
      return calls;
    },
  };
}

/** The exact event the unfixed code sent: same name, payload keys, values and event id. */
function assertPurchaseCall(call) {
  const [eventName, params, options] = call;
  assert.equal(call.length, 3);
  assert.equal(eventName, 'Purchase');
  assert.deepEqual(Object.keys(params), ['value', 'currency', 'content_name', 'transaction_id']);
  assert.deepEqual(Object.keys(options), ['eventId']);
  assert.equal(params.value, 49.99);
  assert.equal(params.currency, 'GHS');
  assert.equal(params.content_name, 'Understanding the Ghana Stock Exchange');
  assert.equal(params.transaction_id, REF);
  assert.equal(options.eventId, 'purchase:' + REF);
}

test('tracking layer already loaded: Purchase is sent once, immediately, with the purchase:{reference} event id', async () => {
  const page = createPage();
  const calls = page.installRecordingTracker();
  await page.load();

  assert.equal(calls.length, 1);
  assertPurchaseCall(calls[0]);
  assert.equal(page.storage['robayer_purchase_tracked_' + REF], '1');
  assert.equal(page.intervals.size, 0, 'no wait timer when the layer is already there');
});

test('the race: status is ready before the tracking layer loads, and Purchase is still sent once it appears', async () => {
  const page = createPage();
  await page.load();

  assert.equal(page.storage['robayer_purchase_tracked_' + REF], undefined, 'guard must not be set before sending');
  assert.equal(page.intervals.size, 1, 'waiting for the tracking layer');

  page.advance(1000);
  const calls = page.installRecordingTracker();
  page.advance(250);

  assert.equal(calls.length, 1);
  assertPurchaseCall(calls[0]);
  assert.equal(page.storage['robayer_purchase_tracked_' + REF], '1');
  assert.equal(page.intervals.size, 0, 'wait timer cleared after sending');

  page.advance(5000);
  assert.equal(calls.length, 1, 'never sent twice');
});

test('tracking layer never loads: gives up after 10 s, sends nothing, and leaves the guard unset for a later visit', async () => {
  const page = createPage();
  await page.load();

  page.advance(9750);
  assert.equal(page.intervals.size, 1, 'still waiting just before the timeout');
  page.advance(250);
  assert.equal(page.intervals.size, 0, 'stopped at the timeout');
  assert.equal(page.storage['robayer_purchase_tracked_' + REF], undefined);

  const calls = page.installRecordingTracker();
  page.advance(10000);
  assert.equal(calls.length, 0, 'nothing sent after giving up');
});

test('already tracked on an earlier visit: nothing is sent and no wait starts', async () => {
  const page = createPage({ storage: { ['robayer_purchase_tracked_' + REF]: '1' } });
  await page.load();
  assert.equal(page.intervals.size, 0);

  const calls = page.installRecordingTracker();
  page.advance(10000);
  assert.equal(calls.length, 0);
});

test('sent by another tab while this one waited: not sent again', async () => {
  const page = createPage();
  await page.load();

  page.storage['robayer_purchase_tracked_' + REF] = '1';
  const calls = page.installRecordingTracker();
  page.advance(250);

  assert.equal(calls.length, 0);
  assert.equal(page.intervals.size, 0);
});

test('end to end with the real meta-pixel.js loaded late: fbq receives Purchase with eventID purchase:{reference}', async () => {
  const page = createPage();
  await page.load();
  page.advance(500);

  const fbqCalls = [];
  const { sandbox } = page;
  sandbox.window.fbq = (...args) => fbqCalls.push(args); // predefined, so the base snippet skips loading fbevents.js
  sandbox.document.currentScript = { getAttribute: (name) => (name === 'data-pixel-id' ? '1556171269307402' : null) };
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../js/components/meta-pixel.js'), 'utf8'), sandbox, {
    filename: 'meta-pixel.js',
  });
  page.advance(250);

  const purchases = fbqCalls.filter((args) => args[0] === 'track' && args[1] === 'Purchase');
  assert.equal(purchases.length, 1);
  const [, , params, options] = purchases[0];
  assert.equal(params.value, 49.99);
  assert.equal(params.currency, 'GHS');
  assert.equal(params.transaction_id, REF);
  assert.deepEqual({ ...options }, { eventID: 'purchase:' + REF });
});

/** The ready state rendered completely: the downloads area got its content. */
function assertReadyRendered(page) {
  assert.equal(page.elements['[data-fulfilment-ready]'].hidden, false);
  assert.equal(page.elements['[data-fulfilment-downloads]'].children.length, 1, 'downloads area rendered after tracking');
}

for (const storageMode of ['throws', 'inaccessible']) {
  test(`localStorage ${storageMode}: the page still renders and Purchase is sent once (tracking layer already loaded)`, async () => {
    const page = createPage({ storageMode });
    const calls = page.installRecordingTracker();
    await page.load();

    assertReadyRendered(page);
    assert.equal(calls.length, 1);
    assertPurchaseCall(calls[0]);
    assert.equal(page.intervals.size, 0);
  });

  test(`localStorage ${storageMode}: the page still renders and Purchase is sent once (tracking layer loads late)`, async () => {
    const page = createPage({ storageMode });
    await page.load();

    assertReadyRendered(page);
    assert.equal(page.intervals.size, 1);
    const calls = page.installRecordingTracker();
    page.advance(250);
    page.advance(10000);

    assert.equal(calls.length, 1);
    assertPurchaseCall(calls[0]);
    assert.equal(page.intervals.size, 0);
  });
}

test('both page-init events fire (partials:loaded and DOMContentLoaded): one wait timer, one Purchase', async () => {
  const page = createPage();
  await page.load(['partials:loaded', 'DOMContentLoaded']);

  assert.equal(page.intervals.size, 1, 'no second concurrent interval');
  const calls = page.installRecordingTracker();
  page.advance(250);
  page.advance(10000);

  assert.equal(calls.length, 1);
  assertPurchaseCall(calls[0]);
  assert.equal(page.intervals.size, 0);
});
