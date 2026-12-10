-- ============================================================
-- 0059_pending_order_followup.sql — Order Follow-up & Customer Review
-- Email Automation, Phase 1 (Pending-Order Follow-up).
--
-- Deliberate structural copy of migration 0026 (purchase_followup),
-- itself a copy of 0021/0022 (review_reminder) — reusing the same
-- proven "atomic per-purchase claim table" pattern for a THIRD,
-- structurally identical "one-time-only, delayed, per-purchase" send.
-- See services/customer/pendingOrderFollowupService.ts's own header
-- comment for the full design rationale.
--
-- One real difference from both existing patterns: a PENDING purchase
-- has no customer_id yet (customer_id is only ever set at
-- verification — see purchase_sessions.customer_id's own schema
-- comment), so there is no customers/customer_profiles row to attach
-- an opt-out flag to the way review_reminder_opt_out and
-- purchase_followup_opt_out do. Opt-out here is keyed by the EMAIL
-- ADDRESS itself (purchase_sessions.customer_email, captured at
-- checkout since Version 3.4.3 Milestone M6.3) — the only stable
-- identity that exists for someone who never completed a purchase.
--
-- Both additions here are additive only. Zero DROP, zero column
-- removal, no existing row's meaning changes.
--
-- Rollback: `DROP TABLE pending_order_followup_attempts; DROP TABLE
-- pending_order_followup_opt_outs;` — safe at any time. No other table
-- references either addition, and pendingOrderFollowupService.ts's own
-- eligibility query falls back to treating every pending purchase as
-- never-attempted if the attempts table doesn't exist, which would
-- only mean a purchase already followed-up gets a duplicate follow-up
-- once — not a data loss or corruption risk.
-- ============================================================

CREATE TABLE pending_order_followup_attempts (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  purchase_session_id  INTEGER NOT NULL UNIQUE REFERENCES purchase_sessions(id),
  -- 'not_needed' is the one status this table has that
  -- review_reminder_attempts/purchase_followup_attempts don't: the
  -- Section 5 "status safety" requirement (re-check the CURRENT order
  -- status immediately before sending, never trust the eligibility
  -- snapshot) means an order can genuinely resolve (become verified,
  -- fail, expire, or get cancelled) in the gap between being selected
  -- as a candidate and actually being sent to — a real, expected
  -- outcome, not a failure, and one that must never retry.
  status               TEXT NOT NULL DEFAULT 'claimed' CHECK (status IN ('claimed', 'sent', 'failed', 'permanently_failed', 'not_needed')),
  attempt_count        INTEGER NOT NULL DEFAULT 0,
  claimed_at           TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at         TEXT,
  last_email_log_id    INTEGER REFERENCES email_log(id)
);

CREATE INDEX idx_pending_order_followup_attempts_status ON pending_order_followup_attempts(status);

-- Email-keyed, not customer_id-keyed — see this file's own header
-- comment. `email` is always stored lowercased/trimmed (matching
-- commerceService.ts's own normalization of customer_email at
-- checkout), so lookups never need a case-insensitive comparison.
-- token is generated lazily on first send, exactly like
-- review_reminder_opt_out_token/purchase_followup_opt_out_token — a
-- single, stable, long-lived value, not single-use, not expiring; a
-- reused/forwarded link can, at worst, opt an address out of this one
-- email again, never grant access to anything.
CREATE TABLE pending_order_followup_opt_outs (
  email         TEXT PRIMARY KEY,
  opted_out_at  TEXT,
  token         TEXT UNIQUE
);
