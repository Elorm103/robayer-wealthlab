/**
 * Orders — Version 2.0 Phase 3 (Operational Visibility). See
 * docs/v2.0-phase3-architecture-plan.md's "Orders" section.
 *
 * Read-only over `purchase_sessions`/`payment_transactions`/`deliveries`/
 * `email_log` — this file never writes to any of those tables except via
 * the two resend actions, which don't write to them directly either
 * (they call the existing `emailService.sendEmail()`, which owns its own
 * `email_log` insert, same as every other trigger of that function).
 * `purchase_sessions` itself remains owned by `services/commerceService.ts`
 * (checkout) and `services/fulfilmentService.ts` (verification/fulfilment)
 * — unchanged by this phase.
 *
 * This is also the first Phase 3 module where a real, external,
 * customer-facing consequence exists (an unwanted email) — see the two
 * resend functions' `status === 'verified'` guard.
 */

import type { Env } from '../../worker/env';
import type { Logger } from '../../utils/logger';
import { sendEmail } from '../emailService';
import { exclusiveEndDate } from '../../utils/dateRange';
import * as auditService from './auditService';
import { revokePurchase } from '../orders/revocationService';
import { ensureEntitlementsGranted } from '../fulfilmentService';
import { buildFulfilmentUrl } from '../../utils/fulfilmentUrl';
import { describeClient, describeLocation, type ClientInfo } from '../../utils/clientInfo';
import { toCsv } from '../../utils/csv';
import { describeSource } from './businessReportService';

export const ORDER_STATUSES = ['pending', 'verified', 'failed', 'expired', 'cancelled', 'refunded'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export function isValidOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && (ORDER_STATUSES as readonly string[]).includes(value);
}

/**
 * Flags the known synthetic QA email pattern used throughout this
 * engagement's own test purchases (`checkout+rwl-...@robayerwealthlab.com`
 * — see docs/v1.1-ceo-dashboard.md and docs/analytics-implementation-plan.md's
 * "Mistaking test-mode commerce activity for real traffic" finding) so an
 * admin viewing Orders never mistakes QA activity for a real sale.
 */
const SYNTHETIC_TEST_EMAIL_PATTERN = /^checkout\+rwl-[^@]+@robayerwealthlab\.com$/i;

export function isSyntheticTestEmail(email: string | null): boolean {
  return !!email && SYNTHETIC_TEST_EMAIL_PATTERN.test(email);
}

function formatAmount(amountPesewas: number, currency: string): string {
  const symbol = currency === 'GHS' ? 'GH₵' : `${currency} `;
  const display = (amountPesewas / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${symbol}${display}`;
}

/** Escapes SQLite LIKE metacharacters — see consultationService.ts's own copy of this helper for the full reasoning. */
function likePattern(search: string): string {
  return `%${search.replace(/[%_\\]/g, '\\$&')}%`;
}

export interface OrderListItem {
  id: number;
  purchaseReference: string | null;
  productSlug: string;
  productTitle: string;
  customerEmail: string | null;
  amountPesewas: number;
  currency: string;
  status: OrderStatus;
  isSyntheticTest: boolean;
  createdAt: string;
  verifiedAt: string | null;
  client: ClientInfo;
  /** e.g. 'Kumasi, Ghana'. null for orders placed before location was recorded. */
  location: string | null;
  /** Where the buyer came from, in plain words. */
  source: string;
}

export interface ListOrdersQuery {
  search: string | null;
  status: string | null;
  productSlug: string | null;
  dateFrom: string | null;
  dateTo: string | null;
  page: number;
  pageSize: number;
}

export interface ListOrdersResult {
  items: OrderListItem[];
  total: number;
  page: number;
  pageSize: number;
}

const LIST_SELECT = `
  SELECT id, purchase_reference, product_slug, product_title, customer_email, amount_pesewas, currency, status, created_at, verified_at,
         client_user_agent, client_country, client_city, acquisition_source, utm_source, utm_medium
  FROM purchase_sessions
`;

interface ListRow {
  id: number;
  purchase_reference: string | null;
  product_slug: string;
  product_title: string;
  customer_email: string | null;
  amount_pesewas: number;
  currency: string;
  status: string;
  created_at: string;
  verified_at: string | null;
  client_user_agent: string | null;
  client_country: string | null;
  client_city: string | null;
  acquisition_source: string | null;
  utm_source: string | null;
  utm_medium: string | null;
}

function toListItem(r: ListRow): OrderListItem {
  return {
    id: r.id,
    purchaseReference: r.purchase_reference,
    productSlug: r.product_slug,
    productTitle: r.product_title,
    customerEmail: r.customer_email,
    amountPesewas: r.amount_pesewas,
    currency: r.currency,
    status: r.status as OrderStatus,
    isSyntheticTest: isSyntheticTestEmail(r.customer_email),
    createdAt: r.created_at,
    verifiedAt: r.verified_at,
    client: describeClient(r.client_user_agent),
    location: describeLocation(r.client_country, r.client_city),
    source: describeSource({ acquisitionSource: r.acquisition_source, utmSource: r.utm_source, utmMedium: r.utm_medium }),
  };
}

type OrderFilters = Omit<ListOrdersQuery, 'page' | 'pageSize'>;

function buildWhere(query: OrderFilters): { whereClause: string; bindings: unknown[] } {
  const conditions: string[] = [];
  const bindings: unknown[] = [];

  if (query.status) {
    conditions.push('status = ?');
    bindings.push(query.status);
  }
  if (query.productSlug) {
    conditions.push('product_slug = ?');
    bindings.push(query.productSlug);
  }
  if (query.dateFrom) {
    conditions.push('created_at >= ?');
    bindings.push(query.dateFrom);
  }
  if (query.dateTo) {
    // Exclusive upper bound, not `<=`: `created_at` always carries a time
    // component ('YYYY-MM-DD HH:MM:SS'), so `created_at <= '2026-07-18'`
    // would lexicographically exclude every row from that day except an
    // impossible exact-midnight match — a real bug found during Stage 4's
    // date-range work and fixed here rather than copied forward.
    conditions.push('created_at < ?');
    bindings.push(exclusiveEndDate(query.dateTo));
  }
  if (query.search) {
    conditions.push("(purchase_reference LIKE ? ESCAPE '\\' OR customer_email LIKE ? ESCAPE '\\')");
    const pattern = likePattern(query.search);
    bindings.push(pattern, pattern);
  }

  return { whereClause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '', bindings };
}

export async function listOrders(env: Env, query: ListOrdersQuery): Promise<ListOrdersResult> {
  const { whereClause, bindings } = buildWhere(query);
  const offset = (query.page - 1) * query.pageSize;

  const [rows, countRow] = await Promise.all([
    env.DB.prepare(`${LIST_SELECT} ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
      .bind(...bindings, query.pageSize, offset)
      .all<ListRow>(),
    env.DB.prepare(`SELECT COUNT(*) AS total FROM purchase_sessions ${whereClause}`)
      .bind(...bindings)
      .first<{ total: number }>(),
  ]);

  return {
    items: rows.results.map(toListItem),
    total: countRow?.total ?? 0,
    page: query.page,
    pageSize: query.pageSize,
  };
}

/**
 * Every order matching the filters, one per line, for the Orders page's
 * download. The IP address is left out on purpose: a downloaded file
 * travels, and it is available in the order itself when it is needed.
 */
export async function exportOrdersCsv(env: Env, query: OrderFilters): Promise<{ csv: string; count: number }> {
  const { whereClause, bindings } = buildWhere(query);
  const { results } = await env.DB.prepare(`${LIST_SELECT} ${whereClause} ORDER BY created_at DESC`)
    .bind(...bindings)
    .all<ListRow>();

  const csv = toCsv(
    ['Reference', 'Date started', 'Time started (GMT)', 'Date paid', 'Time paid (GMT)', 'Book', 'Email', 'Amount', 'Currency', 'Status', 'Came from', 'Device', 'System', 'App or browser', 'Location', 'Test order'],
    results.map(toListItem).map((o) => [
      o.purchaseReference,
      o.createdAt.slice(0, 10),
      o.createdAt.slice(11, 19),
      o.verifiedAt?.slice(0, 10),
      o.verifiedAt?.slice(11, 19),
      o.productTitle,
      o.customerEmail,
      o.amountPesewas / 100,
      o.currency,
      o.status,
      o.source,
      o.client.deviceName,
      o.client.os,
      o.client.browser,
      o.location,
      o.isSyntheticTest ? 'Yes' : 'No',
    ])
  );
  return { csv, count: results.length };
}

export interface OrderPaymentTransaction {
  id: number;
  paystackReference: string;
  eventType: string;
  amountPesewas: number;
  currency: string;
  status: string;
  gatewayResponse: string | null;
  verifiedAt: string | null;
  webhookReceivedAt: string | null;
  createdAt: string;
}

export interface OrderDelivery {
  id: number;
  assetId: string;
  maxDownloads: number | null;
  accessExpiresAt: string | null;
  downloadsUsed: number;
  lastDownloadAt: string | null;
  status: string;
  deliveredAt: string | null;
}

export interface OrderEmailLogEntry {
  id: number;
  template: string;
  recipient: string;
  status: string;
  sentAt: string | null;
  createdAt: string;
}

export interface OrderDetail extends OrderListItem {
  productId: string;
  productVersion: string | null;
  provider: string;
  providerReference: string | null;
  providerStatus: string | null;
  /** Shown to editors and super admins only; the route blanks it for support staff. */
  ipAddress: string | null;
  region: string | null;
  campaign: string | null;
  expiresAt: string;
  updatedAt: string;
  transactions: OrderPaymentTransaction[];
  deliveries: OrderDelivery[];
  emails: OrderEmailLogEntry[];
}

interface DetailRow extends ListRow {
  product_id: string;
  product_version: string | null;
  provider: string;
  provider_reference: string | null;
  provider_status: string | null;
  client_ip_address: string | null;
  client_region: string | null;
  utm_campaign: string | null;
  expires_at: string;
  updated_at: string;
}

export async function getOrderByReference(env: Env, reference: string): Promise<OrderDetail | null> {
  const row = await env.DB.prepare(
    `SELECT id, purchase_reference, product_slug, product_id, product_version, product_title,
            amount_pesewas, currency, status, provider, provider_reference, provider_status,
            customer_email, verified_at, expires_at, created_at, updated_at,
            client_user_agent, client_ip_address, client_country, client_region, client_city,
            acquisition_source, utm_source, utm_medium, utm_campaign
     FROM purchase_sessions WHERE purchase_reference = ?`
  )
    .bind(reference)
    .first<DetailRow>();

  if (!row) return null;

  const [txRows, deliveryRows, emailRows] = await Promise.all([
    env.DB.prepare(
      `SELECT id, paystack_reference, event_type, amount_pesewas, currency, status, gateway_response, verified_at, webhook_received_at, created_at
       FROM payment_transactions WHERE purchase_session_id = ? ORDER BY created_at ASC`
    )
      .bind(row.id)
      .all<{
        id: number;
        paystack_reference: string;
        event_type: string;
        amount_pesewas: number;
        currency: string;
        status: string;
        gateway_response: string | null;
        verified_at: string | null;
        webhook_received_at: string | null;
        created_at: string;
      }>(),
    env.DB.prepare(
      `SELECT id, asset_id, max_downloads, access_expires_at, downloads_used, last_download_at, status, delivered_at
       FROM deliveries WHERE purchase_session_id = ? ORDER BY id ASC`
    )
      .bind(row.id)
      .all<{
        id: number;
        asset_id: string;
        max_downloads: number | null;
        access_expires_at: string | null;
        downloads_used: number;
        last_download_at: string | null;
        status: string;
        delivered_at: string | null;
      }>(),
    env.DB.prepare(
      `SELECT id, template, recipient, status, sent_at, created_at
       FROM email_log WHERE entity_type = 'purchase_session' AND entity_id = ? ORDER BY created_at ASC`
    )
      .bind(row.id)
      .all<{ id: number; template: string; recipient: string; status: string; sent_at: string | null; created_at: string }>(),
  ]);

  return {
    ...toListItem(row),
    productId: row.product_id,
    productVersion: row.product_version,
    ipAddress: row.client_ip_address,
    region: row.client_region,
    campaign: row.utm_campaign,
    provider: row.provider,
    providerReference: row.provider_reference,
    providerStatus: row.provider_status,
    expiresAt: row.expires_at,
    updatedAt: row.updated_at,
    transactions: txRows.results.map((t) => ({
      id: t.id,
      paystackReference: t.paystack_reference,
      eventType: t.event_type,
      amountPesewas: t.amount_pesewas,
      currency: t.currency,
      status: t.status,
      gatewayResponse: t.gateway_response,
      verifiedAt: t.verified_at,
      webhookReceivedAt: t.webhook_received_at,
      createdAt: t.created_at,
    })),
    deliveries: deliveryRows.results.map((d) => ({
      id: d.id,
      assetId: d.asset_id,
      maxDownloads: d.max_downloads,
      accessExpiresAt: d.access_expires_at,
      downloadsUsed: d.downloads_used,
      lastDownloadAt: d.last_download_at,
      status: d.status,
      deliveredAt: d.delivered_at,
    })),
    emails: emailRows.results.map((e) => ({
      id: e.id,
      template: e.template,
      recipient: e.recipient,
      status: e.status,
      sentAt: e.sent_at,
      createdAt: e.created_at,
    })),
  };
}

export type ResendResult = { ok: true } | { ok: false; reason: 'not_found' | 'not_verified' | 'send_failed' };

interface ResendableSession {
  id: number;
  purchase_reference: string;
  product_slug: string;
  product_title: string;
  amount_pesewas: number;
  currency: string;
  customer_email: string | null;
  status: string;
  /** Security remediation (Critical Finding C1) — carried into the resent link via buildFulfilmentUrl(); see that helper's own doc comment. */
  access_token: string | null;
}

async function loadResendableSession(env: Env, reference: string): Promise<ResendableSession | null> {
  return env.DB.prepare(
    `SELECT id, purchase_reference, product_slug, product_title, amount_pesewas, currency, customer_email, status, access_token
     FROM purchase_sessions WHERE purchase_reference = ?`
  )
    .bind(reference)
    .first<ResendableSession>();
}

/**
 * Re-invokes `emailService.sendEmail()` with the exact same
 * `purchase-receipt` template and data shape `fulfilmentService.ts`'s
 * `sendFulfilmentEmails()` already uses at real fulfilment time — no new
 * send logic, no new template. Rejected for any non-`verified` session:
 * resending a receipt for a pending/failed/expired/cancelled/refunded
 * order has no real-world meaning and would only confuse the recipient.
 */
export async function resendReceipt(env: Env, logger: Logger, actorId: number, reference: string): Promise<ResendResult> {
  const session = await loadResendableSession(env, reference);
  if (!session) return { ok: false, reason: 'not_found' };
  if (session.status !== 'verified' || !session.customer_email) return { ok: false, reason: 'not_verified' };

  const result = await sendEmail(env, logger, {
    template: 'purchase-receipt',
    to: session.customer_email,
    data: {
      purchaseReference: session.purchase_reference,
      productTitle: session.product_title,
      amount: formatAmount(session.amount_pesewas, session.currency),
    },
    entityType: 'purchase_session',
    entityId: session.id,
  });

  if (!result.sent) return { ok: false, reason: 'send_failed' };

  await auditService.record(env, logger, {
    actorType: 'admin',
    actorId,
    action: 'order.receipt_resent',
    entityType: 'purchase_session',
    entityId: session.id,
  });

  return { ok: true };
}

/**
 * Re-sends the `secure-download` template linking to the fulfilment page
 * — deliberately does NOT mint a new download token itself. A token is
 * only ever minted when the customer actually clicks Download on that
 * page (`services/entitlementService.ts`'s `generateDownloadPermission`),
 * preserving that existing "token minted at point of use" design
 * unchanged. Same `verified`-only guard as `resendReceipt`.
 */
export async function resendDownload(env: Env, logger: Logger, actorId: number, reference: string): Promise<ResendResult> {
  const session = await loadResendableSession(env, reference);
  if (!session) return { ok: false, reason: 'not_found' };
  if (session.status !== 'verified' || !session.customer_email) return { ok: false, reason: 'not_verified' };

  // Re-check for entitlements before resending — not just a re-send of a
  // stale email. Covers the real gap this closes: a product activated and
  // sold before its digital files were attached, where the original
  // fulfilment pass had nothing to grant (see
  // fulfilmentService.ts's "fulfilment.no_published_assets"). Idempotent:
  // an asset already entitled from a prior pass is a no-op here.
  await ensureEntitlementsGranted(env, logger, session.id, session.product_slug);

  const fulfilmentUrl = buildFulfilmentUrl(env.SITE_BASE_URL, session.purchase_reference, session.access_token);

  const result = await sendEmail(env, logger, {
    template: 'secure-download',
    to: session.customer_email,
    data: {
      purchaseReference: session.purchase_reference,
      productTitle: session.product_title,
      fulfilmentUrl,
    },
    entityType: 'purchase_session',
    entityId: session.id,
  });

  if (!result.sent) return { ok: false, reason: 'send_failed' };

  await auditService.record(env, logger, {
    actorType: 'admin',
    actorId,
    action: 'order.download_resent',
    entityType: 'purchase_session',
    entityId: session.id,
  });

  return { ok: true };
}

export type RefundResult = { ok: true } | { ok: false; reason: 'not_found' | 'not_verified' | 'already_refunded' };

/**
 * Version 3.0.2 Milestone M2 - the internal, admin-triggered refund
 * action (per the M2A Product Owner's approved scope: no customer
 * refund request workflow, no refund portal, no approval queue - just
 * this one, audited, admin-only action). Delegates the actual
 * revocation-sync write to `services/orders/revocationService.ts`, the
 * one place `licenses.revoked_at` and `deliveries.status = 'revoked'`
 * are ever set together (ADR-003). This function's own job is only
 * the audit-log entry - the same separation of concerns
 * `resendReceipt`/`resendDownload` above already establish for this
 * file (business effect happens in the delegated call; this file
 * records that an admin caused it).
 *
 * `entityId` is the affected `purchase_sessions.id` (M2C MAR
 * closeout - previously left `null`, which meant a refund event could
 * only be found by scanning `metadata`, not via
 * `idx_audit_logs_entity`, unlike this codebase's general audit-log
 * convention of populating `entity_id` wherever the affected row is
 * already known).
 */
export async function refundOrder(env: Env, logger: Logger, actorId: number, reference: string): Promise<RefundResult> {
  const result = await revokePurchase(env, logger, reference, 'refund');

  if (!result.ok) {
    if (result.reason === 'already_revoked') return { ok: false, reason: 'already_refunded' };
    return { ok: false, reason: result.reason };
  }

  await auditService.record(env, logger, {
    actorType: 'admin',
    actorId,
    action: 'order.refunded',
    entityType: 'purchase_session',
    entityId: result.purchaseSessionId,
    metadata: { reference, licenseIds: result.licenseIds, deliveryIds: result.deliveryIds },
  });

  return { ok: true };
}
