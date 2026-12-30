/**
 * Free email course: "Buy your first GSE share".
 *
 * Someone signs up on /gse-course/ (the ordinary newsletter form, so they
 * also join the newsletter list and every email carries its unsubscribe
 * link). Lesson 1 is sent straight away; the daily 06:00 Cron sends one
 * more lesson each morning, and the last email introduces the paid book
 * Understanding the Ghana Stock Exchange.
 *
 * Rules every send follows:
 *  - Only to a subscriber whose newsletter status is still 'subscribed'.
 *    An unsubscribe stops the course for good (status 'stopped').
 *  - Each row is locked by one run before sending (claimed_at), so two
 *    overlapping Cron runs can never send the same lesson twice.
 *  - The book offer is skipped for anyone who already owns the GSE book
 *    or the bundle that contains it; their course simply completes.
 *  - A failed send is retried on the next run; after MAX_FAILED_ATTEMPTS
 *    in a row the course stops rather than retrying forever.
 */

import type { Env } from '../worker/env';
import type { Logger } from '../utils/logger';
import { sendEmail, type EmailTemplateName } from './emailService';
import { getOrCreateUnsubscribeToken } from './unsubscribeService';

export const GSE_COURSE_SLUG = 'gse-first-share';

const GSE_BOOK_SLUG = 'understanding-the-ghana-stock-exchange';
/** Licenses for any of these products mean the person already has the GSE book. */
const GSE_BOOK_PRODUCT_IDS = [
  'prod-understanding-the-ghana-stock-exchange',
  'prod-understanding-the-ghana-stock-exchange-second-edition',
  'prod-financial-literacy-bundle',
];

/** Same public API origin newsletterService.ts uses for the List-Unsubscribe header. */
const API_BASE_URL = 'https://robayer-wealthlab-api.robayerwealthlab.workers.dev';

interface Lesson {
  template: EmailTemplateName;
  /** Whole days to wait after this lesson before the next one; null for the last lesson. */
  daysUntilNext: number | null;
  /** The book offer: skipped for people who already own the book. */
  isOffer?: boolean;
}

export const GSE_COURSE_LESSONS: Lesson[] = [
  { template: 'gse-course-lesson-1', daysUntilNext: 1 },
  { template: 'gse-course-lesson-2', daysUntilNext: 1 },
  { template: 'gse-course-lesson-3', daysUntilNext: 1 },
  { template: 'gse-course-lesson-4', daysUntilNext: 1 },
  { template: 'gse-course-lesson-5', daysUntilNext: 2 },
  { template: 'gse-course-lesson-6', daysUntilNext: null, isOffer: true },
];

const MAX_SENDS_PER_RUN = 200;
const MAX_FAILED_ATTEMPTS = 3;
const CLAIM_STALE_MINUTES = 10;

export function isGseCourseSource(source: string | null): boolean {
  return source !== null && source.replace(/^\/|\/$/g, '') === 'gse-course';
}

/**
 * The next lesson goes out on the first 06:00 Cron run on or after
 * midnight `days` days from now, so lessons arrive one per morning
 * whatever time of day someone signed up.
 */
function nextSendSql(days: number): string {
  return `datetime(date('now', '+${Math.max(0, Math.trunc(days))} days'))`;
}

function formatCedis(pesewas: number): string {
  const cedis = pesewas / 100;
  return `GH₵${Number.isInteger(cedis) ? cedis.toLocaleString('en-US') : cedis.toFixed(2)}`;
}

async function ownsGseBook(env: Env, email: string): Promise<boolean> {
  const placeholders = GSE_BOOK_PRODUCT_IDS.map(() => '?').join(', ');
  const row = await env.DB.prepare(
    `SELECT 1 AS owned
     FROM licenses l JOIN purchase_sessions ps ON ps.id = l.purchase_session_id
     WHERE lower(ps.customer_email) = lower(?) AND l.product_id IN (${placeholders}) AND l.revoked_at IS NULL
     LIMIT 1`
  )
    .bind(email.trim(), ...GSE_BOOK_PRODUCT_IDS)
    .first<{ owned: number }>();
  return row !== null;
}

export async function bookOfferData(env: Env, siteBaseUrl: string): Promise<Record<string, string> | null> {
  const book = await env.DB.prepare(
    `SELECT title, price_pesewas AS price, compare_at_price_pesewas AS compareAt
     FROM products WHERE slug = ? AND status = 'active' AND deleted_at IS NULL`
  )
    .bind(GSE_BOOK_SLUG)
    .first<{ title: string; price: number | null; compareAt: number | null }>();
  if (!book || book.price === null) return null;

  const priceLine =
    book.compareAt !== null && book.compareAt > book.price
      ? `${formatCedis(book.price)} (usually ${formatCedis(book.compareAt)})`
      : formatCedis(book.price);

  return {
    bookTitle: book.title,
    bookPrice: priceLine,
    bookUrl: `${siteBaseUrl}/books/${GSE_BOOK_SLUG}/?utm_source=email&utm_medium=course&utm_campaign=gse-first-share`,
  };
}

async function sendLesson(
  env: Env,
  logger: Logger,
  siteBaseUrl: string,
  subscriberId: number,
  email: string,
  lessonNumber: number
): Promise<'sent' | 'failed' | 'skipped'> {
  const lesson = GSE_COURSE_LESSONS[lessonNumber - 1];

  let extra: Record<string, string> = {};
  if (lesson.isOffer) {
    if (await ownsGseBook(env, email)) return 'skipped';
    const offer = await bookOfferData(env, siteBaseUrl);
    // No active book to offer (unpublished or unpriced): never send an offer email with a broken link.
    if (!offer) return 'skipped';
    extra = offer;
  }

  const token = await getOrCreateUnsubscribeToken(env, subscriberId);
  const result = await sendEmail(env, logger, {
    template: lesson.template,
    to: email,
    data: {
      unsubscribeUrl: `${siteBaseUrl}/newsletter/unsubscribe/?token=${token}`,
      courseUrl: `${siteBaseUrl}/gse-course/`,
      ...extra,
    },
    entityType: 'email_course_enrollment',
    entityId: subscriberId,
    listUnsubscribeUrl: `${API_BASE_URL}/api/newsletter/unsubscribe/${token}`,
  });
  // A template switched off in admin settings counts as delivered-by-choice, not a failure to retry.
  if (result.status === 'skipped') return 'skipped';
  return result.sent ? 'sent' : 'failed';
}

/** Records one lesson as done and schedules the next (or completes the course). */
async function advance(env: Env, enrollmentId: number, lessonNumber: number): Promise<void> {
  const lesson = GSE_COURSE_LESSONS[lessonNumber - 1];
  if (lesson.daysUntilNext === null || lessonNumber >= GSE_COURSE_LESSONS.length) {
    await env.DB.prepare(
      `UPDATE email_course_enrollments
       SET lessons_sent = ?, status = 'completed', completed_at = datetime('now'), next_send_at = NULL,
           claimed_at = NULL, failed_attempts = 0, updated_at = datetime('now')
       WHERE id = ?`
    )
      .bind(lessonNumber, enrollmentId)
      .run();
    return;
  }
  await env.DB.prepare(
    `UPDATE email_course_enrollments
     SET lessons_sent = ?, next_send_at = ${nextSendSql(lesson.daysUntilNext)},
         claimed_at = NULL, failed_attempts = 0, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(lessonNumber, enrollmentId)
    .run();
}

async function recordFailure(env: Env, enrollmentId: number): Promise<void> {
  await env.DB.prepare(
    `UPDATE email_course_enrollments
     SET failed_attempts = failed_attempts + 1,
         status = CASE WHEN failed_attempts + 1 >= ? THEN 'stopped' ELSE status END,
         claimed_at = NULL, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(MAX_FAILED_ATTEMPTS, enrollmentId)
    .run();
}

/**
 * Called from the newsletter signup when the form was on /gse-course/.
 * First signup: enrols and sends lesson 1 now. Signing up again while the
 * course is running or finished changes nothing (no duplicate lessons).
 * Someone whose course stopped (they unsubscribed, then came back) picks
 * up where they left off at the next morning's run.
 */
export async function enrollInGseCourse(
  env: Env,
  logger: Logger,
  siteBaseUrl: string,
  subscriberId: number,
  email: string
): Promise<'enrolled' | 'already_enrolled' | 'resumed'> {
  const inserted = await env.DB.prepare(
    `INSERT INTO email_course_enrollments (subscriber_id, course_slug, status, lessons_sent, claimed_at)
     VALUES (?, ?, 'active', 0, datetime('now'))
     ON CONFLICT (subscriber_id, course_slug) DO NOTHING`
  )
    .bind(subscriberId, GSE_COURSE_SLUG)
    .run();

  if (inserted.meta.changes === 1) {
    const enrollmentId = Number(inserted.meta.last_row_id);
    let outcome: 'sent' | 'failed' | 'skipped';
    try {
      outcome = await sendLesson(env, logger, siteBaseUrl, subscriberId, email, 1);
    } catch (err) {
      logger.error('email_course.lesson1_failed', { subscriberId, error: err instanceof Error ? err.message : String(err) });
      outcome = 'failed';
    }
    if (outcome === 'failed') {
      // Lesson 1 will be retried by the next Cron run instead.
      await env.DB.prepare(
        `UPDATE email_course_enrollments
         SET claimed_at = NULL, failed_attempts = 1, next_send_at = datetime('now'), updated_at = datetime('now')
         WHERE id = ?`
      )
        .bind(enrollmentId)
        .run();
    } else {
      await advance(env, enrollmentId, 1);
    }
    logger.info('email_course.enrolled', { course: GSE_COURSE_SLUG, subscriberId, lesson1: outcome });
    return 'enrolled';
  }

  const resumed = await env.DB.prepare(
    `UPDATE email_course_enrollments
     SET status = 'active', failed_attempts = 0, claimed_at = NULL, next_send_at = ${nextSendSql(0)}, updated_at = datetime('now')
     WHERE subscriber_id = ? AND course_slug = ? AND status = 'stopped'`
  )
    .bind(subscriberId, GSE_COURSE_SLUG)
    .run();
  return resumed.meta.changes === 1 ? 'resumed' : 'already_enrolled';
}

export interface CourseRunResult {
  eligible: number;
  sent: number;
  skipped: number;
  failed: number;
  stopped: number;
}

interface DueRow {
  id: number;
  subscriberId: number;
  lessonsSent: number;
  email: string;
  subscriberStatus: string;
}

/** The daily Cron job: sends every lesson that is due. */
export async function sendDueCourseLessons(env: Env, logger: Logger, siteBaseUrl: string): Promise<CourseRunResult> {
  const result: CourseRunResult = { eligible: 0, sent: 0, skipped: 0, failed: 0, stopped: 0 };

  const due = await env.DB.prepare(
    `SELECT e.id AS id, e.subscriber_id AS subscriberId, e.lessons_sent AS lessonsSent,
            s.email AS email, s.status AS subscriberStatus
     FROM email_course_enrollments e JOIN newsletter_subscribers s ON s.id = e.subscriber_id
     WHERE e.course_slug = ? AND e.status = 'active'
       AND e.next_send_at IS NOT NULL AND e.next_send_at <= datetime('now')
       AND (e.claimed_at IS NULL OR e.claimed_at < datetime('now', '-${CLAIM_STALE_MINUTES} minutes'))
     ORDER BY e.next_send_at
     LIMIT ?`
  )
    .bind(GSE_COURSE_SLUG, MAX_SENDS_PER_RUN)
    .all<DueRow>();

  for (const row of due.results) {
    result.eligible += 1;

    if (row.subscriberStatus !== 'subscribed') {
      await env.DB.prepare(
        `UPDATE email_course_enrollments SET status = 'stopped', claimed_at = NULL, updated_at = datetime('now') WHERE id = ? AND status = 'active'`
      )
        .bind(row.id)
        .run();
      result.stopped += 1;
      continue;
    }

    const lessonNumber = row.lessonsSent + 1;
    if (lessonNumber > GSE_COURSE_LESSONS.length) {
      await advance(env, row.id, GSE_COURSE_LESSONS.length);
      continue;
    }

    // Lock the row for this run only. lessons_sent in the WHERE clause
    // means a row another run already advanced is never sent to again.
    const claim = await env.DB.prepare(
      `UPDATE email_course_enrollments SET claimed_at = datetime('now'), updated_at = datetime('now')
       WHERE id = ? AND status = 'active' AND lessons_sent = ?
         AND (claimed_at IS NULL OR claimed_at < datetime('now', '-${CLAIM_STALE_MINUTES} minutes'))`
    )
      .bind(row.id, row.lessonsSent)
      .run();
    if (claim.meta.changes !== 1) continue;

    try {
      const outcome = await sendLesson(env, logger, siteBaseUrl, row.subscriberId, row.email, lessonNumber);
      if (outcome === 'failed') {
        await recordFailure(env, row.id);
        result.failed += 1;
      } else {
        await advance(env, row.id, lessonNumber);
        if (outcome === 'sent') result.sent += 1;
        else result.skipped += 1;
      }
    } catch (err) {
      logger.error('email_course.send_failed', { enrollmentId: row.id, error: err instanceof Error ? err.message : String(err) });
      await recordFailure(env, row.id);
      result.failed += 1;
    }
  }

  return result;
}
