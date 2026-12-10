/**
 * Treasury bill calculator: the arithmetic, the stale-rates notice, and
 * the rates printed on the page itself.
 *
 * Run: node --test tests/frontend/
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '../..');
const page = fs.readFileSync(path.join(root, 'calculators/treasury-bills/index.html'), 'utf8');

function load() {
  const sandbox = { window: {}, document: { addEventListener: () => {} } };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/components/calculator-treasury-bills.js'), 'utf8'), sandbox);
  return sandbox.window.RobayerTreasuryBills;
}

test('interest is the yearly rate for the share of the year the bill runs', () => {
  const { treasuryBillInterest } = load();
  assert.equal(treasuryBillInterest(1000, 4.73, 91).toFixed(3), '11.825');
  assert.equal(treasuryBillInterest(1000, 6.1004, 182).toFixed(2), '30.50');
  assert.equal(treasuryBillInterest(1000, 9.4198, 364).toFixed(2), '94.20');
  assert.equal(treasuryBillInterest(1000, 0, 364), 0);
});

test('rates are flagged once they are more than two weeks old', () => {
  const { isStale } = load();
  assert.equal(isStale('2026-12-07', new Date('2026-12-10T12:00:00Z')), false);
  assert.equal(isStale('2026-12-07', new Date('2026-12-21T00:00:00Z')), false);
  assert.equal(isStale('2026-12-07', new Date('2026-12-22T12:00:00Z')), true);
});

test("each row's shown rates match its data, and discount and interest agree", () => {
  const rows = [...page.matchAll(/<tr data-days="(\d+)" data-rate="([\d.]+)"><td>(\d+) days<\/td><td>([\d.]+)%<\/td><td>([\d.]+)%<\/td><\/tr>/g)];
  assert.deepEqual(rows.map((r) => r[1]), ['91', '182', '364']);
  for (const [, days, rate, shownDays, discount, shownRate] of rows) {
    assert.equal(shownDays, days);
    assert.equal(Number(rate).toFixed(2), shownRate);
    const fromDiscount = Number(discount) / (1 - ((Number(discount) / 100) * Number(days)) / 364);
    assert.ok(Math.abs(fromDiscount - Number(rate)) < 0.02, `${days}-day rates disagree`);
  }
});

test('the date shown to readers matches the date the stale check uses', () => {
  const shown = page.match(/<time datetime="([\d-]+)">/)[1];
  const used = page.match(/data-issue-date="([\d-]+)"/)[1];
  assert.equal(shown, used);
});
