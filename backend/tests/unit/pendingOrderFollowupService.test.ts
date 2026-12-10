/**
 * Unit tests: pending-order-followup lifecycle — Order Follow-up &
 * Customer Review Email Automation, Journey 1. A deliberate structural
 * mirror of tests/unit/purchaseFollowupService.test.ts, covering the
 * same class of requirements (delay timing, one send per purchase,
 * opt-out support, audit logging, concurrency/retry guarantees) against
 * pendingOrderFollowupService.ts — plus two things that service has no
 * equivalent for, because pending orders are structurally different
 * from verified purchases:
 *
 * - A pending purchase_session normally has NO customer_id (only set
 *   at verification) — the mirrored test suite's "never follows up an
 *   orphaned (no customer_id) purchase" case is INVERTED here: a
 *   no-customer_id row is the ordinary case this service must handle,
 *   not an edge case to exclude.
 * - The same customer can abandon checkout for the same product more
 *   than once, creating several independent purchase_sessions rows —
 *   isStillEligibleToSend()'s sibling-dedup check (tested directly
 *   below, since reproducing the exact claim/send race it also guards
 *   against would need fragile concurrency timing) must ensure only
 *   one of them ever results in a sent email.
 *
 * December 2026: every send now needs an active product, the checkout's
 * marketing opt-in, a checkout no older than 72 hours, and Paystack's
 * confirmation that the payment did not succeed. The seeds below satisfy
 * all four by default; each rule also has its own test.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { env } from 'cloudflare:test';
import { sendDuePendingOrderFollowups, optOutOfPendingOrderFollowups, isStillEligibleToSend } from '../../services/customer/pendingOrderFollowupService';
import { createLogger } from '../../utils/logger';
import { queueResendResponseStickyOverride, clearResendResponseStickyOverride, queueVerifyResponse } from '../outboundMock';

const logger = createLogger('test-request-id', 'test');
const SITE_BASE_URL = 'https://example.com';
const GSE_PRODUCT_SLUG = 'understanding-the-ghana-stock-exchange';

async function seedProduct(slug: string, status = 'active'): Promise<void> {
  await env.DB.prepare(`DELETE FROM products WHERE slug = ?`).bind(slug).run();
  await env.DB.prepare(
    `INSERT INTO products (slug, product_id, title, status, price_pesewas, product_type, topic) VALUES (?, ?, 'Understanding the Ghana Stock Exchange', ?, 3900, 'ebook', 'investing')`
  )
    .bind(slug, `prod-${slug}`, status)
    .run();
}

function paystackAnswer(reference: string, status: string) {
  return { status: true, message: 'ok', data: { reference, status, amount: 3900, currency: 'GHS' } };
}

interface SeedOptions {
  productSlug?: string;
  optIn?: 0 | 1;
  paystackStatus?: string | null;
}

async function seedPendingPurchase(email: string, reference: string, createdHoursAgo: number, options: SeedOptions = {}): Promise<number> {
  const { productSlug = GSE_PRODUCT_SLUG, optIn = 1, paystackStatus = 'abandoned' } = options;
  const insert = await env.DB.prepare(
    `INSERT INTO purchase_sessions (purchase_reference, product_slug, product_id, product_title, amount_pesewas, currency, status, customer_email, marketing_opt_in, created_at, expires_at)
     VALUES (?, ?, 'prod-gse', 'Understanding the Ghana Stock Exchange', 3900, 'GHS', 'pending', ?, ?, datetime('now', ? || ' hours'), datetime('now', ? || ' hours', '+30 minutes'))`
  )
    .bind(reference, productSlug, email, optIn, String(-createdHoursAgo), String(-createdHoursAgo))
    .run();
  if (paystackStatus) await queueVerifyResponse(env as any, reference, paystackAnswer(reference, paystackStatus));
  return Number(insert.meta.last_row_id);
}

describe('pendingOrderFollowupService.sendDuePendingOrderFollowups', () => {
  beforeEach(async () => {
    await env.DB.exec('DELETE FROM audit_logs');
    await env.DB.exec('DELETE FROM pending_order_followup_attempts');
    await env.DB.exec('DELETE FROM pending_order_followup_opt_outs');
    await env.DB.exec('DELETE FROM email_log');
    await env.DB.exec('DELETE FROM purchase_sessions');
    await seedProduct(GSE_PRODUCT_SLUG);
  });

  afterEach(async () => {
    await clearResendResponseStickyOverride(env as any);
  });

  it('sends a follow-up for a pending purchase past the delay window', async () => {
    await seedPendingPurchase('pending-0001@example.com', 'RWL-PENDING-0001', 25);

    const result = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(result.eligible).toBe(1);
    expect(result.sent).toBe(1);

    const logged = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM email_log WHERE template = 'customer-pending-order-followup'`
    ).first<{ n: number }>();
    expect(logged?.n).toBe(1);
  });

  it('does not follow up a purchase pending too recently', async () => {
    await seedPendingPurchase('pending-0002@example.com', 'RWL-PENDING-0002', 1);

    const result = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(result.eligible).toBe(0);
  });

  it('one follow-up per purchase-session: a second run does not re-send', async () => {
    await seedPendingPurchase('pending-0003@example.com', 'RWL-PENDING-0003', 25);

    const first = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(first.sent).toBe(1);

    const second = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(second.eligible).toBe(0);

    const logCount = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM email_log WHERE template = 'customer-pending-order-followup'`
    ).first<{ n: number }>();
    expect(logCount?.n).toBe(1);
  });

  it('never follows up an email that has opted out', async () => {
    const email = 'pending-optout@example.com';
    await seedPendingPurchase(email, 'RWL-PENDING-0004', 25);
    await env.DB.prepare(`INSERT INTO pending_order_followup_opt_outs (email, opted_out_at, token) VALUES (?, datetime('now'), 'x')`)
      .bind(email)
      .run();

    const result = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(result.eligible).toBe(0);
  });

  it('correctly includes a pending purchase with no customer_id (the normal case for a pending order, unlike a verified purchase)', async () => {
    const id = await seedPendingPurchase('pending-0005@example.com', 'RWL-PENDING-0005', 25);
    const row = await env.DB.prepare('SELECT customer_id AS customerId FROM purchase_sessions WHERE id = ?').bind(id).first<{ customerId: number | null }>();
    expect(row?.customerId).toBeNull();

    const result = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(result.eligible).toBe(1);
    expect(result.sent).toBe(1);
  });

  it('never follows up a pending session when the same email already has a separate verified purchase of the same book', async () => {
    const email = 'pending-already-owns@example.com';
    await seedPendingPurchase(email, 'RWL-PENDING-ALREADY-OWNS', 25);
    await env.DB.prepare(
      `INSERT INTO purchase_sessions (purchase_reference, product_slug, product_id, product_title, amount_pesewas, currency, status, customer_email, verified_at, expires_at)
       VALUES ('RWL-VERIFIED-ALREADY-OWNS', ?, 'prod-gse', 'Understanding the Ghana Stock Exchange', 3900, 'GHS', 'verified', ?, datetime('now'), datetime('now', '+30 minutes'))`
    )
      .bind(GSE_PRODUCT_SLUG, email)
      .run();

    const result = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(result.eligible).toBe(0);
  });

  it('covers every active book', async () => {
    await seedProduct('some-other-book');
    await seedPendingPurchase('pending-0006@example.com', 'RWL-PENDING-0006', 5, { productSlug: 'some-other-book' });

    const result = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(result.sent).toBe(1);
  });

  it('never reminds about a book that is no longer on sale', async () => {
    await seedProduct('retired-book', 'archived');
    await seedPendingPurchase('pending-retired@example.com', 'RWL-PENDING-RETIRED', 5, { productSlug: 'retired-book' });

    const result = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(result.eligible).toBe(0);
  });

  it('never emails someone who did not tick the marketing box', async () => {
    await seedPendingPurchase('pending-no-consent@example.com', 'RWL-PENDING-NOCONSENT', 5, { optIn: 0 });

    const result = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(result.eligible).toBe(0);
  });

  it('never emails an old backlog: a checkout older than 72 hours is ignored', async () => {
    await seedPendingPurchase('pending-old@example.com', 'RWL-PENDING-OLD', 73);

    const result = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(result.eligible).toBe(0);
  });

  it('respects the delay to the hour, including within one calendar day', async () => {
    await seedPendingPurchase('pending-2h@example.com', 'RWL-PENDING-2H', 2);
    await seedPendingPurchase('pending-4h@example.com', 'RWL-PENDING-4H', 4);

    const result = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(result.eligible).toBe(1);
  });

  it('never tells a buyer who paid that they did not: Paystack says success, so no email, and the order is flagged', async () => {
    const id = await seedPendingPurchase('pending-paid@example.com', 'RWL-PENDING-PAID', 5, { paystackStatus: 'success' });

    const result = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(result.sent).toBe(0);
    expect(result.notNeeded).toBe(1);

    const flagged = await env.DB.prepare(`SELECT entity_id AS id FROM audit_logs WHERE action = 'customer.paid_order_still_pending'`).first<{ id: number }>();
    expect(Number(flagged?.id)).toBe(id);
    const emails = await env.DB.prepare(`SELECT COUNT(*) AS n FROM email_log`).first<{ n: number }>();
    expect(emails?.n).toBe(0);
  });

  it.each([
    ['still waiting for approval', 'ongoing'],
    ['unknown because Paystack cannot answer', null],
  ])('holds the email when the payment is %s, then sends once it is confirmed unpaid', async (_label, paystackStatus) => {
    const reference = `RWL-PENDING-HOLD-${paystackStatus}`;
    await seedPendingPurchase('pending-hold@example.com', reference, 5, { paystackStatus });

    const first = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(first.claimed).toBe(1);
    expect(first.sent).toBe(0);

    await queueVerifyResponse(env as any, reference, paystackAnswer(reference, 'abandoned'));
    const second = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(second.sent).toBe(1);
  });

  it('does not remind someone who bought something else (such as the bundle) after leaving this checkout', async () => {
    const email = 'pending-bought-bundle@example.com';
    await seedPendingPurchase(email, 'RWL-PENDING-BUNDLE', 5);
    await env.DB.prepare(
      `INSERT INTO purchase_sessions (purchase_reference, product_slug, product_id, product_title, amount_pesewas, currency, status, customer_email, verified_at, expires_at)
       VALUES ('RWL-VERIFIED-BUNDLE', 'the-bundle', 'prod-bundle', 'Bundle', 9900, 'GHS', 'verified', ?, datetime('now'), datetime('now', '+30 minutes'))`
    )
      .bind(email)
      .run();

    const result = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(result.eligible).toBe(0);
  });

  it('writes an audit log entry for each follow-up actually sent', async () => {
    const purchaseId = await seedPendingPurchase('pending-0007@example.com', 'RWL-PENDING-0007', 25);

    await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);

    const audit = await env.DB.prepare(
      `SELECT actor_type, entity_id FROM audit_logs WHERE action = 'customer.pending_order_followup_sent'`
    ).first<{ actor_type: string; entity_id: number }>();
    expect(audit?.actor_type).toBe('system');
    expect(audit?.entity_id).toBe(purchaseId);
  });

  it('generates an opt-out token lazily on first send', async () => {
    const email = 'pending-0008@example.com';
    await seedPendingPurchase(email, 'RWL-PENDING-0008', 25);

    const before = await env.DB.prepare('SELECT token FROM pending_order_followup_opt_outs WHERE email = ?').bind(email).first<{ token: string | null }>();
    expect(before).toBeNull();

    await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);

    const after = await env.DB.prepare('SELECT token FROM pending_order_followup_opt_outs WHERE email = ?').bind(email).first<{ token: string | null }>();
    expect(after?.token).toMatch(/^[a-f0-9]{64}$/);
  });

  it('does not send a second email for a second abandoned session of the same product by the same customer', async () => {
    const email = 'pending-sibling@example.com';
    await seedPendingPurchase(email, 'RWL-PENDING-SIBLING-A', 30);
    await seedPendingPurchase(email, 'RWL-PENDING-SIBLING-B', 25);

    const result = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(result.eligible).toBe(2);
    expect(result.sent).toBe(1);
    expect(result.notNeeded).toBe(1);

    const logCount = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM email_log WHERE template = 'customer-pending-order-followup' AND recipient = ?`
    )
      .bind(email)
      .first<{ n: number }>();
    expect(logCount?.n).toBe(1);
  });

  it('concurrent scheduled runs send exactly one follow-up for the same purchase, not two', async () => {
    await seedPendingPurchase('pending-concurrent@example.com', 'RWL-PENDING-CONCURRENT', 25);

    const [resultA, resultB] = await Promise.all([
      sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL),
      sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL),
    ]);

    expect(resultA.sent + resultB.sent).toBe(1);

    const logCount = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM email_log WHERE template = 'customer-pending-order-followup'`
    ).first<{ n: number }>();
    expect(logCount?.n).toBe(1);
  });

  it('a transient send failure remains eligible on a later run and succeeds once the outage clears', async () => {
    await seedPendingPurchase('pending-transient@example.com', 'RWL-PENDING-TRANSIENT', 25);

    await queueResendResponseStickyOverride(env as any, { status: 500, body: { message: 'simulated transient outage' } });
    const first = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(first.claimed).toBe(1);
    expect(first.sent).toBe(0);

    const attemptRow = await env.DB.prepare(
      `SELECT status FROM pending_order_followup_attempts WHERE purchase_session_id = (SELECT id FROM purchase_sessions WHERE purchase_reference = 'RWL-PENDING-TRANSIENT')`
    ).first<{ status: string }>();
    expect(attemptRow?.status).toBe('failed');

    await clearResendResponseStickyOverride(env as any);
    const second = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(second.sent).toBe(1);

    const finalStatus = await env.DB.prepare(
      `SELECT status FROM pending_order_followup_attempts WHERE purchase_session_id = (SELECT id FROM purchase_sessions WHERE purchase_reference = 'RWL-PENDING-TRANSIENT')`
    ).first<{ status: string }>();
    expect(finalStatus?.status).toBe('sent');
  });

  it('a persistently-failing send stops retrying after MAX_SEND_ATTEMPTS and is marked permanently_failed with an audit trail', async () => {
    await seedPendingPurchase('pending-maxattempts@example.com', 'RWL-PENDING-MAXATTEMPTS', 25);
    await queueResendResponseStickyOverride(env as any, { status: 500, body: { message: 'simulated persistent outage' } });

    await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    const third = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(third.claimed).toBe(1);

    const attemptRow = await env.DB.prepare(
      `SELECT status, attempt_count AS attemptCount FROM pending_order_followup_attempts WHERE purchase_session_id = (SELECT id FROM purchase_sessions WHERE purchase_reference = 'RWL-PENDING-MAXATTEMPTS')`
    ).first<{ status: string; attemptCount: number }>();
    expect(attemptRow?.status).toBe('permanently_failed');
    expect(attemptRow?.attemptCount).toBe(3);

    const fourth = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(fourth.eligible).toBe(0);

    const audit = await env.DB.prepare(`SELECT actor_type FROM audit_logs WHERE action = 'customer.pending_order_followup_failed'`).first<{ actor_type: string }>();
    expect(audit?.actor_type).toBe('system');
  });

  it('an immediately-permanent (4xx) send failure is marked permanently_failed on the very first attempt, not retried', async () => {
    await seedPendingPurchase('pending-permanent@example.com', 'RWL-PENDING-PERMANENT', 25);
    await queueResendResponseStickyOverride(env as any, { status: 400, body: { message: 'simulated invalid recipient' } });

    const result = await sendDuePendingOrderFollowups(env as any, logger, SITE_BASE_URL);
    expect(result.claimed).toBe(1);
    expect(result.sent).toBe(0);

    const attemptRow = await env.DB.prepare(
      `SELECT status, attempt_count AS attemptCount FROM pending_order_followup_attempts WHERE purchase_session_id = (SELECT id FROM purchase_sessions WHERE purchase_reference = 'RWL-PENDING-PERMANENT')`
    ).first<{ status: string; attemptCount: number }>();
    expect(attemptRow?.status).toBe('permanently_failed');
    expect(attemptRow?.attemptCount).toBe(1);
  });
});

/**
 * Direct coverage of the status-safety / sibling-dedup gate.
 * sendDuePendingOrderFollowups()'s own eligibility query hard-filters
 * on `status = 'pending'`, so the exact race this gate defends against
 * (an order becoming verified in the gap between being selected as a
 * candidate and the send actually happening) can only occur under true
 * concurrent execution — reproducing that reliably in a test would
 * need fragile timing. Testing the gate function directly proves its
 * logic is correct without that fragility.
 */
describe('pendingOrderFollowupService.isStillEligibleToSend', () => {
  beforeEach(async () => {
    await env.DB.exec('DELETE FROM pending_order_followup_attempts');
    await env.DB.exec('DELETE FROM pending_order_followup_opt_outs');
    await env.DB.exec('DELETE FROM purchase_sessions');
  });

  it('returns false once the order is no longer pending', async () => {
    const id = await seedPendingPurchase('eligible-0001@example.com', 'RWL-ELIGIBLE-0001', 25);
    await env.DB.prepare(`UPDATE purchase_sessions SET status = 'verified' WHERE id = ?`).bind(id).run();

    expect(await isStillEligibleToSend(env as any, id, 'eligible-0001@example.com')).toBe(false);
  });

  it('returns false once the email has opted out', async () => {
    const email = 'eligible-0002@example.com';
    const id = await seedPendingPurchase(email, 'RWL-ELIGIBLE-0002', 25);
    await env.DB.prepare(`INSERT INTO pending_order_followup_opt_outs (email, opted_out_at, token) VALUES (?, datetime('now'), 'x')`).bind(email).run();

    expect(await isStillEligibleToSend(env as any, id, email)).toBe(false);
  });

  it('returns false when a sibling session for the same email+product has already been sent', async () => {
    const email = 'eligible-0003@example.com';
    const sentSiblingId = await seedPendingPurchase(email, 'RWL-ELIGIBLE-0003-A', 30);
    const id = await seedPendingPurchase(email, 'RWL-ELIGIBLE-0003-B', 25);
    await env.DB.prepare(`INSERT INTO pending_order_followup_attempts (purchase_session_id, status, attempt_count) VALUES (?, 'sent', 1)`).bind(sentSiblingId).run();

    expect(await isStillEligibleToSend(env as any, id, email)).toBe(false);
  });

  it('returns false when the email already has a separate verified purchase of the same book', async () => {
    const email = 'eligible-0005@example.com';
    const id = await seedPendingPurchase(email, 'RWL-ELIGIBLE-0005', 25);
    await env.DB.prepare(
      `INSERT INTO purchase_sessions (purchase_reference, product_slug, product_id, product_title, amount_pesewas, currency, status, customer_email, verified_at, expires_at)
       VALUES ('RWL-ELIGIBLE-0005-VERIFIED', ?, 'prod-gse', 'Understanding the Ghana Stock Exchange', 3900, 'GHS', 'verified', ?, datetime('now'), datetime('now', '+30 minutes'))`
    )
      .bind(GSE_PRODUCT_SLUG, email)
      .run();

    expect(await isStillEligibleToSend(env as any, id, email)).toBe(false);
  });

  it('returns true for a genuinely still-pending, non-opted-out session with no sent sibling', async () => {
    const email = 'eligible-0004@example.com';
    const id = await seedPendingPurchase(email, 'RWL-ELIGIBLE-0004', 25);

    expect(await isStillEligibleToSend(env as any, id, email)).toBe(true);
  });
});

describe('pendingOrderFollowupService.optOutOfPendingOrderFollowups', () => {
  const email = 'opt-out-test@example.com';

  beforeEach(async () => {
    await env.DB.exec('DELETE FROM pending_order_followup_opt_outs');
    await env.DB.prepare(`INSERT INTO pending_order_followup_opt_outs (email, token) VALUES (?, ?)`).bind(email, 'b'.repeat(64)).run();
  });

  it('sets opted_out_at for a valid token', async () => {
    await optOutOfPendingOrderFollowups(env as any, logger, 'b'.repeat(64));

    const row = await env.DB.prepare('SELECT opted_out_at AS optedOutAt FROM pending_order_followup_opt_outs WHERE email = ?').bind(email).first<{ optedOutAt: string | null }>();
    expect(row?.optedOutAt).not.toBeNull();
  });

  it('is a silent no-op for an unrecognized token (never throws)', async () => {
    await expect(optOutOfPendingOrderFollowups(env as any, logger, 'not-a-real-token')).resolves.toBeUndefined();

    const row = await env.DB.prepare('SELECT opted_out_at AS optedOutAt FROM pending_order_followup_opt_outs WHERE email = ?').bind(email).first<{ optedOutAt: string | null }>();
    expect(row?.optedOutAt).toBeNull();
  });

  it('is idempotent — opting out twice does not error', async () => {
    await optOutOfPendingOrderFollowups(env as any, logger, 'b'.repeat(64));
    await expect(optOutOfPendingOrderFollowups(env as any, logger, 'b'.repeat(64))).resolves.toBeUndefined();
  });
});
