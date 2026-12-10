-- ============================================================
-- 0064_email_course.sql — free "Buy your first GSE share" email course.
--
-- One row per subscriber per course. Lesson 1 is sent at signup; the
-- daily 06:00 Cron sends the rest. See services/emailCourseService.ts.
--
-- lessons_sent is the lesson number last delivered (0 = none yet).
-- next_send_at uses SQLite's datetime() text format so it compares
-- correctly with datetime('now').
-- claimed_at is the per-run lock: a row is only sent to by the run that
-- set it, and a lock older than 10 minutes is treated as abandoned.
--
-- Additive only. Rollback: `DROP TABLE email_course_enrollments;`.
-- Nothing else references it; signups then simply stop enrolling.
-- ============================================================

CREATE TABLE email_course_enrollments (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  subscriber_id    INTEGER NOT NULL REFERENCES newsletter_subscribers(id),
  course_slug      TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'stopped')),
  lessons_sent     INTEGER NOT NULL DEFAULT 0,
  next_send_at     TEXT,
  claimed_at       TEXT,
  failed_attempts  INTEGER NOT NULL DEFAULT 0,
  enrolled_at      TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at     TEXT,
  updated_at       TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (subscriber_id, course_slug)
);

CREATE INDEX idx_email_course_enrollments_due ON email_course_enrollments(status, next_send_at);
