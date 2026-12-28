/**
 * Business report — one page that answers "how did we do this week,
 * month or year?" for /admin/reports/ and its CSV downloads.
 *
 * Rules every figure follows:
 *   - A sale counts on the day it was PAID (verified_at). A checkout
 *     counts on the day it was STARTED (created_at).
 *   - Refunded orders are not sales; they are counted separately.
 *   - "Left after fees and ads" is sales minus Paystack fees minus ad
 *     spend. It is not profit: tax and other costs are not recorded.
 *   - Money is stored in the currency it was charged in. Dollar ad spend
 *     is shown in cedis only through a rate the admin has set, and the
 *     rate used is returned with the figures. With no rate, the cedi
 *     figures that depend on it are null, never a guess.
 *
 * Days are UTC, which is also Ghana time all year round.
 */

import type { Env } from '../../worker/env';
import type { Logger } from '../../utils/logger';
import { exclusiveEndDate, previousPeriod, type PeriodRange } from '../../utils/dateRange';
import { clampToTrackingStart } from '../../utils/analyticsConfig';
import { countryName, describeClient } from '../../utils/clientInfo';
import { toCsv, type CsvValue } from '../../utils/csv';
import { ANALYTICS_MODE_CLASSIFICATIONS, classificationPredicate, type AnalyticsMode } from './executiveDashboardService';
import { getMetaSyncStatus, type MetaSyncStatus } from './adPlatformSpendService';
import * as auditService from './auditService';

export const REPORT_GROUPS = ['day', 'week', 'month'] as const;
export type ReportGroup = (typeof REPORT_GROUPS)[number];

export function isReportGroup(value: unknown): value is ReportGroup {
  return typeof value === 'string' && (REPORT_GROUPS as readonly string[]).includes(value);
}

// ============================================================
// Periods
// ============================================================

/** First day of the period a date falls in. Weeks start on Monday. Accepts 'YYYY-MM-DD' or a full timestamp. */
export function periodStart(value: string, group: ReportGroup): string {
  const day = value.slice(0, 10);
  if (group === 'day') return day;
  if (group === 'month') return `${day.slice(0, 7)}-01`;
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}

/** Every period in the range, including the ones with no activity. */
export function periodsInRange(range: PeriodRange, group: ReportGroup): string[] {
  const periods: string[] = [];
  for (let day = range.from; day <= range.to; day = exclusiveEndDate(day)) {
    const start = periodStart(day, group);
    if (periods[periods.length - 1] !== start) periods.push(start);
  }
  return periods;
}

// ============================================================
// Pure aggregation
// ============================================================

export interface ReportOrderRow {
  createdAt: string;
  verifiedAt: string | null;
  status: string;
  amountPesewas: number;
  productTitle: string;
  userAgent: string | null;
  country: string | null;
  city: string | null;
  acquisitionSource: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  feePesewas: number | null;
  channel: string | null;
}

export interface ReportSpendRow {
  entryDate: string;
  campaignLabel: string;
  currency: string;
  amountMinorUnits: number;
}

export interface ReportFigures {
  checkouts: number;
  purchases: number;
  revenuePesewas: number;
  feesPesewas: number;
  /** null when there is dollar spend and no exchange rate has been set. */
  adSpendPesewas: number | null;
  leftoverPesewas: number | null;
}

export interface ReportPeriod extends ReportFigures {
  start: string;
  visitors: number;
}

export interface ReportTotals extends ReportFigures {
  visitors: number;
  bookViews: number;
  refunds: number;
  /** Sales whose Paystack fee was never recorded. Their fee counts as zero, so the page must say so. */
  salesWithoutFee: number;
  adPurchases: number;
  /** Ad spend divided by sales that came from an ad. null when either is unknown or zero. */
  costPerAdSalePesewas: number | null;
  adSpendByCurrency: { currency: string; amountMinorUnits: number }[];
}

export interface BreakdownItem {
  label: string;
  checkouts: number;
  purchases: number;
  revenuePesewas: number;
}

const AD_APPS: Record<string, string> = {
  fb: 'Facebook ad',
  facebook: 'Facebook ad',
  ig: 'Instagram ad',
  instagram: 'Instagram ad',
  wa: 'WhatsApp ad',
  whatsapp: 'WhatsApp ad',
  msg: 'Messenger ad',
  an: 'Ad in a partner app',
  th: 'Threads ad',
};

/** Plain words for where a checkout came from. Never guesses: an ad click that did not say which app is labelled exactly that. */
export function describeSource(row: Pick<ReportOrderRow, 'acquisitionSource' | 'utmSource' | 'utmMedium'>): string {
  const source = row.utmSource?.trim().toLowerCase() ?? '';
  if (row.acquisitionSource === 'affiliate') return 'Affiliate';
  if (row.acquisitionSource === 'paid') return AD_APPS[source] ?? 'Meta ad (app not recorded)';
  if (row.utmMedium?.trim().toLowerCase() === 'email') return 'Email';
  if (row.acquisitionSource === 'organic') return 'Search or social (free)';
  if (row.acquisitionSource === 'direct') return 'Came directly';
  return 'Not known';
}

const CHANNELS: Record<string, string> = { mobile_money: 'Mobile Money', card: 'Card', bank: 'Bank', bank_transfer: 'Bank transfer', ussd: 'USSD' };

function toPesewas(spend: ReportSpendRow[], usdRate: number | null): number | null {
  let total = 0;
  for (const row of spend) {
    if (row.amountMinorUnits === 0) continue;
    if (row.currency === 'GHS') total += row.amountMinorUnits;
    else if (row.currency === 'USD' && usdRate !== null) total += row.amountMinorUnits * usdRate;
    else return null;
  }
  return Math.round(total);
}

const inRange = (value: string | null, range: PeriodRange): value is string =>
  value !== null && value.slice(0, 10) >= range.from && value.slice(0, 10) <= range.to;

function figures(started: ReportOrderRow[], sales: ReportOrderRow[], spend: ReportSpendRow[], usdRate: number | null): ReportFigures {
  const revenuePesewas = sales.reduce((sum, r) => sum + r.amountPesewas, 0);
  const feesPesewas = sales.reduce((sum, r) => sum + (r.feePesewas ?? 0), 0);
  const adSpendPesewas = toPesewas(spend, usdRate);
  return {
    checkouts: started.length,
    purchases: sales.length,
    revenuePesewas,
    feesPesewas,
    adSpendPesewas,
    leftoverPesewas: adSpendPesewas === null ? null : revenuePesewas - feesPesewas - adSpendPesewas,
  };
}

function breakdown(started: ReportOrderRow[], sales: ReportOrderRow[], label: (row: ReportOrderRow) => string): BreakdownItem[] {
  const items = new Map<string, BreakdownItem>();
  const item = (row: ReportOrderRow): BreakdownItem => {
    const key = label(row);
    let found = items.get(key);
    if (!found) items.set(key, (found = { label: key, checkouts: 0, purchases: 0, revenuePesewas: 0 }));
    return found;
  };
  for (const row of started) item(row).checkouts++;
  for (const row of sales) {
    const found = item(row);
    found.purchases++;
    found.revenuePesewas += row.amountPesewas;
  }
  return [...items.values()].sort((a, b) => b.purchases - a.purchases || b.checkouts - a.checkouts || a.label.localeCompare(b.label));
}

export interface ReportBreakdowns {
  products: BreakdownItem[];
  sources: BreakdownItem[];
  devices: BreakdownItem[];
  browsers: BreakdownItem[];
  locations: BreakdownItem[];
  payments: BreakdownItem[];
  /** 24 rows, '00:00' to '23:00', by the hour the checkout was started or the sale was paid. */
  hours: BreakdownItem[];
}

export function aggregate(orders: ReportOrderRow[], spend: ReportSpendRow[], range: PeriodRange, group: ReportGroup, usdRate: number | null) {
  const started = orders.filter((r) => inRange(r.createdAt, range));
  const sales = orders.filter((r) => r.status === 'verified' && inRange(r.verifiedAt, range));
  const adPurchases = sales.filter((r) => r.acquisitionSource === 'paid').length;
  const total = figures(started, sales, spend, usdRate);

  const byPeriod = <T>(rows: T[], date: (row: T) => string): Map<string, T[]> => {
    const map = new Map<string, T[]>();
    for (const row of rows) {
      const key = periodStart(date(row), group);
      const list = map.get(key);
      if (list) list.push(row);
      else map.set(key, [row]);
    }
    return map;
  };
  const startedBy = byPeriod(started, (r) => r.createdAt);
  const salesBy = byPeriod(sales, (r) => r.verifiedAt as string);
  const spendBy = byPeriod(spend, (r) => r.entryDate);

  const currencies = new Map<string, number>();
  for (const row of spend) currencies.set(row.currency, (currencies.get(row.currency) ?? 0) + row.amountMinorUnits);

  const hours: BreakdownItem[] = Array.from({ length: 24 }, (_, h) => ({ label: `${String(h).padStart(2, '0')}:00`, checkouts: 0, purchases: 0, revenuePesewas: 0 }));
  for (const row of started) hours[Number(row.createdAt.slice(11, 13))]!.checkouts++;
  for (const row of sales) {
    const hour = hours[Number((row.verifiedAt as string).slice(11, 13))]!;
    hour.purchases++;
    hour.revenuePesewas += row.amountPesewas;
  }

  const breakdowns: ReportBreakdowns = {
    products: breakdown(started, sales, (r) => r.productTitle),
    sources: breakdown(started, sales, describeSource),
    devices: breakdown(started, sales, (r) => describeClient(r.userAgent).deviceName),
    browsers: breakdown(started, sales, (r) => describeClient(r.userAgent).browser),
    locations: breakdown(started, sales, (r) => [r.city, countryName(r.country)].filter(Boolean).join(', ') || 'Not recorded'),
    // Only a paid order has a payment method, so checkouts are left out.
    payments: breakdown([], sales, (r) => (r.channel ? (CHANNELS[r.channel] ?? r.channel) : 'Not recorded')),
    hours,
  };

  return {
    totals: {
      ...total,
      refunds: orders.filter((r) => r.status === 'refunded' && inRange(r.verifiedAt, range)).length,
      salesWithoutFee: sales.filter((r) => r.feePesewas === null && r.amountPesewas > 0).length,
      adPurchases,
      costPerAdSalePesewas: total.adSpendPesewas && adPurchases > 0 ? Math.round(total.adSpendPesewas / adPurchases) : null,
      adSpendByCurrency: [...currencies].map(([currency, amountMinorUnits]) => ({ currency, amountMinorUnits })),
    },
    periods: periodsInRange(range, group).map((start) => ({
      start,
      ...figures(startedBy.get(start) ?? [], salesBy.get(start) ?? [], spendBy.get(start) ?? [], usdRate),
    })),
    breakdowns,
  };
}

// ============================================================
// Reading the data
// ============================================================

async function loadOrders(env: Env, range: PeriodRange, mode: AnalyticsMode): Promise<ReportOrderRow[]> {
  const cls = classificationPredicate(ANALYTICS_MODE_CLASSIFICATIONS[mode], 'ps.data_classification');
  const to = exclusiveEndDate(range.to);
  const { results } = await env.DB.prepare(
    `SELECT ps.created_at AS createdAt, ps.verified_at AS verifiedAt, ps.status, ps.amount_pesewas AS amountPesewas,
            COALESCE(p.title, ps.product_title) AS productTitle, ps.client_user_agent AS userAgent,
            ps.client_country AS country, ps.client_city AS city, ps.acquisition_source AS acquisitionSource,
            ps.utm_source AS utmSource, ps.utm_medium AS utmMedium, TRIM(ps.utm_campaign) AS utmCampaign,
            pay.feePesewas, pay.channel
     FROM purchase_sessions ps
     LEFT JOIN products p ON p.slug = ps.product_slug
     LEFT JOIN (
       SELECT purchase_session_id, SUM(fee_pesewas) AS feePesewas,
              MAX(CASE WHEN json_valid(gateway_response) THEN json_extract(gateway_response, '$.data.channel') END) AS channel
       FROM payment_transactions WHERE status = 'success' GROUP BY purchase_session_id
     ) pay ON pay.purchase_session_id = ps.id
     WHERE ((ps.created_at >= ? AND ps.created_at < ?) OR (ps.verified_at >= ? AND ps.verified_at < ?)) AND ${cls.sql}`
  )
    .bind(range.from, to, range.from, to, ...cls.params)
    .all<ReportOrderRow>();
  return results;
}

async function loadSpend(env: Env, range: PeriodRange): Promise<ReportSpendRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT entry_date AS entryDate, campaign_label AS campaignLabel, currency, amount_minor_units AS amountMinorUnits
     FROM ad_spend_effective WHERE entry_date >= ? AND entry_date <= ?`
  )
    .bind(range.from, range.to)
    .all<ReportSpendRow>();
  return results;
}

/** Same definition as the Sales Funnel on the Analytics page: distinct browser sessions that viewed any page. */
async function loadVisitors(env: Env, range: PeriodRange, group: ReportGroup): Promise<{ total: number; bookViews: number; byPeriod: Map<string, number> }> {
  const period = { day: `substr(created_at, 1, 10)`, week: `date(created_at, 'weekday 0', '-6 days')`, month: `substr(created_at, 1, 7) || '-01'` }[group];
  const where = `WHERE event_type IN ('page_view', 'product_view') AND created_at >= ? AND created_at < ?`;
  const from = clampToTrackingStart(range).range.from;
  const to = exclusiveEndDate(range.to);
  const [total, rows] = await Promise.all([
    env.DB.prepare(
      `SELECT COUNT(DISTINCT session_id) AS visitors, COALESCE(SUM(event_type = 'product_view'), 0) AS bookViews FROM analytics_events ${where}`
    )
      .bind(from, to)
      .first<{ visitors: number; bookViews: number }>(),
    env.DB.prepare(`SELECT ${period} AS period, COUNT(DISTINCT session_id) AS visitors FROM analytics_events ${where} GROUP BY period`)
      .bind(from, to)
      .all<{ period: string; visitors: number }>(),
  ]);
  return { total: total?.visitors ?? 0, bookViews: total?.bookViews ?? 0, byPeriod: new Map(rows.results.map((r) => [r.period, r.visitors])) };
}

export interface CampaignRow {
  campaignId: string;
  campaignName: string;
  currency: string;
  amountMinorUnits: number;
  impressions: number;
  linkClicks: number;
  /** Sales in our own records whose ad link carried this campaign's number. */
  purchases: number;
  revenuePesewas: number;
  /** What Meta itself claims. Differs from ours because Meta counts views as well as clicks. */
  reportedPurchases: number;
}

async function loadCampaigns(env: Env, range: PeriodRange, orders: ReportOrderRow[]): Promise<CampaignRow[]> {
  const { results } = await env.DB.prepare(
    `SELECT campaign_id AS campaignId, MAX(campaign_name) AS campaignName, currency, SUM(amount_minor_units) AS amountMinorUnits,
            SUM(impressions) AS impressions, SUM(link_clicks) AS linkClicks, SUM(reported_purchases) AS reportedPurchases
     FROM ad_platform_spend_daily WHERE entry_date >= ? AND entry_date <= ?
     GROUP BY COALESCE(NULLIF(campaign_id, ''), campaign_name), currency ORDER BY amountMinorUnits DESC`
  )
    .bind(range.from, range.to)
    .all<Omit<CampaignRow, 'purchases' | 'revenuePesewas'>>();

  return results.map((c) => {
    const keys = [c.campaignId, c.campaignName].filter(Boolean).map((k) => k.toLowerCase());
    const sales = orders.filter((o) => o.status === 'verified' && inRange(o.verifiedAt, range) && o.utmCampaign && keys.includes(o.utmCampaign.toLowerCase()));
    return { ...c, purchases: sales.length, revenuePesewas: sales.reduce((sum, o) => sum + o.amountPesewas, 0) };
  });
}

// ============================================================
// Exchange rate
// ============================================================

const RATE_KEY = 'report_usd_ghs_rate';

export interface ExchangeRate {
  value: number | null;
  updatedAt: string | null;
}

/** Bounds only catch a slipped decimal point; they are not a view on what the cedi should be worth. */
export function isValidRate(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 1 && value <= 100;
}

async function getExchangeRate(env: Env): Promise<ExchangeRate> {
  const row = await env.DB.prepare(`SELECT value, updated_at AS updatedAt FROM site_settings WHERE key = ?`).bind(RATE_KEY).first<{ value: string; updatedAt: string }>();
  const value = row ? Number(row.value) : null;
  return isValidRate(value) ? { value, updatedAt: row?.updatedAt ?? null } : { value: null, updatedAt: null };
}

export async function setExchangeRate(env: Env, logger: Logger, adminId: number, rate: number): Promise<void> {
  const before = await getExchangeRate(env);
  await env.DB.prepare(
    `INSERT INTO site_settings (key, value, updated_by, updated_at) VALUES (?, ?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at`
  )
    .bind(RATE_KEY, JSON.stringify(rate), adminId)
    .run();
  await auditService.record(env, logger, {
    actorType: 'admin',
    actorId: adminId,
    action: 'settings.updated',
    entityType: 'site_settings',
    metadata: { key: RATE_KEY, before: before.value, after: rate },
  });
}

// ============================================================
// The report
// ============================================================

export interface BusinessReport {
  range: PeriodRange;
  previousRange: PeriodRange;
  group: ReportGroup;
  usdRate: ExchangeRate;
  metaSync: MetaSyncStatus;
  totals: ReportTotals;
  previous: ReportFigures;
  periods: ReportPeriod[];
  breakdowns: ReportBreakdowns;
  campaigns: CampaignRow[];
}

export async function getBusinessReport(env: Env, range: PeriodRange, group: ReportGroup, mode: AnalyticsMode): Promise<BusinessReport> {
  const previousRange = previousPeriod(range);
  const [orders, spend, previousOrders, previousSpend, visitors, usdRate, metaSync] = await Promise.all([
    loadOrders(env, range, mode),
    loadSpend(env, range),
    loadOrders(env, previousRange, mode),
    loadSpend(env, previousRange),
    loadVisitors(env, range, group),
    getExchangeRate(env),
    getMetaSyncStatus(env),
  ]);
  const { totals, periods, breakdowns } = aggregate(orders, spend, range, group, usdRate.value);
  const { checkouts, purchases, revenuePesewas, feesPesewas, adSpendPesewas, leftoverPesewas } = aggregate(previousOrders, previousSpend, previousRange, 'month', usdRate.value).totals;

  return {
    range,
    previousRange,
    group,
    usdRate,
    metaSync,
    totals: { ...totals, visitors: visitors.total, bookViews: visitors.bookViews },
    previous: { checkouts, purchases, revenuePesewas, feesPesewas, adSpendPesewas, leftoverPesewas },
    periods: periods.map((p) => ({ ...p, visitors: visitors.byPeriod.get(p.start) ?? 0 })),
    breakdowns,
    campaigns: await loadCampaigns(env, range, orders),
  };
}

// ============================================================
// Downloads
// ============================================================

const cedis = (pesewas: number | null): number | null => (pesewas === null ? null : Math.round(pesewas) / 100);

export function summaryCsv(report: BusinessReport): string {
  const line = (label: string, f: ReportFigures & { visitors: number }): CsvValue[] => [
    label,
    f.visitors,
    f.checkouts,
    f.purchases,
    cedis(f.revenuePesewas),
    cedis(f.feesPesewas),
    cedis(f.adSpendPesewas),
    cedis(f.leftoverPesewas),
  ];
  const header = { day: 'Day', week: 'Week starting (Monday)', month: 'Month starting' }[report.group];
  return toCsv(
    [header, 'Visitors', 'Checkouts started', 'Sales', 'Sales (GHS)', 'Paystack fees (GHS)', 'Ad spend (GHS)', 'Left after fees and ads (GHS)'],
    [...report.periods.map((p) => line(p.start, p)), line('Total', report.totals)]
  );
}

const SECTIONS: [keyof ReportBreakdowns, string][] = [
  ['products', 'Book'],
  ['sources', 'Where buyers came from'],
  ['devices', 'Device'],
  ['browsers', 'App or browser'],
  ['locations', 'Location'],
  ['payments', 'Payment method'],
  ['hours', 'Hour of day (GMT)'],
];

export function breakdownCsv(report: BusinessReport): string {
  return toCsv(
    ['Section', 'Item', 'Checkouts started', 'Sales', 'Sales (GHS)'],
    SECTIONS.flatMap(([key, title]) => report.breakdowns[key].map((i): CsvValue[] => [title, i.label, key === 'payments' ? null : i.checkouts, i.purchases, cedis(i.revenuePesewas)]))
  );
}
