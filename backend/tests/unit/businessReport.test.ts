/**
 * Unit tests: the pure parts of the business report — periods,
 * aggregation, device wording, CSV safety, and reading Meta's rows.
 */
import { describe, it, expect } from 'vitest';
import { aggregate, describeSource, isValidRate, isValidTaxPercent, periodStart, periodsInRange, type ReportOrderRow, type ReportSpendRow } from '../../services/admin/businessReportService';
import { mapMetaInsightsRow, parseImportRows } from '../../services/admin/adPlatformSpendService';
import { describeClient, describeLocation } from '../../utils/clientInfo';
import { toCsv } from '../../utils/csv';

function order(overrides: Partial<ReportOrderRow> = {}): ReportOrderRow {
  return {
    createdAt: '2026-12-07 09:15:00',
    verifiedAt: '2026-12-07 09:20:00',
    status: 'verified',
    amountPesewas: 5000,
    productTitle: 'Book A',
    userAgent: null,
    country: null,
    city: null,
    acquisitionSource: 'direct',
    utmSource: null,
    utmMedium: null,
    utmCampaign: null,
    feePesewas: 100,
    channel: 'mobile_money',
    ...overrides,
  };
}
const usd = (entryDate: string, amountMinorUnits: number): ReportSpendRow => ({ entryDate, campaignLabel: 'c', currency: 'USD', amountMinorUnits, beforeTax: false });
const costs = (usdRate: number | null = null, adTaxPercent = 0) => ({ usdRate, adTaxPercent });
const DECEMBER = { from: '2026-12-01', to: '2026-12-31' };

describe('periods', () => {
  it('starts weeks on Monday, including for a Sunday and across a year end', () => {
    expect(periodStart('2026-12-28 23:59:59', 'week')).toBe('2026-12-28');
    expect(periodStart('2026-12-27', 'week')).toBe('2026-12-21');
    expect(periodStart('2027-01-02', 'week')).toBe('2026-12-28');
  });

  it('lists periods that had no activity', () => {
    expect(periodsInRange({ from: '2026-11-30', to: '2027-01-01' }, 'month')).toEqual(['2026-11-01', '2026-12-01', '2027-01-01']);
    expect(periodsInRange(DECEMBER, 'day')).toHaveLength(31);
  });
});

describe('aggregate', () => {
  it('counts a sale on the day it was paid and a checkout on the day it was started', () => {
    const late = order({ createdAt: '2026-12-07 23:58:00', verifiedAt: '2026-12-08 00:03:00' });
    const { periods, totals } = aggregate([late], [], DECEMBER, 'day', costs());
    expect(periods.find((p) => p.start === '2026-12-07')).toMatchObject({ checkouts: 1, purchases: 0 });
    expect(periods.find((p) => p.start === '2026-12-08')).toMatchObject({ checkouts: 0, purchases: 1, revenuePesewas: 5000 });
    expect(totals).toMatchObject({ checkouts: 1, purchases: 1 });
  });

  it('never counts pending, failed or refunded orders as sales', () => {
    const { totals } = aggregate([order(), order({ status: 'refunded' }), order({ status: 'pending', verifiedAt: null }), order({ status: 'failed', verifiedAt: null })], [], DECEMBER, 'month', costs());
    expect(totals).toMatchObject({ checkouts: 4, purchases: 1, revenuePesewas: 5000, refunds: 1 });
  });

  it('leaves cedi figures empty when dollar spend has no exchange rate', () => {
    const { totals } = aggregate([order()], [usd('2026-12-07', 200)], DECEMBER, 'month', costs());
    expect(totals.adSpendPesewas).toBeNull();
    expect(totals.profitPesewas).toBeNull();
    expect(totals.costPerAdSalePesewas).toBeNull();
    expect(totals.adSpendByCurrency).toEqual([{ currency: 'USD', amountMinorUnits: 200 }]);
  });

  it('converts dollar spend with the saved rate and takes fees and ads off sales', () => {
    const { totals } = aggregate([order({ acquisitionSource: 'paid' })], [usd('2026-12-07', 200)], DECEMBER, 'month', costs(12.5));
    expect(totals).toMatchObject({ adSpendPesewas: 2500, profitPesewas: 5000 - 100 - 2500, adPurchases: 1, costPerAdSalePesewas: 2500 });
  });

  it("adds Meta's tax to Meta's own figures but not to amounts typed by hand", () => {
    const spend = [{ ...usd('2026-12-07', 200), beforeTax: true }, usd('2026-12-08', 100)];
    const { totals } = aggregate([order()], spend, DECEMBER, 'month', costs(10, 20));
    // $2.00 + 20% tax + $1.00, at 10 cedis to the dollar.
    expect(totals).toMatchObject({ adSpendPesewas: 3400, adTaxPesewas: 400, profitPesewas: 5000 - 100 - 3400 });
  });

  it('reports a loss as a figure below zero', () => {
    expect(aggregate([order()], [usd('2026-12-07', 1000)], DECEMBER, 'month', costs(12.5)).totals.profitPesewas).toBe(5000 - 100 - 12500);
  });

  it('counts ad sales on days with no ad spend recorded', () => {
    const rows = [order({ acquisitionSource: 'paid' }), order({ acquisitionSource: 'paid', verifiedAt: '2026-12-09 10:00:00' }), order()];
    expect(aggregate(rows, [usd('2026-12-07', 100)], DECEMBER, 'month', costs(12)).totals.adPurchasesWithoutSpend).toBe(1);
  });

  it('never converts a currency it has no rate for', () => {
    expect(aggregate([], [{ ...usd('2026-12-07', 200), currency: 'EUR' }], DECEMBER, 'month', costs(12.5)).totals.adSpendPesewas).toBeNull();
  });

  it('makes every breakdown add up to the totals', () => {
    const rows = [order(), order({ productTitle: 'Book B', country: 'GH', city: 'Kumasi' }), order({ status: 'pending', verifiedAt: null })];
    const { breakdowns } = aggregate(rows, [], DECEMBER, 'month', costs());
    for (const items of Object.values(breakdowns)) expect(items.reduce((n, i) => n + i.purchases, 0)).toBe(2);
    expect(breakdowns.locations.map((l) => l.label)).toEqual(['Not recorded', 'Kumasi, Ghana']);
    expect(breakdowns.hours).toHaveLength(24);
  });

  it('reports sales whose fee was never recorded', () => {
    expect(aggregate([order({ feePesewas: null })], [], DECEMBER, 'month', costs()).totals.salesWithoutFee).toBe(1);
  });
});

describe('wording', () => {
  it('names the app only when the ad link said which one', () => {
    expect(describeSource({ acquisitionSource: 'paid', utmSource: 'wa', utmMedium: 'paid' })).toBe('WhatsApp ad');
    expect(describeSource({ acquisitionSource: 'paid', utmSource: null, utmMedium: null })).toBe('Meta ad (app not recorded)');
    expect(describeSource({ acquisitionSource: null, utmSource: null, utmMedium: null })).toBe('Not known');
  });

  it('describes phones, in-app browsers and computers', () => {
    expect(describeClient('Mozilla/5.0 (iPhone; CPU iPhone OS 26_6 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 [FBAN/FBIOS;FBAV/500.0]')).toEqual({ device: 'Phone', deviceName: 'iPhone', os: 'iOS 26.6', browser: 'Facebook app' });
    expect(describeClient('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36')).toMatchObject({ deviceName: 'Android phone', os: 'Android', browser: 'Chrome' });
    expect(describeClient('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36')).toMatchObject({ deviceName: 'Windows computer', browser: 'Chrome' });
    expect(describeClient(null).deviceName).toBe('Not recorded');
  });

  it('describes a location, or says nothing', () => {
    expect(describeLocation('GH', 'Accra')).toBe('Accra, Ghana');
    expect(describeLocation('XX', null)).toBeNull();
  });
});

describe('toCsv', () => {
  it('quotes awkward text and stops it running as a formula, leaving real numbers alone', () => {
    expect(toCsv(['a'], [['=1+1'], ['x, "y"'], [-5], [null]])).toBe('\uFEFFa\r\n\'=1+1\r\n"x, ""y"""\r\n-5\r\n\r\n');
  });
});

describe('ad spend rows', () => {
  it('reads a Meta row and counts purchases once', () => {
    expect(
      mapMetaInsightsRow({ campaign_id: '1', campaign_name: 'C', account_currency: 'USD', date_start: '2026-12-07', spend: '4.97', impressions: '10', actions: [{ action_type: 'purchase', value: '2' }, { action_type: 'omni_purchase', value: '2' }] })
    ).toEqual({ entryDate: '2026-12-07', campaignId: '1', campaignName: 'C', amountMinorUnits: 497, currency: 'USD', impressions: 10, linkClicks: 0, reportedPurchases: 2 });
    expect(mapMetaInsightsRow({ campaign_name: 'C', account_currency: 'USD', date_start: '2026-12-07', spend: 'x' })).toBeNull();
  });

  const row = { entryDate: '2026-12-07', campaignId: '1', campaignName: 'C', amountMinorUnits: 100, currency: 'USD' };
  it('adds up ad-level rows and refuses the whole file for one bad row', () => {
    expect(parseImportRows([row, row])).toHaveLength(1);
    expect(parseImportRows([row, row])?.[0]?.amountMinorUnits).toBe(200);
    expect(parseImportRows([row, { ...row, amountMinorUnits: -1 }])).toBeNull();
    expect(parseImportRows([row, { ...row, entryDate: '2026-13-01' }])).toBeNull();
    expect(parseImportRows([])).toBeNull();
  });

  it('accepts only a sensible exchange rate', () => {
    expect([12.4, 0, 1240, NaN, '12.4'].map(isValidRate)).toEqual([true, false, false, false, false]);
    expect([0, 20, -1, 51, '20'].map(isValidTaxPercent)).toEqual([true, true, false, false, false]);
  });
});
