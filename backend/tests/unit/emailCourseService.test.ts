/**
 * Free "Buy Your First GSE Share" email course: signup, daily lessons,
 * unsubscribe, the book offer and retries (services/emailCourseService.ts).
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SELF, env } from 'cloudflare:test';
import { subscribeToNewsletter } from '../../services/newsletterService';
import { sendDueCourseLessons, bookOfferData, GSE_COURSE_SLUG } from '../../services/emailCourseService';
import { createLogger } from '../../utils/logger';
import { queueResendResponseStickyOverride, clearResendResponseStickyOverride } from '../outboundMock';

const logger = createLogger('test-request-id', 'test');
const SITE = 'https://example.com';
const GSE_SLUG = 'understanding-the-ghana-stock-exchange';

async function seedGseBook(status = 'active'): Promise<void> {
  await env.DB.prepare(`DELETE FROM products WHERE slug = ?`).bind(GSE_SLUG).run();
  await env.DB.prepare(
    `INSERT INTO products (slug, product_id, title, status, price_pesewas, compare_at_price_pesewas, product_type, topic)
     VALUES (?, 'prod-understanding-the-ghana-stock-exchange', 'Understanding the Ghana Stock Exchange', ?, 8000, 10000, 'ebook', 'investing')`
  )
    .bind(GSE_SLUG, status)
    .run();
}

async function signUp(email: string, source = '/gse-course/'): Promise<void> {
  await subscribeToNewsletter(env as any, logger, { email, source });
}

async function enrollment(email: string) {
  return env.DB.prepare(
    `SELECT e.status, e.lessons_sent AS lessonsSent, e.failed_attempts AS failedAttempts, e.next_send_at AS nextSendAt
     FROM email_course_enrollments e JOIN newsletter_subscribers s ON s.id = e.subscriber_id
     WHERE s.email = ? AND e.course_slug = ?`
  )
    .bind(email, GSE_COURSE_SLUG)
    .first<{ status: string; lessonsSent: number; failedAttempts: number; nextSendAt: string | null }>();
}

/** Makes the next lesson due now, as if the next morning had arrived. */
async function makeDue(email: string): Promise<void> {
  await env.DB.prepare(
    `UPDATE email_course_enrollments SET next_send_at = datetime('now', '-1 minute')
     WHERE subscriber_id = (SELECT id FROM newsletter_subscribers WHERE email = ?)`
  )
    .bind(email)
    .run();
}

async function sentTemplates(email: string): Promise<string[]> {
  const rows = await env.DB.prepare(`SELECT template FROM email_log WHERE recipient = ? AND status = 'sent' ORDER BY id`).bind(email).all<{ template: string }>();
  return rows.results.map((r) => r.template);
}

async function grantGseLicense(email: string): Promise<void> {
  const session = await env.DB.prepare(
    `INSERT INTO purchase_sessions (purchase_reference, product_slug, product_id, product_title, amount_pesewas, currency, status, customer_email, created_at, expires_at)
     VALUES (?, ?, 'prod-understanding-the-ghana-stock-exchange', 'Understanding the Ghana Stock Exchange', 8000, 'GHS', 'verified', ?, datetime('now'), datetime('now', '+30 minutes'))`
  )
    .bind(`RWL-COURSE-${email}`, GSE_SLUG, email)
    .run();
  await env.DB.prepare(`INSERT INTO licenses (purchase_session_id, product_id, license_key) VALUES (?, 'prod-understanding-the-ghana-stock-exchange', ?)`)
    .bind(Number(session.meta.last_row_id), `KEY-${email}`)
    .run();
}

describe('GSE email course', () => {
  beforeEach(async () => {
    await env.DB.exec('DELETE FROM email_course_enrollments');
    await env.DB.exec('DELETE FROM unsubscribe_tokens');
    await env.DB.exec('DELETE FROM email_log');
    await env.DB.exec('DELETE FROM licenses');
    await env.DB.exec('DELETE FROM purchase_sessions');
    await env.DB.exec('DELETE FROM newsletter_subscribers');
    await seedGseBook();
  });

  afterEach(async () => {
    await clearResendResponseStickyOverride(env as any);
  });

  it('a /gse-course/ signup sends lesson 1 straight away instead of the welcome email', async () => {
    await signUp('course-a@example.com');

    expect(await sentTemplates('course-a@example.com')).toEqual(['gse-course-lesson-1']);
    const row = await enrollment('course-a@example.com');
    expect(row).toMatchObject({ status: 'active', lessonsSent: 1 });
    expect(row?.nextSendAt).not.toBeNull();
  });

  it('other signup pages are unaffected', async () => {
    await signUp('course-b@example.com', '/');
    expect(await sentTemplates('course-b@example.com')).toEqual(['newsletter-welcome']);
    expect(await enrollment('course-b@example.com')).toBeNull();
  });

  it('signing up again never repeats a lesson', async () => {
    await signUp('course-c@example.com');
    await signUp('course-c@example.com');
    expect(await sentTemplates('course-c@example.com')).toEqual(['gse-course-lesson-1']);
  });

  it('an existing newsletter subscriber can join the course', async () => {
    await signUp('course-d@example.com', '/');
    await signUp('course-d@example.com');
    expect(await sentTemplates('course-d@example.com')).toEqual(['newsletter-welcome', 'gse-course-lesson-1']);
  });

  it('the daily run sends nothing before the next lesson is due', async () => {
    await signUp('course-e@example.com');
    const result = await sendDueCourseLessons(env as any, logger, SITE);
    expect(result.eligible).toBe(0);
    expect(await sentTemplates('course-e@example.com')).toEqual(['gse-course-lesson-1']);
  });

  it('sends one lesson per run, all six in order, then completes', async () => {
    await signUp('course-f@example.com');
    for (let i = 2; i <= 6; i += 1) {
      await makeDue('course-f@example.com');
      const result = await sendDueCourseLessons(env as any, logger, SITE);
      expect(result.sent).toBe(1);
      // A second run the same morning sends nothing more.
      expect((await sendDueCourseLessons(env as any, logger, SITE)).sent).toBe(0);
    }
    expect(await sentTemplates('course-f@example.com')).toEqual([1, 2, 3, 4, 5, 6].map((n) => `gse-course-lesson-${n}`));
    expect(await enrollment('course-f@example.com')).toMatchObject({ status: 'completed', lessonsSent: 6, nextSendAt: null });
  });

  it('stops for good once the subscriber unsubscribes', async () => {
    await signUp('course-g@example.com');
    await env.DB.prepare(`UPDATE newsletter_subscribers SET status = 'unsubscribed' WHERE email = ?`).bind('course-g@example.com').run();
    await makeDue('course-g@example.com');

    const result = await sendDueCourseLessons(env as any, logger, SITE);
    expect(result.stopped).toBe(1);
    expect(result.sent).toBe(0);
    expect(await enrollment('course-g@example.com')).toMatchObject({ status: 'stopped', lessonsSent: 1 });
  });

  it('resumes where it stopped if they sign up again', async () => {
    await signUp('course-h@example.com');
    await env.DB.prepare(`UPDATE newsletter_subscribers SET status = 'unsubscribed' WHERE email = ?`).bind('course-h@example.com').run();
    await makeDue('course-h@example.com');
    await sendDueCourseLessons(env as any, logger, SITE);

    await signUp('course-h@example.com');
    await makeDue('course-h@example.com');
    await sendDueCourseLessons(env as any, logger, SITE);
    expect(await sentTemplates('course-h@example.com')).toEqual(['gse-course-lesson-1', 'gse-course-lesson-2']);
  });

  it('does not send the book offer to someone who already owns the book', async () => {
    await signUp('Course-Owner@example.com');
    await grantGseLicense('course-owner@example.com');
    for (let i = 2; i <= 6; i += 1) {
      await makeDue('Course-Owner@example.com');
      await sendDueCourseLessons(env as any, logger, SITE);
    }
    const sent = await sentTemplates('Course-Owner@example.com');
    expect(sent).toHaveLength(5);
    expect(sent).not.toContain('gse-course-lesson-6');
    expect(await enrollment('Course-Owner@example.com')).toMatchObject({ status: 'completed' });
  });

  it('a failed send is retried next run, and stops after three failures in a row', async () => {
    await signUp('course-i@example.com');
    await queueResendResponseStickyOverride(env as any, { status: 500, body: { message: 'outage' } });

    for (let i = 1; i <= 3; i += 1) {
      await makeDue('course-i@example.com');
      const result = await sendDueCourseLessons(env as any, logger, SITE);
      expect(result.failed).toBe(1);
    }
    expect(await enrollment('course-i@example.com')).toMatchObject({ status: 'stopped', lessonsSent: 1, failedAttempts: 3 });
  });

  it('a failure followed by a success carries on normally', async () => {
    await signUp('course-j@example.com');
    await queueResendResponseStickyOverride(env as any, { status: 500, body: { message: 'outage' } });
    await makeDue('course-j@example.com');
    await sendDueCourseLessons(env as any, logger, SITE);
    await clearResendResponseStickyOverride(env as any);
    await sendDueCourseLessons(env as any, logger, SITE);
    expect(await enrollment('course-j@example.com')).toMatchObject({ status: 'active', lessonsSent: 2, failedAttempts: 0 });
  });

  it('the offer shows the live price and the usual price', async () => {
    const offer = await bookOfferData(env as any, SITE);
    expect(offer?.bookPrice).toBe('GH₵80 (usually GH₵100)');
    expect(offer?.bookUrl).toContain('/books/understanding-the-ghana-stock-exchange/');
  });

  it('never sends an offer for a book that is not on sale', async () => {
    await seedGseBook('archived');
    expect(await bookOfferData(env as any, SITE)).toBeNull();
  });
});

describe('GET /gse-course/', () => {
  beforeEach(async () => {
    await seedGseBook();
  });

  it('renders the signup page with two signup forms', async () => {
    const res = await SELF.fetch('https://example.com/gse-course/');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('Buy your first GSE share');
    expect(html.match(/data-newsletter-form/g)).toHaveLength(2);
    expect(html).toContain('/books/understanding-the-ghana-stock-exchange/');
  });

  it('redirects the address without a trailing slash', async () => {
    const res = await SELF.fetch('https://example.com/gse-course', { redirect: 'manual' });
    expect(res.status).toBe(301);
    expect(res.headers.get('Location')).toBe('https://example.com/gse-course/');
  });
});
