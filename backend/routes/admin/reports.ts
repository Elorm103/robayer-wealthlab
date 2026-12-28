/**
 * /api/admin/reports/* — the business report, its downloads, and the ad
 * spend that feeds it. Thin HTTP layer; the logic is in
 * services/admin/businessReportService.ts and adPlatformSpendService.ts.
 *
 * Viewing is open to every admin role, like Profitability. Downloading
 * and anything that writes needs `editor` or `super_admin`.
 */

import type { Env } from '../../worker/env';
import type { Logger } from '../../utils/logger';
import type { PeriodRange } from '../../utils/dateRange';
import { daysBetweenInclusive } from '../../utils/dateRange';
import { jsonError, jsonSuccess } from '../../utils/responses';
import { csvResponse } from '../../utils/csv';
import { isRateLimited } from '../../middleware/rateLimit';
import { requireAuth, type AdminAuthContext } from '../../middleware/requireAuth';
import { requireRole } from '../../middleware/requireRole';
import { requireCsrf } from '../../middleware/csrf';
import { isAnalyticsMode, parseAnalyticsMode, type AnalyticsMode } from '../../services/admin/executiveDashboardService';
import { breakdownCsv, getBusinessReport, isReportGroup, isValidRate, isValidTaxPercent, setCostSettings, summaryCsv, type ReportGroup } from '../../services/admin/businessReportService';
import { importSpendRows, parseImportRows, syncMetaAdSpend, MAX_IMPORT_ROWS } from '../../services/admin/adPlatformSpendService';
import { isValidEntryDate } from '../../services/admin/adSpendService';
import * as auditService from '../../services/admin/auditService';

const EDITOR_ROLES = ['super_admin', 'editor'] as const;
const READ_RATE_LIMIT = { endpoint: 'admin-ops-read', limit: 500, windowSeconds: 15 * 60 };
const WRITE_RATE_LIMIT = { endpoint: 'admin-ops-write', limit: 60, windowSeconds: 15 * 60 };
const MAX_RANGE_DAYS = 366;

/** An unusable period is refused rather than quietly replaced: a download for the wrong dates would look right. */
function parseRange(from: unknown, to: unknown): PeriodRange | null {
  if (!isValidEntryDate(from) || !isValidEntryDate(to) || from > to || daysBetweenInclusive(from, to) > MAX_RANGE_DAYS) return null;
  return { from, to };
}

function parseQuery(request: Request, auth: AdminAuthContext): { range: PeriodRange; group: ReportGroup; mode: AnalyticsMode } | null {
  const params = new URL(request.url).searchParams;
  const range = parseRange(params.get('from'), params.get('to'));
  const group = params.get('group') ?? 'day';
  if (!range || !isReportGroup(group)) return null;
  return { range, group, mode: parseAnalyticsMode(params.get('analyticsMode'), isAnalyticsMode(auth.analyticsMode) ? auth.analyticsMode : 'production') };
}

const RANGE_ERROR = 'Choose a valid start and end date, up to one year apart.';

type Gate = { ok: true; auth: AdminAuthContext } | { ok: false; response: Response };

async function gate(request: Request, env: Env, logger: Logger, needs: 'view' | 'download' | 'write'): Promise<Gate> {
  const auth = await requireAuth(request, env, logger);
  if (!auth.ok) return { ok: false, response: auth.response };
  if (needs !== 'view') {
    const roleFailure = await requireRole(request, env, logger, auth.auth, EDITOR_ROLES);
    if (roleFailure) return { ok: false, response: roleFailure };
  }
  if (needs === 'write') {
    const csrfFailure = await requireCsrf(request, env, logger, auth.auth);
    if (csrfFailure) return { ok: false, response: csrfFailure };
  }
  if (await isRateLimited(request, env, needs === 'write' ? WRITE_RATE_LIMIT : READ_RATE_LIMIT)) {
    return { ok: false, response: jsonError('RATE_LIMITED', 'Too many requests. Please try again shortly.') };
  }
  return { ok: true, auth: auth.auth };
}

async function readBody(request: Request): Promise<Record<string, unknown>> {
  const body = await request.json().catch(() => null);
  return body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
}

export async function handleBusinessReport(request: Request, env: Env, logger: Logger): Promise<Response> {
  const gated = await gate(request, env, logger, 'view');
  if (!gated.ok) return gated.response;
  const query = parseQuery(request, gated.auth);
  if (!query) return jsonError('VALIDATION_ERROR', RANGE_ERROR);
  return jsonSuccess(await getBusinessReport(env, query.range, query.group, query.mode));
}

export async function handleBusinessReportExport(request: Request, env: Env, logger: Logger): Promise<Response> {
  const gated = await gate(request, env, logger, 'download');
  if (!gated.ok) return gated.response;
  const query = parseQuery(request, gated.auth);
  const type = new URL(request.url).searchParams.get('type');
  if (!query || (type !== 'summary' && type !== 'breakdown')) return jsonError('VALIDATION_ERROR', RANGE_ERROR);

  const report = await getBusinessReport(env, query.range, query.group, query.mode);
  await auditService.record(env, logger, {
    actorType: 'admin',
    actorId: gated.auth.adminId,
    action: 'report.exported',
    entityType: 'business_report',
    metadata: { type, ...query.range, group: query.group },
  });
  return csvResponse(type === 'summary' ? summaryCsv(report) : breakdownCsv(report), `wealthlab-${type}-${query.range.from}-to-${query.range.to}.csv`);
}

export async function handleSetExchangeRate(request: Request, env: Env, logger: Logger): Promise<Response> {
  const gated = await gate(request, env, logger, 'write');
  if (!gated.ok) return gated.response;
  const { rate, adTaxPercent = null } = await readBody(request);
  if (!isValidRate(rate)) return jsonError('VALIDATION_ERROR', 'Enter how many cedis one US dollar costs you, for example 12.40.');
  if (adTaxPercent !== null && !isValidTaxPercent(adTaxPercent)) return jsonError('VALIDATION_ERROR', 'Enter the tax Meta adds as a percentage from 0 to 50, for example 20.');
  await setCostSettings(env, logger, gated.auth.adminId, rate, adTaxPercent);
  return jsonSuccess({ rate });
}

export async function handleSyncAdSpend(request: Request, env: Env, logger: Logger): Promise<Response> {
  const gated = await gate(request, env, logger, 'write');
  if (!gated.ok) return gated.response;
  const body = await readBody(request);
  const range = parseRange(body.from, body.to);
  if (!range) return jsonError('VALIDATION_ERROR', RANGE_ERROR);

  const result = await syncMetaAdSpend(env, logger, range.from, range.to, gated.auth.adminId);
  if (result.ok) return jsonSuccess({ rows: result.rows });
  if (result.reason === 'not_connected') return jsonError('VALIDATION_ERROR', 'Meta is not connected yet. Upload a file from Ads Manager instead.');
  return jsonError('VALIDATION_ERROR', `Meta did not send the figures. The earlier figures are unchanged. Meta said: ${result.message}`);
}

export async function handleImportAdSpend(request: Request, env: Env, logger: Logger): Promise<Response> {
  const gated = await gate(request, env, logger, 'write');
  if (!gated.ok) return gated.response;
  const rows = parseImportRows((await readBody(request)).rows);
  if (!rows) return jsonError('VALIDATION_ERROR', `This file could not be read, so nothing was saved. It needs one row per campaign per day, up to ${MAX_IMPORT_ROWS} rows.`);
  return jsonSuccess(await importSpendRows(env, logger, gated.auth.adminId, rows));
}
