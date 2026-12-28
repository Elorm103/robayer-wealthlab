/**
 * Advertising spend copied from the platform itself, per campaign per
 * day (migration 0066). Two ways in, one storage rule:
 *
 *   - syncMetaAdSpend(): reads Meta's Marketing API. Needs two secrets,
 *     META_ADS_ACCESS_TOKEN (a token limited to `ads_read`) and
 *     META_AD_ACCOUNT_ID. Without them it reports "not connected".
 *   - importSpendRows(): rows an admin exported from Ads Manager.
 *
 * Both REPLACE the days they cover, inside one D1 batch, so running
 * either twice can never count spend twice. This reads from Meta only;
 * nothing here can change an ad, a budget or a payment.
 */

import type { Env } from '../../worker/env';
import type { Logger } from '../../utils/logger';
import * as auditService from './auditService';
import { isValidCurrency, isValidEntryDate } from './adSpendService';

export interface PlatformSpendRow {
  entryDate: string;
  campaignId: string;
  campaignName: string;
  amountMinorUnits: number;
  currency: string;
  impressions: number;
  linkClicks: number;
  reportedPurchases: number;
}

const SYNC_ACTION = 'ad_spend.meta_sync';
const INSERT_SQL = `INSERT INTO ad_platform_spend_daily
  (source, entry_date, campaign_id, campaign_name, amount_minor_units, currency, impressions, link_clicks, reported_purchases, origin)
  VALUES ('meta', ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

function insertStatements(env: Env, rows: PlatformSpendRow[], origin: 'api' | 'file'): D1PreparedStatement[] {
  const insert = env.DB.prepare(INSERT_SQL);
  return rows.map((r) =>
    insert.bind(r.entryDate, r.campaignId, r.campaignName, r.amountMinorUnits, r.currency, r.impressions, r.linkClicks, r.reportedPurchases, origin)
  );
}

// ============================================================
// Meta Marketing API
// ============================================================

export function isMetaAdsConnected(env: Env): boolean {
  return Boolean(env.META_ADS_ACCESS_TOKEN && env.META_AD_ACCOUNT_ID);
}

interface MetaInsightsRow {
  campaign_id?: string;
  campaign_name?: string;
  account_currency?: string;
  date_start?: string;
  spend?: string;
  impressions?: string;
  inline_link_clicks?: string;
  actions?: { action_type?: string; value?: string }[];
}

interface MetaInsightsPage {
  data?: MetaInsightsRow[];
  paging?: { cursors?: { after?: string }; next?: string };
  error?: { message?: string; code?: number };
}

function toCount(value: string | undefined): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

/** Meta lists one purchase under several action types; `omni_purchase` already covers the others, so only one is ever read. */
function purchasesFrom(actions: MetaInsightsRow['actions']): number {
  for (const type of ['omni_purchase', 'purchase', 'offsite_conversion.fb_pixel_purchase']) {
    const match = actions?.find((a) => a.action_type === type);
    if (match) return toCount(match.value);
  }
  return 0;
}

export function mapMetaInsightsRow(row: MetaInsightsRow): PlatformSpendRow | null {
  const amount = Number(row.spend);
  if (!isValidEntryDate(row.date_start) || !isValidCurrency(row.account_currency) || !Number.isFinite(amount) || amount < 0) return null;
  return {
    entryDate: row.date_start,
    campaignId: row.campaign_id ?? '',
    campaignName: (row.campaign_name ?? 'Unnamed campaign').slice(0, 200),
    amountMinorUnits: Math.round(amount * 100),
    currency: row.account_currency,
    impressions: toCount(row.impressions),
    linkClicks: toCount(row.inline_link_clicks),
    reportedPurchases: purchasesFrom(row.actions),
  };
}

const MAX_PAGES = 20;

async function fetchMetaInsights(env: Env, from: string, to: string): Promise<PlatformSpendRow[]> {
  const accountId = String(env.META_AD_ACCOUNT_ID).replace(/^act_/, '');
  const rows: PlatformSpendRow[] = [];
  let after: string | undefined;

  for (let page = 0; page < MAX_PAGES; page++) {
    const params = new URLSearchParams({
      level: 'campaign',
      time_increment: '1',
      time_range: JSON.stringify({ since: from, until: to }),
      fields: 'campaign_id,campaign_name,account_currency,spend,impressions,inline_link_clicks,actions',
      limit: '200',
    });
    if (after) params.set('after', after);

    // The token travels in a header, never the URL, so it cannot end up
    // in a log of addresses.
    const response = await fetch(`${env.META_GRAPH_API_BASE_URL}/${env.META_MARKETING_API_VERSION}/act_${encodeURIComponent(accountId)}/insights?${params}`, {
      headers: { Authorization: `Bearer ${env.META_ADS_ACCESS_TOKEN}` },
    });
    const body = (await response.json().catch(() => null)) as MetaInsightsPage | null;
    if (!response.ok || !body || body.error || !Array.isArray(body.data)) {
      throw new Error(body?.error?.message ?? `Meta returned status ${response.status}`);
    }

    for (const raw of body.data) {
      const row = mapMetaInsightsRow(raw);
      if (!row) throw new Error('Meta returned a spend row this report could not read.');
      rows.push(row);
    }

    after = body.paging?.next ? body.paging.cursors?.after : undefined;
    if (!after) return rows;
  }
  // Saving a cut-off list would silently under-report spend.
  throw new Error('Too many campaigns for one refresh. Choose a shorter period.');
}

export type MetaSyncResult = { ok: true; rows: number } | { ok: false; reason: 'not_connected' | 'failed'; message?: string };

/** Every page is read before anything is written, so a failure part-way leaves the previous figures untouched. */
export async function syncMetaAdSpend(env: Env, logger: Logger, from: string, to: string, adminId: number | null): Promise<MetaSyncResult> {
  if (!isMetaAdsConnected(env)) return { ok: false, reason: 'not_connected' };

  const recordRun = (metadata: Record<string, unknown>) =>
    auditService.record(env, logger, {
      actorType: adminId === null ? 'system' : 'admin',
      actorId: adminId,
      action: SYNC_ACTION,
      entityType: 'ad_platform_spend',
      entityId: null,
      metadata: { from, to, ...metadata },
    });

  try {
    const rows = await fetchMetaInsights(env, from, to);
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM ad_platform_spend_daily WHERE source = 'meta' AND entry_date >= ? AND entry_date <= ?`).bind(from, to),
      ...insertStatements(env, rows, 'api'),
    ]);
    await recordRun({ ok: true, rows: rows.length });
    return { ok: true, rows: rows.length };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.error('meta_ad_spend_sync.failed', { error: message });
    await recordRun({ ok: false, error: message });
    return { ok: false, reason: 'failed', message };
  }
}

/** The daily run re-reads a week because Meta goes on adjusting recent days. */
export async function syncRecentMetaAdSpend(env: Env, logger: Logger, now: Date = new Date()): Promise<MetaSyncResult> {
  const day = (offset: number) => new Date(now.getTime() - offset * 86_400_000).toISOString().slice(0, 10);
  return syncMetaAdSpend(env, logger, day(7), day(0), null);
}

export interface MetaSyncStatus {
  connected: boolean;
  /** Newest successful copy of Meta's figures, by API or file. */
  lastUpdatedAt: string | null;
  /** Set only while the most recent refresh is a failed one. */
  lastError: string | null;
}

export async function getMetaSyncStatus(env: Env): Promise<MetaSyncStatus> {
  const [latest, lastRun] = await Promise.all([
    env.DB.prepare(`SELECT MAX(synced_at) AS at FROM ad_platform_spend_daily WHERE source = 'meta'`).first<{ at: string | null }>(),
    env.DB.prepare(`SELECT metadata, created_at AS at FROM audit_logs WHERE action = ? ORDER BY id DESC LIMIT 1`)
      .bind(SYNC_ACTION)
      .first<{ metadata: string | null; at: string }>(),
  ]);

  let lastError: string | null = null;
  let lastSuccess: string | null = latest?.at ?? null;
  try {
    const meta = lastRun?.metadata ? (JSON.parse(lastRun.metadata) as { ok?: boolean; error?: string }) : null;
    if (meta?.ok === false) lastError = meta.error ?? 'The last refresh failed.';
    // A quiet week writes no rows but is still a successful check.
    if (meta?.ok === true && lastRun && (!lastSuccess || lastRun.at > lastSuccess)) lastSuccess = lastRun.at;
  } catch {
    // An unreadable log line must never break the report.
  }
  return { connected: isMetaAdsConnected(env), lastUpdatedAt: lastSuccess, lastError };
}

// ============================================================
// File exported from Ads Manager
// ============================================================

export const MAX_IMPORT_ROWS = 2000;

function wholeNumber(value: unknown): number | null {
  if (value === undefined || value === null) return 0;
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;
}

/** All or nothing: one bad row rejects the file, because a partly saved file looks complete and is not. */
export function parseImportRows(input: unknown): PlatformSpendRow[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > MAX_IMPORT_ROWS) return null;

  const merged = new Map<string, PlatformSpendRow>();
  for (const raw of input as Record<string, unknown>[]) {
    if (!raw || typeof raw !== 'object') return null;
    const name = typeof raw.campaignName === 'string' ? raw.campaignName.trim() : '';
    const id = typeof raw.campaignId === 'string' ? raw.campaignId.trim() : '';
    const amount = wholeNumber(raw.amountMinorUnits);
    const impressions = wholeNumber(raw.impressions);
    const linkClicks = wholeNumber(raw.linkClicks);
    const reportedPurchases = wholeNumber(raw.reportedPurchases);
    if (!isValidEntryDate(raw.entryDate) || !isValidCurrency(raw.currency) || !name || name.length > 200 || !/^\d{0,30}$/.test(id)) return null;
    if (amount === null || impressions === null || linkClicks === null || reportedPurchases === null) return null;

    // An export broken down by ad has several rows for one campaign and day.
    const key = JSON.stringify([raw.entryDate, id, name]);
    const existing = merged.get(key);
    if (existing) {
      if (existing.currency !== raw.currency) return null;
      existing.amountMinorUnits += amount;
      existing.impressions += impressions;
      existing.linkClicks += linkClicks;
      existing.reportedPurchases += reportedPurchases;
    } else {
      merged.set(key, { entryDate: raw.entryDate, campaignId: id, campaignName: name, amountMinorUnits: amount, currency: raw.currency, impressions, linkClicks, reportedPurchases });
    }
  }
  return [...merged.values()];
}

export async function importSpendRows(env: Env, logger: Logger, adminId: number, rows: PlatformSpendRow[]): Promise<{ rows: number; days: number }> {
  const days = [...new Set(rows.map((r) => r.entryDate))].sort();
  const remove = env.DB.prepare(`DELETE FROM ad_platform_spend_daily WHERE source = 'meta' AND entry_date = ?`);
  await env.DB.batch([...days.map((d) => remove.bind(d)), ...insertStatements(env, rows, 'file')]);

  await auditService.record(env, logger, {
    actorType: 'admin',
    actorId: adminId,
    action: 'ad_spend.imported',
    entityType: 'ad_platform_spend',
    entityId: null,
    metadata: { rows: rows.length, days: days.length, from: days[0], to: days[days.length - 1] },
  });
  return { rows: rows.length, days: days.length };
}
