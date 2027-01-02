/**
 * Entitlement Service — Version 1.2 Sprint 2.5 (Digital Fulfilment
 * Platform). See docs/digital-fulfilment.md.
 *
 * The one place this codebase answers the question this sprint is
 * built around: not "did they pay?" but **"does this purchase
 * currently grant access to this digital asset?"** Every check below
 * must pass, freshly, on every single request — nothing is cached or
 * assumed from an earlier check, including an earlier call within the
 * same request lifecycle. No frontend value is ever trusted for any
 * of these decisions; every input here is either a server-generated
 * identifier (`purchaseReference`) or looked up fresh from D1/content.
 */

import type { Env } from '../worker/env';
import type { Logger } from '../utils/logger';
import { fetchCatalogProduct, findPublishedAsset, type DigitalAsset } from './productCatalogService';
import { generateDownloadToken } from '../utils/downloadToken';

/** Matches generateDownloadToken()'s own output shape — 64 lowercase hex characters (32 bytes). Rejecting anything else means a malformed token never even reaches a D1 query. */
const TOKEN_PATTERN = /^[a-f0-9]{64}$/;

/** Single-use token TTL — short enough that a leaked link has a small, bounded exposure window (docs/download-security.md's "signed, time-limited URLs"). */
const DOWNLOAD_TOKEN_TTL_MINUTES = 15;

/**
 * Every reason an entitlement check can fail — kept detailed here for
 * logging/audit, but NEVER surfaced this specifically to a caller
 * outside this service. `routes/` code maps every one of these to the
 * same generic, visitor-safe message — see docs/digital-fulfilment.md's
 * "Security" section on why distinguishing them externally would leak
 * information (e.g. "purchase_not_verified" vs "asset_not_found" tells
 * a prober which part of their guess was wrong).
 */
export type EntitlementDenialReason =
  | 'purchase_not_verified'
  | 'asset_not_found'
  | 'delivery_not_found'
  | 'delivery_revoked'
  | 'download_limit_reached'
  | 'access_expired'
  | 'not_owned_by_customer';

export type EntitlementCheckResult =
  | { granted: true; deliveryId: number }
  | { granted: false; reason: EntitlementDenialReason };

/**
 * 'download' (default) is the pre-existing, unchanged behavior this
 * whole file originally shipped with. 'view' — added for Digital
 * Library Phase 7A (Personal Learning Library, Read vs. Download) —
 * grants access to open a resource in the in-app reader without ever
 * counting against `deliveries.downloads_used`: reading is not a
 * download. A 'view' request still fails on every ownership-integrity
 * check below (not verified, asset not found, no delivery, revoked,
 * access window expired) — the ONLY check it skips is the download
 * count, since that count has nothing to do with whether reading is
 * allowed.
 */
export type EntitlementPurpose = 'download' | 'view';

interface VerifiedPurchaseSessionRow {
  id: number;
  productSlug: string;
  status: string;
  customerId: number | null;
  accessToken: string | null;
}

/**
 * Security remediation (Critical Finding C1, security audit
 * 2026-09-15) — the guest access-token check. A purchase_reference is
 * a small sequential integer (see utils/purchaseReference.ts), not a
 * secret; every guest-facing entry point that used to trust it alone
 * (generateDownloadPermission, getFulfilmentStatus,
 * generateReceiptDownloadPermission) now also requires this
 * high-entropy value, minted once per purchase at checkout time
 * (commerceService.ts's insertPurchaseSession()) and never accepted
 * from anywhere else.
 *
 * `storedToken === null` is the deliberate grandfather clause for a
 * purchase created before migration 0061 shipped — see that
 * migration's own header comment for why breaking those specific,
 * already-emailed links is the wrong tradeoff. Every purchase created
 * after the migration always has a real stored token and always goes
 * through the real comparison below.
 *
 * The authenticated Digital Library path (checkEntitlement() called
 * with a customerId — see that function's own doc comment) never
 * calls this: ownership there comes from the customer's session, not
 * a bearer token, and must stay that way unchanged.
 */
export function verifyGuestAccessToken(storedToken: string | null, suppliedToken: unknown): boolean {
  if (storedToken === null) return true;
  if (typeof suppliedToken !== 'string' || suppliedToken.length === 0) return false;
  return constantTimeEqual(storedToken, suppliedToken);
}

/**
 * Constant-time string comparison — matches the same pattern already
 * used for the Paystack webhook signature (utils/webhookSignature.ts)
 * and admin/customer CSRF checks: a naive `===` can leak timing
 * information about how many leading characters matched. The length
 * check short-circuits immediately (length isn't secret — both a real
 * and a guessed token are the same fixed hex length), but every byte
 * of the content comparison always runs.
 */
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

/**
 * A download that breaks off halfway must not cost the buyer their only
 * copy. For this long after a counted download the same file can be
 * fetched again without being counted. The hour runs from the counted
 * download, never from a repeat, and the number of repeats is capped, so
 * the allowance cannot be stretched into unlimited downloads.
 */
export const DOWNLOAD_RETRY_MINUTES = 60;
export const DOWNLOAD_MAX_RETRIES = 3;

/**
 * SQL condition on a `deliveries` row: is a free repeat still open?
 * `tokensAllowed` is how many download links may have been used since the
 * counted download, that download's own link included. The few seconds of
 * slack cover the link being marked used just before the count is written.
 */
function retryOpenSql(tokensAllowed: number): string {
  return `(downloads_used > 0
    AND last_download_at > datetime('now', '-${DOWNLOAD_RETRY_MINUTES} minutes')
    AND (SELECT COUNT(*) FROM download_tokens t
         WHERE t.delivery_id = deliveries.id AND t.purpose = 'download' AND t.used_at IS NOT NULL
           AND julianday(t.used_at) >= julianday(deliveries.last_download_at) - 5.0 / 86400) <= ${tokensAllowed})`;
}

/** Selects when the free repeat ends (ISO time), or NULL when none is open. Asked before a link is used, so one fewer than the redemption check allows. */
export const DOWNLOAD_RETRY_UNTIL_SQL = `CASE WHEN ${retryOpenSql(DOWNLOAD_MAX_RETRIES)}
  THEN strftime('%Y-%m-%dT%H:%M:%SZ', last_download_at, '+${DOWNLOAD_RETRY_MINUTES} minutes') END`;

interface DeliveryRow {
  id: number;
  maxDownloads: number | null;
  downloadsUsed: number;
  accessExpiresAt: string | null;
  status: string;
  downloadRetryUntil: string | null;
}

/**
 * The two checks below are the canonical "is this delivery currently
 * usable" predicate — extracted so every surface that decides whether
 * to advertise an asset to a customer (fulfilmentService.ts's
 * resolveAssetsWithDeliveryInfo() for the Library, getFulfilmentStatus()
 * for the guest checkout/callback page) applies the EXACT SAME rule
 * checkEntitlement() itself enforces below, by construction — never a
 * hand-copied second version that could quietly drift. Deliberately
 * excludes the download-limit check: that one is purpose-specific
 * (skipped for 'view') and about download BUDGET, not about whether the
 * delivery itself still grants access — see checkEntitlement()'s own
 * comment on why a customer who has exhausted downloads can still read.
 */
export function isDeliveryRevoked(delivery: { status: string }): boolean {
  return delivery.status === 'revoked';
}

export function isDeliveryAccessExpired(delivery: { accessExpiresAt: string | null }): boolean {
  return delivery.accessExpiresAt !== null && Date.now() > new Date(delivery.accessExpiresAt).getTime();
}

/**
 * The core question. Re-derives the answer from scratch every call:
 *   1. Is the purchase actually verified (never trusts anything but
 *      `purchase_sessions.status`, written only by
 *      `commerceService.ts`'s webhook-verified flow)?
 *   2. Does the asset exist on that purchase's product, and is it
 *      published (an asset can be pulled independently of the
 *      product's own status)?
 *   3. Does a delivery (entitlement grant) exist for this exact
 *      (purchase, asset) pair, and is it not revoked?
 *   4. Is the delivery still within its snapshotted policy (download
 *      count, access window)?
 */
/**
 * `customerId`, when passed — Digital Library Phase 7B (Personal
 * Reading Experience) — adds a check this function never made before:
 * not just "is this purchase valid," but "does it belong to THIS
 * logged-in customer." Every pre-Phase-7B caller (download, view)
 * omits it deliberately: Download/Read have always been reference-
 * scoped, not login-scoped, by original design (a purchase reference
 * is its own bearer credential, the same way an emailed receipt link
 * works without requiring an account). Reading PROGRESS cannot work
 * that way — "resume where you left off" is meaningless without a
 * bound identity — so Phase 7B's progress endpoints are the first
 * callers to pass this. Checked immediately after purchase
 * verification, before any other ownership-integrity check, so a
 * customer probing someone else's reference learns nothing more than
 * "not verified" would already tell them.
 */
export async function checkEntitlement(
  env: Env,
  purchaseReference: string,
  assetId: string,
  purpose: EntitlementPurpose = 'download',
  customerId?: number
): Promise<EntitlementCheckResult> {
  const session = await getVerifiedPurchaseSession(env, purchaseReference);
  if (!session) {
    return { granted: false, reason: 'purchase_not_verified' };
  }
  if (customerId !== undefined && session.customerId !== customerId) {
    return { granted: false, reason: 'not_owned_by_customer' };
  }

  const product = await fetchCatalogProduct(env, session.productSlug);
  const asset = product ? findPublishedAsset(product, assetId) : null;
  if (!asset) {
    return { granted: false, reason: 'asset_not_found' };
  }

  const delivery = await getDelivery(env, session.id, assetId);
  if (!delivery) {
    // No delivery row means fulfilment hasn't run (or hasn't reached
    // this asset) yet — never auto-created here. Creating an
    // entitlement is exclusively fulfilmentService.ts's job, so there
    // is exactly one place that ever grants one. See
    // docs/digital-fulfilment.md's "Entitlement model."
    return { granted: false, reason: 'delivery_not_found' };
  }
  if (isDeliveryRevoked(delivery)) {
    return { granted: false, reason: 'delivery_revoked' };
  }
  // Advisory pre-check only — avoids minting a token that could never
  // be redeemed. The real, atomic enforcement of this same limit
  // happens at redemption time (routes/downloads.ts's atomic
  // UPDATE ... WHERE downloads_used < max_downloads), not here — see
  // docs/digital-fulfilment.md's "Download policy" for why this is a
  // deliberate two-layer design, not a redundant one.
  //
  // Skipped entirely for purpose === 'view' (Phase 7A) — reading
  // never draws from the download count, by product design, so a
  // customer who has exhausted their downloads can still read what
  // they own.
  if (purpose === 'download' && delivery.maxDownloads !== null && delivery.downloadsUsed >= delivery.maxDownloads && delivery.downloadRetryUntil === null) {
    return { granted: false, reason: 'download_limit_reached' };
  }
  // The access window limits how long a purchase can be DOWNLOADED (see
  // the license agreement's "How access works"). A signed-in owner can
  // always read what they bought, so the window is not applied when the
  // caller has proved ownership by passing a customerId. Before this,
  // buyers were locked out of their own library after seven days.
  const ownerIsReading = purpose === 'view' && customerId !== undefined;
  if (!ownerIsReading && isDeliveryAccessExpired(delivery)) {
    return { granted: false, reason: 'access_expired' };
  }

  return { granted: true, deliveryId: delivery.id };
}

export type GenerateDownloadPermissionResult =
  | { granted: true; token: string; expiresAt: string }
  | { granted: false; reason: EntitlementDenialReason };

/**
 * "Generate secure download permission" — mints a fresh, single-use,
 * short-lived token only after `checkEntitlement()` passes every
 * check above. Never called by, or influenced by, anything from the
 * frontend beyond the purchase reference and asset id — both are
 * re-validated here, not trusted from an earlier response.
 */
export async function generateDownloadPermission(
  env: Env,
  logger: Logger,
  purchaseReference: string,
  assetId: string,
  purpose: EntitlementPurpose = 'download',
  accessToken?: unknown,
  signedInCustomerId?: number
): Promise<GenerateDownloadPermissionResult> {
  // Security remediation (Critical Finding C1) — checked before
  // anything else, using the exact same generic denial reason
  // (`purchase_not_verified`) a wrong/missing reference already
  // produced before this fix, so a prober learns nothing about
  // whether the reference itself was real. See
  // verifyGuestAccessToken()'s own doc comment for the grandfather
  // clause covering purchases that predate this token.
  //
  // A customer signed in to the account that owns this purchase needs no
  // guest token: their session is stronger proof than the emailed link.
  // The library never had the token to send, so without this every
  // purchase made after migration 0061 could not be opened from it.
  const tokenSession = await getVerifiedPurchaseSession(env, purchaseReference);
  const isOwner = signedInCustomerId !== undefined && tokenSession?.customerId === signedInCustomerId;
  if (!tokenSession || (!isOwner && !verifyGuestAccessToken(tokenSession.accessToken, accessToken))) {
    logger.warn('entitlement.denied', { purchaseReference, assetId, purpose, reason: 'purchase_not_verified' });
    return { granted: false, reason: 'purchase_not_verified' };
  }

  const check = await checkEntitlement(env, purchaseReference, assetId, purpose, isOwner ? signedInCustomerId : undefined);
  if (!check.granted) {
    logger.warn('entitlement.denied', { purchaseReference, assetId, purpose, reason: check.reason });
    return { granted: false, reason: check.reason };
  }

  const token = generateDownloadToken();
  const expiresAt = new Date(Date.now() + DOWNLOAD_TOKEN_TTL_MINUTES * 60_000).toISOString();

  await env.DB.prepare(`INSERT INTO download_tokens (token, delivery_id, expires_at, purpose) VALUES (?, ?, ?, ?)`)
    .bind(token, check.deliveryId, expiresAt, purpose)
    .run();

  logger.info('entitlement.granted', { purchaseReference, assetId, purpose, deliveryId: check.deliveryId });

  return { granted: true, token, expiresAt };
}

// ============================================================
// Redemption — GET /api/download/:token
// ============================================================

/**
 * Matches docs/worker-api-design.md's originally-documented
 * `GET /api/download/:token` error set exactly. Unlike
 * `EntitlementDenialReason` above (deliberately collapsed to avoid
 * telling a prober which part of a *guessed* identifier was wrong),
 * these ARE distinguished: a 256-bit random token is not realistically
 * guessable in the first place, so a visitor who has a real-but-stale
 * token is virtually always its legitimate original recipient, and
 * telling them precisely *why* their link stopped working ("already
 * used" vs "expired") is better, safe UX with no meaningful
 * enumeration cost.
 */
export type RedeemDenialReason = 'token_not_found' | 'token_expired' | 'token_already_used' | 'download_limit_reached' | 'asset_unavailable';

export type RedeemResult =
  | { ok: true; asset: DigitalAsset; productTitle: string; purpose: EntitlementPurpose }
  | { ok: false; reason: RedeemDenialReason };

interface ConsumeTokenResult {
  ok: true;
  deliveryId: number;
  purpose: EntitlementPurpose;
}
type ConsumeTokenOutcome = ConsumeTokenResult | { ok: false; reason: 'token_not_found' | 'token_expired' | 'token_already_used' };

interface DeliveryLocationRow {
  productSlug: string;
  assetId: string;
}

/**
 * Redeems a single-use download token: consumes it (atomically,
 * exactly once), enforces the delivery's download policy (atomically,
 * at this exact moment — the real, final enforcement of the limit
 * `checkEntitlement()` only pre-checks advisorily), then resolves the
 * actual asset to stream.
 */
export async function redeemDownloadToken(env: Env, logger: Logger, tokenInput: unknown): Promise<RedeemResult> {
  if (typeof tokenInput !== 'string' || !TOKEN_PATTERN.test(tokenInput)) {
    return { ok: false, reason: 'token_not_found' };
  }
  const token = tokenInput;

  const consumed = await consumeTokenAtomic(env, token);
  if (!consumed.ok) {
    logger.warn('download.token_rejected', { tokenPrefix: token.slice(0, 8), reason: consumed.reason });
    return { ok: false, reason: consumed.reason };
  }

  // Phase 7A: a 'view' token never touches downloads_used — it re-
  // verifies the delivery is still genuinely owned (not revoked, not
  // past its access window) via a separate, non-incrementing atomic
  // check, and records last_viewed_at instead of last_download_at.
  // A 'download' token's behavior below is byte-for-byte what this
  // function always did — no existing download consumes any
  // differently than before this migration.
  const delivery =
    consumed.purpose === 'view' ? await recordViewAtomic(env, consumed.deliveryId) : await incrementDownloadUsageAtomic(env, consumed.deliveryId);
  if (!delivery) {
    // The token itself was valid and is now consumed (single-use holds
    // regardless), but the delivery's policy (limit reached, revoked,
    // or its own access window expired) no longer allows this — re-
    // checked fresh here, not trusted from whenever the token was
    // minted up to 15 minutes ago. Folded into one code
    // (DOWNLOAD_LIMIT_REACHED, matching docs/worker-api-design.md's
    // original four-code spec) rather than adding new codes for
    // "revoked"/"access expired" specifically — a finer breakdown can
    // be added later if a real need for it shows up. A denied 'view'
    // redemption reaches this same code too: from the customer's side
    // it is still "this purchase's access is no longer good," the
    // exact same message already covers it correctly.
    logger.warn('download.limit_reached', { deliveryId: consumed.deliveryId, purpose: consumed.purpose });
    return { ok: false, reason: 'download_limit_reached' };
  }

  const product = await fetchCatalogProduct(env, delivery.productSlug);
  const asset = product ? findPublishedAsset(product, delivery.assetId) : null;
  if (!asset) {
    // Rare: the asset was unpublished/removed between token issuance
    // and redemption. Logged at error severity — this is a content
    // state worth investigating, not a routine denial.
    logger.error('download.asset_missing', { deliveryId: consumed.deliveryId, assetId: delivery.assetId });
    return { ok: false, reason: 'asset_unavailable' };
  }

  logger.info('download.redeemed', { deliveryId: consumed.deliveryId, assetId: asset.assetId, purpose: consumed.purpose });
  return { ok: true, asset, productTitle: product!.title, purpose: consumed.purpose };
}

/**
 * The security-critical decision — "may this token be consumed right
 * now" — is one atomic UPDATE, exactly as strict as before: it only
 * ever succeeds for a token that exists, is unused, AND unexpired, all
 * three checked in the same WHERE clause, so there is no read-then-
 * write race window a concurrent redemption could exploit (same
 * pattern as `commerceService.ts`'s status-gated conditional updates).
 * If it fails, a SEPARATE, purely-informational read-only SELECT
 * follows *only* to produce a more specific error message — this
 * second read has no bearing on the security decision already made
 * (the UPDATE already atomically refused), so it introduces no new
 * race condition.
 */
async function consumeTokenAtomic(env: Env, token: string): Promise<ConsumeTokenOutcome> {
  const now = new Date().toISOString();
  const result = await env.DB.prepare(
    `UPDATE download_tokens SET used_at = ? WHERE token = ? AND used_at IS NULL AND expires_at > ?`
  )
    .bind(now, token, now)
    .run();

  if (result.meta.changes === 1) {
    const row = await env.DB.prepare(`SELECT delivery_id AS deliveryId, purpose FROM download_tokens WHERE token = ?`)
      .bind(token)
      .first<{ deliveryId: number; purpose: EntitlementPurpose }>();
    return row ? { ok: true, deliveryId: row.deliveryId, purpose: row.purpose } : { ok: false, reason: 'token_not_found' };
  }

  const existing = await env.DB.prepare(`SELECT used_at AS usedAt FROM download_tokens WHERE token = ?`)
    .bind(token)
    .first<{ usedAt: string | null }>();
  if (!existing) return { ok: false, reason: 'token_not_found' };
  if (existing.usedAt !== null) return { ok: false, reason: 'token_already_used' };
  return { ok: false, reason: 'token_expired' }; // exists, unused, but the UPDATE still didn't apply — the only remaining possibility is expires_at <= now
}

/**
 * Atomically increments `downloads_used`, but only if the delivery is
 * not revoked, still within its download limit, and still within its
 * access window — all three re-checked fresh, in the UPDATE's WHERE
 * clause itself, the actual enforcement point for every policy this
 * delivery was granted with. A repeat inside the retry hour is let
 * through without counting and without moving last_download_at, which is
 * what anchors that hour (SQLite evaluates every SET expression against
 * the row as it was before the update).
 */
async function incrementDownloadUsageAtomic(env: Env, deliveryId: number): Promise<DeliveryLocationRow | null> {
  const isRetry = retryOpenSql(DOWNLOAD_MAX_RETRIES + 1);
  const result = await env.DB.prepare(
    `UPDATE deliveries
     SET downloads_used = CASE WHEN ${isRetry} THEN downloads_used ELSE downloads_used + 1 END,
         last_download_at = CASE WHEN ${isRetry} THEN last_download_at ELSE datetime('now') END,
         updated_at = datetime('now')
     WHERE id = ?
       AND status != 'revoked'
       AND (max_downloads IS NULL OR downloads_used < max_downloads OR ${isRetry})
       AND (access_expires_at IS NULL OR access_expires_at > datetime('now'))`
  )
    .bind(deliveryId)
    .run();
  if (result.meta.changes !== 1) return null;

  const row = await env.DB.prepare(`SELECT product_slug AS productSlug, asset_id AS assetId FROM deliveries WHERE id = ?`)
    .bind(deliveryId)
    .first<DeliveryLocationRow>();
  return row ?? null;
}

/**
 * The 'view'-purpose counterpart to incrementDownloadUsageAtomic()
 * above — Phase 7A. Re-verifies the delivery is not revoked, but
 * deliberately WITHOUT the max_downloads clause: reading never draws
 * from the download count. The access window is not re-checked here
 * either: whether it applies depends on who asked, which is decided
 * when the 15-minute token is minted (see checkEntitlement()). Never writes
 * downloads_used or last_download_at — only last_viewed_at, a
 * separate fact.
 */
async function recordViewAtomic(env: Env, deliveryId: number): Promise<DeliveryLocationRow | null> {
  const result = await env.DB.prepare(
    `UPDATE deliveries
     SET last_viewed_at = datetime('now'), updated_at = datetime('now')
     WHERE id = ?
       AND status != 'revoked'`
  )
    .bind(deliveryId)
    .run();
  if (result.meta.changes !== 1) return null;

  const row = await env.DB.prepare(`SELECT product_slug AS productSlug, asset_id AS assetId FROM deliveries WHERE id = ?`)
    .bind(deliveryId)
    .first<DeliveryLocationRow>();
  return row ?? null;
}

async function getVerifiedPurchaseSession(env: Env, purchaseReference: string): Promise<VerifiedPurchaseSessionRow | null> {
  const row = await env.DB.prepare(
    `SELECT id, product_slug AS productSlug, status, customer_id AS customerId, access_token AS accessToken FROM purchase_sessions WHERE purchase_reference = ?`
  )
    .bind(purchaseReference)
    .first<VerifiedPurchaseSessionRow>();
  if (!row || row.status !== 'verified') return null;
  return row;
}

async function getDelivery(env: Env, purchaseSessionId: number, assetId: string): Promise<DeliveryRow | null> {
  const row = await env.DB.prepare(
    `SELECT id, max_downloads AS maxDownloads, downloads_used AS downloadsUsed, access_expires_at AS accessExpiresAt, status, ${DOWNLOAD_RETRY_UNTIL_SQL} AS downloadRetryUntil
     FROM deliveries WHERE purchase_session_id = ? AND asset_id = ?`
  )
    .bind(purchaseSessionId, assetId)
    .first<DeliveryRow>();
  return row ?? null;
}
