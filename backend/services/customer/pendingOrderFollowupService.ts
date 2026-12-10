/**
 * Pending-Order Follow-up Service — Order Follow-up & Customer Review
 * Email Automation, Journey 1 (pending, not-yet-completed checkouts).
 * Deliberate structural copy of purchaseFollowupService.ts (itself a
 * copy of reviewReminderService.ts) — reusing the same proven atomic
 * per-purchase claim table pattern for a THIRD, structurally identical
 * "one-time-only, delayed, per-purchase" send. See migration
 * 0059_pending_order_followup.sql's header comment for the schema
 * rationale.
 *
 * History: this ran in production on 5-6 September 2026 and was then
 * lost by accident (its files were never committed, so the next deploy
 * dropped it). Restored in December 2026 with five changes:
 *
 *  - Every active book, not only the GSE one.
 *  - Only people who ticked the optional marketing box at checkout.
 *  - Sent the same day (FOLLOWUP_DELAY_HOURS) and never for a checkout
 *    older than MAX_AGE_HOURS. The first run in September emailed a
 *    backlog of weeks-old checkouts and nobody bought.
 *  - Paystack is asked whether the payment succeeded before anything is
 *    sent. A missed webhook leaves a PAID order 'pending' here, and
 *    that buyer must never be told they did not pay.
 *  - Timestamps are compared with SQLite datetime(), because
 *    created_at ('2026-12-10 08:19:05') and an ISO string
 *    ('2026-12-10T08:19:05Z') do not sort correctly as plain text.
 *
 * Three real differences from purchaseFollowupService.ts:
 *
 * 1. Targets `purchase_sessions.status = 'pending'`, not 'verified'.
 *    A pending session has no customer_id yet (only ever set at
 *    verification), so there is no customers/customer_profiles row to
 *    key dedup/opt-out off — pending_order_followup_opt_outs
 *    (migration 0059) is keyed by customer_email instead.
 *
 * 2. "Status safety" re-check (isStillEligibleToSend, below): the
 *    order status this function last observed can be stale by the time
 *    the email actually goes out — a pending session can become
 *    verified (or independently fail/expire/get cancelled) in the gap
 *    between the eligibility query and the send. Sending a "you never
 *    finished checking out" email to someone who has since completed
 *    the purchase would be wrong. The 'not_needed' status settles this
 *    outcome once and never retries it — it is not a failure.
 *
 * 3. Same-customer/same-product dedup across MULTIPLE pending sessions:
 *    a customer can abandon checkout for the same book more than once,
 *    creating several independent purchase_sessions rows, each of
 *    which would otherwise qualify for its own separate follow-up
 *    email. isStillEligibleToSend() also refuses to send if any OTHER
 *    pending session for the same email+product has already been sent
 *    one — checked freshly per row, immediately before sending, so a
 *    second abandoned session processed later in the very same run
 *    correctly sees the first one's completed send. (A true concurrent
 *    double Cron Trigger delivery hitting two different sibling
 *    sessions at the exact same instant is a residual risk this shares
 *    with the existing analogous services, which have no equivalent
 *    cross-row guard at all — not a regression introduced here.)
 */

import type { Env } from '../../worker/env';
import type { Logger } from '../../utils/logger';
import { sendEmail } from '../emailService';
import { generatePendingOrderFollowupOptOutToken } from '../../utils/customerToken';
import * as auditService from '../admin/auditService';
import { getPaymentProvider } from '../payments';

/** Longer than the 30-minute checkout session, so nobody is emailed mid-payment; short enough to arrive the same day. */
const FOLLOWUP_DELAY_HOURS = 3;

/** A reminder about a checkout older than this is noise, not help. Also what stops the first run after a deploy from emailing a backlog. */
const MAX_AGE_HOURS = 72;

/** Same defensive per-run cap and reasoning as purchaseFollowupService.ts's MAX_FOLLOWUPS_PER_RUN. */
const MAX_FOLLOWUPS_PER_RUN = 200;

/** Same reasoning as purchaseFollowupService.ts's MAX_SEND_ATTEMPTS. */
const MAX_SEND_ATTEMPTS = 3;

/** Same reasoning as purchaseFollowupService.ts's CLAIM_STALE_MINUTES. */
const CLAIM_STALE_MINUTES = 10;

/** Lets the sale be credited to this email in the existing acquisition reports. */
const TRACKING_QUERY = '?utm_source=email&utm_medium=email&utm_campaign=unpaid_checkout';
const CONTACT_URL_PATH = '/contact/';

interface DuePendingOrderRow {
  purchaseSessionId: number;
  email: string;
  purchaseReference: string;
  productSlug: string;
  productTitle: string;
}

async function findDuePendingOrders(env: Env): Promise<DuePendingOrderRow[]> {
  const staleClaimCutoff = new Date(Date.now() - CLAIM_STALE_MINUTES * 60_000).toISOString();

  const { results } = await env.DB.prepare(
    `SELECT ps.id AS purchaseSessionId, ps.customer_email AS email, ps.purchase_reference AS purchaseReference,
            ps.product_slug AS productSlug, ps.product_title AS productTitle
     FROM purchase_sessions ps
     JOIN products p ON p.slug = ps.product_slug AND p.status = 'active' AND p.deleted_at IS NULL
     LEFT JOIN pending_order_followup_attempts poa ON poa.purchase_session_id = ps.id
     LEFT JOIN pending_order_followup_opt_outs oo ON oo.email = lower(trim(ps.customer_email))
     WHERE ps.status = 'pending'
       AND ps.customer_email IS NOT NULL
       AND ps.marketing_opt_in = 1
       AND datetime(ps.created_at) <= datetime('now', ?)
       AND datetime(ps.created_at) >= datetime('now', ?)
       AND oo.opted_out_at IS NULL
       AND (
         poa.id IS NULL
         OR poa.status = 'failed'
         OR (poa.status = 'claimed' AND poa.claimed_at <= ?)
       )
       -- A production data audit found real cases of this: the same
       -- email has a 'pending' session (this abandoned/retried
       -- checkout) AND a SEPARATE, already-'verified' session for the
       -- same book — the customer already owns it. Checking only this
       -- row's own status is not enough; the customer's overall
       -- entitlement must be excluded too, or someone who already
       -- bought the book gets told they never finished checking out.
       AND NOT EXISTS (
         SELECT 1 FROM purchase_sessions v
         WHERE v.status = 'verified'
           AND lower(trim(v.customer_email)) = lower(trim(ps.customer_email))
           -- ...or bought anything else (the bundle, say) after leaving
           -- this checkout: they found what they wanted.
           AND (v.product_slug = ps.product_slug OR datetime(v.verified_at) >= datetime(ps.created_at))
       )
     ORDER BY ps.created_at ASC
     LIMIT ?`
  )
    .bind(`-${FOLLOWUP_DELAY_HOURS} hours`, `-${MAX_AGE_HOURS} hours`, staleClaimCutoff, MAX_FOLLOWUPS_PER_RUN)
    .all<DuePendingOrderRow>();

  return results;
}

/** Same atomic INSERT ... ON CONFLICT DO UPDATE ... WHERE idiom as purchaseFollowupService.ts's claimFollowupAttempt() — see that function's own comment for the full concurrency reasoning, identical here. */
async function claimFollowupAttempt(env: Env, purchaseSessionId: number): Promise<boolean> {
  const now = new Date().toISOString();
  const staleClaimCutoff = new Date(Date.now() - CLAIM_STALE_MINUTES * 60_000).toISOString();

  const result = await env.DB.prepare(
    `INSERT INTO pending_order_followup_attempts (purchase_session_id, status, attempt_count, claimed_at)
     VALUES (?, 'claimed', 1, ?)
     ON CONFLICT(purchase_session_id) DO UPDATE SET
       status = 'claimed',
       attempt_count = pending_order_followup_attempts.attempt_count + 1,
       claimed_at = ?,
       completed_at = NULL
     WHERE pending_order_followup_attempts.status = 'failed'
        OR (pending_order_followup_attempts.status = 'claimed' AND pending_order_followup_attempts.claimed_at <= ?)`
  )
    .bind(purchaseSessionId, now, now, staleClaimCutoff)
    .run();

  return result.meta.changes === 1;
}

/**
 * The "status safety" gate, run immediately after a successful claim
 * and immediately before sendEmail() — see this file's own header
 * comment (difference 2 and 3) for why both checks live here rather
 * than only in the initial eligibility query.
 */
export async function isStillEligibleToSend(env: Env, purchaseSessionId: number, email: string): Promise<boolean> {
  const session = await env.DB.prepare(`SELECT status, product_slug AS productSlug, created_at AS createdAt FROM purchase_sessions WHERE id = ?`)
    .bind(purchaseSessionId)
    .first<{ status: string; productSlug: string; createdAt: string }>();
  if (!session || session.status !== 'pending') return false;

  const normalizedEmail = email.trim().toLowerCase();

  const optOut = await env.DB.prepare(`SELECT opted_out_at FROM pending_order_followup_opt_outs WHERE email = ?`)
    .bind(normalizedEmail)
    .first<{ opted_out_at: string | null }>();
  if (optOut?.opted_out_at) return false;

  const sentSibling = await env.DB.prepare(
    `SELECT 1 FROM purchase_sessions ps2
     JOIN pending_order_followup_attempts poa2 ON poa2.purchase_session_id = ps2.id
     WHERE ps2.id != ?
       AND ps2.product_slug = ?
       AND lower(trim(ps2.customer_email)) = ?
       AND poa2.status = 'sent'
     LIMIT 1`
  )
    .bind(purchaseSessionId, session.productSlug, normalizedEmail)
    .first();
  if (sentSibling) return false;

  // Same guard as findDuePendingOrders()'s NOT EXISTS clause, re-run
  // here for the same reason as the 'pending' status re-check above:
  // the customer could complete a SEPARATE verified purchase of this
  // book in the gap between being selected as a candidate and actually
  // being sent to.
  const verifiedElsewhere = await env.DB.prepare(
    `SELECT 1 FROM purchase_sessions v
     WHERE v.status = 'verified' AND lower(trim(v.customer_email)) = ?
       AND (v.product_slug = ? OR datetime(v.verified_at) >= datetime(?))
     LIMIT 1`
  )
    .bind(normalizedEmail, session.productSlug, session.createdAt)
    .first();
  if (verifiedElsewhere) return false;

  return true;
}

/**
 * 'in_progress' is a Mobile Money prompt still being approved, which is
 * not an abandoned checkout. 'in_progress' and 'unknown' (Paystack
 * unreachable) both mean: do not send now, try again on a later run.
 */
async function checkWithPaystack(env: Env, logger: Logger, purchaseReference: string): Promise<'unpaid' | 'paid' | 'in_progress' | 'unknown'> {
  try {
    const result = await getPaymentProvider(env).verifyPayment(purchaseReference, env);
    if (result.status === 'success') return 'paid';
    if (result.status === 'pending') return 'in_progress';
    return 'unpaid';
  } catch (err) {
    logger.warn('pending_order_followups.payment_check_failed', { purchaseReference, error: err instanceof Error ? err.message : String(err) });
    return 'unknown';
  }
}

async function settleFollowupAttempt(
  env: Env,
  purchaseSessionId: number,
  status: 'sent' | 'failed' | 'permanently_failed' | 'not_needed',
  emailLogId: number | null
): Promise<void> {
  await env.DB.prepare(
    `UPDATE pending_order_followup_attempts SET status = ?, completed_at = ?, last_email_log_id = ? WHERE purchase_session_id = ?`
  )
    .bind(status, new Date().toISOString(), emailLogId, purchaseSessionId)
    .run();
}

/** Same lazy-generation-on-first-send precedent as purchaseFollowupService.ts's getOrCreateOptOutToken(), adapted for an email-keyed table with no pre-existing row guaranteed to exist. */
async function getOrCreateOptOutToken(env: Env, email: string): Promise<string> {
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await env.DB.prepare(`SELECT token FROM pending_order_followup_opt_outs WHERE email = ?`)
    .bind(normalizedEmail)
    .first<{ token: string | null }>();
  if (existing?.token) return existing.token;

  const token = generatePendingOrderFollowupOptOutToken();
  await env.DB.prepare(
    `INSERT INTO pending_order_followup_opt_outs (email, token) VALUES (?, ?)
     ON CONFLICT(email) DO UPDATE SET token = excluded.token WHERE pending_order_followup_opt_outs.token IS NULL`
  )
    .bind(normalizedEmail, token)
    .run();

  const finalRow = await env.DB.prepare(`SELECT token FROM pending_order_followup_opt_outs WHERE email = ?`)
    .bind(normalizedEmail)
    .first<{ token: string }>();
  return finalRow!.token;
}

export interface PendingOrderFollowupRunResult {
  eligible: number;
  claimed: number;
  sent: number;
  notNeeded: number;
}

/** Same "never throws, finds/claims/re-checks/sends/settles" shape as purchaseFollowupService.ts's sendDuePurchaseFollowups() — see that function's own comment. Processes rows sequentially (not Promise.all) so the sibling-dedup re-check in isStillEligibleToSend() sees any send completed earlier in the same run. */
export async function sendDuePendingOrderFollowups(env: Env, logger: Logger, siteBaseUrl: string): Promise<PendingOrderFollowupRunResult> {
  const due = await findDuePendingOrders(env);
  let claimed = 0;
  let sent = 0;
  let notNeeded = 0;

  for (const row of due) {
    const won = await claimFollowupAttempt(env, row.purchaseSessionId);
    if (!won) continue;
    claimed += 1;

    const stillEligible = await isStillEligibleToSend(env, row.purchaseSessionId, row.email);
    if (!stillEligible) {
      notNeeded += 1;
      await settleFollowupAttempt(env, row.purchaseSessionId, 'not_needed', null);
      continue;
    }

    const payment = await checkWithPaystack(env, logger, row.purchaseReference);
    if (payment === 'paid') {
      // A real customer who paid and was never fulfilled. Not this
      // job's to repair, but it must be visible, not silently skipped.
      notNeeded += 1;
      await settleFollowupAttempt(env, row.purchaseSessionId, 'not_needed', null);
      logger.error('pending_order_followups.paid_but_unfulfilled', { purchaseReference: row.purchaseReference });
      await auditService.record(env, logger, {
        actorType: 'system',
        actorId: null,
        action: 'customer.paid_order_still_pending',
        entityType: 'purchase_session',
        entityId: row.purchaseSessionId,
        metadata: { purchaseReference: row.purchaseReference },
      });
      continue;
    }
    if (payment !== 'unpaid') {
      await settleFollowupAttempt(env, row.purchaseSessionId, 'failed', null);
      continue;
    }

    const optOutToken = await getOrCreateOptOutToken(env, row.email);
    const productUrl = `${siteBaseUrl}/books/${row.productSlug}/${TRACKING_QUERY}#buy`;
    const contactUrl = `${siteBaseUrl}${CONTACT_URL_PATH}`;
    const optOutUrl = `${siteBaseUrl}/api/customer/pending-order-followup/opt-out?token=${optOutToken}`;

    const result = await sendEmail(env, logger, {
      template: 'customer-pending-order-followup',
      to: row.email,
      data: { productTitle: row.productTitle, productUrl, contactUrl, optOutUrl },
      listUnsubscribeUrl: optOutUrl,
      entityType: 'purchase_session',
      entityId: row.purchaseSessionId,
    });

    const attemptRow = await env.DB.prepare(`SELECT attempt_count AS attemptCount FROM pending_order_followup_attempts WHERE purchase_session_id = ?`)
      .bind(row.purchaseSessionId)
      .first<{ attemptCount: number }>();
    const attemptCount = attemptRow?.attemptCount ?? 1;

    if (result.sent) {
      sent += 1;
      await settleFollowupAttempt(env, row.purchaseSessionId, 'sent', result.emailLogId);
      await auditService.record(env, logger, {
        actorType: 'system',
        actorId: null,
        action: 'customer.pending_order_followup_sent',
        entityType: 'purchase_session',
        entityId: row.purchaseSessionId,
        metadata: { purchaseReference: row.purchaseReference },
      });
    } else {
      const terminal = result.permanentFailure || attemptCount >= MAX_SEND_ATTEMPTS;
      const status = terminal ? 'permanently_failed' : 'failed';
      await settleFollowupAttempt(env, row.purchaseSessionId, status, result.emailLogId);

      if (terminal) {
        await auditService.record(env, logger, {
          actorType: 'system',
          actorId: null,
          action: 'customer.pending_order_followup_failed',
          entityType: 'purchase_session',
          entityId: row.purchaseSessionId,
          metadata: { purchaseReference: row.purchaseReference, attemptCount, permanentFailure: result.permanentFailure },
        });
      }
    }
  }

  logger.info('pending_order_followups.run_complete', { eligible: due.length, claimed, sent, notNeeded });

  return { eligible: due.length, claimed, sent, notNeeded };
}

/** Same "always succeeds, never errors" one-click opt-out as purchaseFollowupService.ts's optOutOfPurchaseFollowups() — see that function's own comment. */
export async function optOutOfPendingOrderFollowups(env: Env, logger: Logger, tokenInput: unknown): Promise<void> {
  if (typeof tokenInput !== 'string' || tokenInput.length === 0) return;

  const result = await env.DB.prepare(`UPDATE pending_order_followup_opt_outs SET opted_out_at = ? WHERE token = ? AND opted_out_at IS NULL`)
    .bind(new Date().toISOString(), tokenInput)
    .run();

  if (result.meta.changes === 1) {
    logger.info('customer.pending_order_followups_opted_out', {});
  }
}
