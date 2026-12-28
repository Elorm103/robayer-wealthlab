-- Robayer WealthLab — Cloudflare D1 Schema
--
-- STATUS (corrected 2026-09-16, security audit finding L3): this file
-- was written to be current as of migration 0022 (Version 3.3
-- Milestone M5D.1: Acceptance Remediation, extending Milestone M5:
-- Activation, Analytics and Customer Reconciliation, extending
-- Milestone M4: Commerce & Trust Foundations — Product Reviews +
-- Coupon Engine, extending Milestone M2: Orders, Receipts & Customer
-- Library) and was never updated after that point. Migrations 0023
-- onward (as of this correction, through 0063 — including the entire
-- affiliates system added in 0055-0057/0060) exist in
-- backend/database/migrations/ and are applied to the real,
-- production database, but are NOT reflected below. Treat the
-- migrations directory, not this file, as the authoritative source of
-- the current schema; this file remains useful as a human-readable
-- snapshot of the schema's shape through 0022 only.
-- This file is the cumulative, human-readable reference that
-- backend/database/migrations/*.sql should sum to when applied in
-- order via `wrangler d1 migrations apply` — it is not itself applied
-- directly to any real database (see docs/deployment-checklist.md).
-- See docs/database-design.md for the full field-by-field rationale
-- behind every table.
--
-- Conventions used throughout:
--   - Every table has a surrogate INTEGER PRIMARY KEY, plus a natural
--     unique key (slug/email/reference/token) where one exists.
--   - Timestamps are TEXT in ISO 8601 (D1/SQLite has no native DATETIME
--     type; storing as text keeps values human-readable and sortable).
--   - Money is stored in the smallest currency unit (pesewas for GHS),
--     never as a float — see docs/database-design.md's note on why
--     this differs from content/products/{slug}.json's plain-Cedis
--     `price` field, and how the two stay in sync.
--   - Booleans are stored as INTEGER (0/1), SQLite's own convention.
--   - `deleted_at` (nullable) implements soft delete only where a
--     record plausibly needs hiding without losing history — see
--     docs/database-design.md for which tables use it and why.

-- ============================================================
-- PAYMENT_TRANSACTIONS
-- The raw, append-only record of every webhook delivery this project
-- has received from Paystack — kept separate from purchase_sessions
-- because one purchase session can have more than one payment/webhook
-- attempt (a failed charge followed by a successful retry, or Paystack
-- redelivering the same webhook). This is Sprint 2.4's primary
-- idempotency ledger: `paystack_reference UNIQUE` means a duplicate
-- webhook delivery for the same transaction fails to insert a second
-- row (INSERT OR IGNORE, checked via rows-affected) rather than racing
-- a read-then-write check — see docs/payment-verification.md's
-- "Idempotency" for the full two-layer design (this table, plus the
-- status-gated conditional UPDATE on purchase_sessions itself).
--
-- Updated Version 1.2 Sprint 2.4: `order_id` (referencing an
-- earlier-planned `orders` table that was never populated under the
-- live architecture, and was dropped entirely in migration 0008,
-- Version 2.0 Phase 2) is replaced by `purchase_session_id`,
-- referencing the real, live checkout record.
-- ============================================================
CREATE TABLE payment_transactions (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  purchase_session_id  INTEGER REFERENCES purchase_sessions(id), -- nullable: a webhook could in principle arrive for a reference with no matching session (see docs/payment-verification.md) — the row is still recorded for audit, just with no session to link
  paystack_reference   TEXT NOT NULL UNIQUE,
  event_type           TEXT NOT NULL DEFAULT 'charge.success', -- e.g. "charge.success", "charge.failed" — the raw Paystack webhook event name, for audit
  amount_pesewas       INTEGER NOT NULL,
  currency             TEXT NOT NULL DEFAULT 'GHS',
  status               TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'success', 'failed', 'abandoned')),
  gateway_response     TEXT, -- raw webhook payload (JSON text), for support/debugging only — never contains a secret, Paystack doesn't echo API keys in webhook bodies
  verified_at          TEXT, -- set only after a server-side Verify Transaction call succeeds
  webhook_received_at  TEXT,
  created_at           TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at           TEXT NOT NULL DEFAULT (datetime('now'))
  -- No deleted_at: financial transaction records are never deleted, soft or hard.
);

CREATE INDEX idx_payment_transactions_purchase_session ON payment_transactions(purchase_session_id);
CREATE INDEX idx_payment_transactions_status ON payment_transactions(status);

-- ============================================================
-- DELIVERIES
-- Added in Version 1.2 Sprint 2.5 (Digital Fulfilment Platform) — see
-- docs/digital-fulfilment.md. The real entitlement record: "this
-- purchase may download this specific digital asset, N times, until
-- this date (or unlimited/lifetime — see `content/SCHEMA.md`'s
-- `downloads` policy object)." One row per (purchase, asset) pair,
-- created once, atomically, at fulfilment time (right after payment
-- verification succeeds — see backend/services/fulfilmentService.ts).
--
-- Policy values (`max_downloads`, `access_expires_at`) are snapshotted
-- from the product's `downloads` policy **at fulfilment time**, same
-- reasoning as `purchase_sessions.product_title`/`amount_pesewas`: a
-- later policy change on the product never retroactively affects an
-- already-granted entitlement.
--
-- Deliberately references `purchase_sessions`, not a `products` row
-- directly — `asset_id` is a plain TEXT value matching a
-- `product_files.asset_id` (Version 2.0 Phase 2 — see migration
-- 0008_products_module.sql), so a later product edit (even a file
-- swap) never retroactively affects an already-granted entitlement.
-- ============================================================
CREATE TABLE deliveries (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  purchase_session_id INTEGER NOT NULL REFERENCES purchase_sessions(id),
  asset_id            TEXT NOT NULL, -- content/products/{slug}.json's downloadFiles[].assetId
  product_slug        TEXT NOT NULL, -- denormalized snapshot, same convenience/audit reasoning as purchase_sessions.product_title
  max_downloads       INTEGER, -- NULL = unlimited, snapshotted from the product's download policy at fulfilment time
  access_expires_at   TEXT, -- NULL = lifetime access, snapshotted from the product's download policy at fulfilment time
  downloads_used      INTEGER NOT NULL DEFAULT 0, -- incremented only at actual file-download (download_tokens redemption with purpose='download'), not at token issuance — see docs/digital-fulfilment.md
  last_download_at    TEXT,
  last_viewed_at      TEXT, -- migration 0049 (Digital Library Phase 7A) — set on a 'view'-purpose token redemption; never increments downloads_used
  status              TEXT NOT NULL DEFAULT 'ready' CHECK (status IN ('ready', 'delivered', 'revoked')),
  delivered_at        TEXT, -- set once the fulfilment email is successfully sent
  created_at          TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at          TEXT NOT NULL DEFAULT (datetime('now'))
);

-- UNIQUE, not just indexed: makes fulfilment idempotent by construction
-- (INSERT OR IGNORE, same pattern as payment_transactions.paystack_reference)
-- — re-running fulfilment for a purchase that was already fulfilled
-- (e.g. after a transient failure) can never create a duplicate
-- entitlement, only recognize the existing one.
CREATE UNIQUE INDEX idx_deliveries_session_asset ON deliveries(purchase_session_id, asset_id);
CREATE INDEX idx_deliveries_status ON deliveries(status);

-- ============================================================
-- DOWNLOAD_TOKENS
-- One short-lived, single-use token per actual download attempt —
-- distinct from the longer-lived `deliveries` entitlement above. See
-- docs/storage-strategy.md for the signed-URL flow this supports, and
-- docs/digital-fulfilment.md for how Sprint 2.5 wires it up.
--
-- Updated Version 1.2 Sprint 2.5: `download_id` (referencing an
-- earlier-planned `downloads` table that was never populated under
-- the live architecture, and was dropped entirely in migration 0008,
-- Version 2.0 Phase 2) is replaced by `delivery_id`, referencing
-- `deliveries`.
-- ============================================================
CREATE TABLE download_tokens (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  token       TEXT NOT NULL UNIQUE,
  delivery_id INTEGER NOT NULL REFERENCES deliveries(id),
  expires_at  TEXT NOT NULL, -- short TTL (minutes), independent of deliveries.access_expires_at
  used_at     TEXT, -- set once redeemed; a used token is never valid again
  purpose     TEXT NOT NULL DEFAULT 'download' CHECK (purpose IN ('download', 'view')), -- migration 0049 (Digital Library Phase 7A) — 'view' tokens redeem through the exact same pipeline but never increment deliveries.downloads_used
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_download_tokens_delivery ON download_tokens(delivery_id);

-- ============================================================
-- LIBRARY_PROGRESS
-- Migration 0050 (Digital Library Phase 7B, Personal Reading
-- Experience). Real, persisted reading position, keyed 1:1 on
-- deliveries.id — reuses the same entitlement unit everywhere else in
-- this file, not a second notion of ownership. cfi is reserved for a
-- future EPUB reader; unused by anything in Phase 7B. percent_complete
-- and status are server-derived from current_page/total_pages, never
-- accepted as raw client input.
-- ============================================================
CREATE TABLE library_progress (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  delivery_id       INTEGER NOT NULL UNIQUE REFERENCES deliveries(id),
  customer_id       INTEGER NOT NULL REFERENCES customers(id),
  format            TEXT NOT NULL CHECK (format IN ('PDF', 'EPUB')),
  current_page      INTEGER,
  total_pages       INTEGER,
  cfi               TEXT,
  percent_complete  INTEGER NOT NULL DEFAULT 0 CHECK (percent_complete BETWEEN 0 AND 100),
  status            TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed')),
  last_read_at      TEXT,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_library_progress_customer ON library_progress(customer_id);

-- ============================================================
-- LIBRARY_KNOWLEDGE_DOCUMENTS / LIBRARY_KNOWLEDGE_CHUNKS /
-- LIBRARY_AI_MESSAGES / LIBRARY_AI_MESSAGE_CITATIONS
-- Migration 0051 (Digital Library Phase 7C, AI Reading Assistant). The
-- PRIVATE counterpart to the public knowledge_documents/knowledge_chunks
-- pair — structurally separate, never joined to those tables, backed
-- by its own Vectorize index (LIBRARY_KNOWLEDGE_INDEX, not
-- KNOWLEDGE_INDEX). Indexed once per (product_slug, asset_id), shared
-- across every customer who owns it; authorization is checked at query
-- time via checkEntitlement(), never by duplicating chunks per
-- customer. library_ai_messages IS customer-bound (unlike the public
-- assistant's stateless design) — see migration 0051's own header
-- comment for why.
-- ============================================================
CREATE TABLE library_knowledge_documents (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  product_slug     TEXT NOT NULL,
  asset_id         TEXT NOT NULL,
  source_type      TEXT NOT NULL CHECK (source_type IN ('PDF', 'EPUB')),
  total_pages      INTEGER,
  content_hash     TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'indexed', 'failed', 'unsupported_format')),
  error_message    TEXT,
  chunk_count      INTEGER NOT NULL DEFAULT 0,
  version          INTEGER NOT NULL DEFAULT 1,
  indexed_at       TEXT,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX idx_library_knowledge_documents_asset ON library_knowledge_documents(product_slug, asset_id);
CREATE INDEX idx_library_knowledge_documents_status ON library_knowledge_documents(status);

CREATE TABLE library_knowledge_chunks (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  document_id      INTEGER NOT NULL REFERENCES library_knowledge_documents(id),
  chunk_index      INTEGER NOT NULL,
  chunk_text       TEXT NOT NULL,
  chunk_tokens     INTEGER NOT NULL,
  page_number      INTEGER,
  chapter_title    TEXT,
  cfi              TEXT,
  vector_id        TEXT NOT NULL UNIQUE,
  embedding_model  TEXT NOT NULL,
  created_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_library_knowledge_chunks_document ON library_knowledge_chunks(document_id);

CREATE TABLE library_ai_messages (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id           INTEGER NOT NULL REFERENCES customers(id),
  purchase_reference    TEXT NOT NULL,
  asset_id              TEXT NOT NULL,
  mode                  TEXT NOT NULL CHECK (mode IN ('explain', 'summarize', 'teach', 'example', 'quiz', 'key_takeaways', 'ask')),
  question_text         TEXT NOT NULL,
  current_page          INTEGER,
  answer_text           TEXT,
  status                TEXT NOT NULL CHECK (status IN ('answered', 'declined', 'error')),
  confidence_tier       TEXT NOT NULL CHECK (confidence_tier IN ('high', 'medium', 'low', 'very_low')),
  top_score             REAL,
  retrieval_latency_ms  INTEGER,
  llm_latency_ms        INTEGER,
  total_latency_ms      INTEGER NOT NULL,
  error_message         TEXT,
  created_at            TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_library_ai_messages_customer ON library_ai_messages(customer_id);
CREATE INDEX idx_library_ai_messages_created ON library_ai_messages(created_at);

CREATE TABLE library_ai_message_citations (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id     INTEGER NOT NULL REFERENCES library_ai_messages(id),
  document_id    INTEGER NOT NULL REFERENCES library_knowledge_documents(id),
  chunk_id       INTEGER REFERENCES library_knowledge_chunks(id),
  score          REAL NOT NULL,
  rank           INTEGER NOT NULL
);

CREATE INDEX idx_library_ai_citations_message ON library_ai_message_citations(message_id);

-- ============================================================
-- PURCHASE_SESSIONS
-- Added in Version 1.2 Sprint 2.3 (Commerce Foundation) — see
-- docs/commerce-foundation.md. This is the record created the moment
-- a visitor clicks Buy, before any payment provider is contacted. It
-- IS this project's order-equivalent record — see the deprecation note
-- above `products`/`customers`/`orders` for how Sprint 2.4 resolved
-- Sprint 2.3's flagged open question.
--
-- Updated Version 1.2 Sprint 2.4 (Payment Verification) — see
-- docs/payment-verification.md:
--   - `status` enum revised: `paid` renamed to `verified` (this
--     project's Worker *verifies* a payment; "paid" undersold what
--     Sprint 2.4 actually confirms), `abandoned` removed (it was never
--     reachable by any Sprint 2.3 code path — a webhook-driven design
--     has no natural trigger for it; Paystack's own "abandoned"
--     transaction status, when it occurs, is treated as this table's
--     `failed`, not a distinct state — see docs/payment-verification.md's
--     "Purchase state machine"), `cancelled` and `refunded` added
--     (schema-provisioned for a future admin action / refunds sprint;
--     not reachable by any code this sprint either, documented
--     explicitly rather than left implicit, same pattern as the
--     now-removed `abandoned`).
--   - `product_id`/`product_version` added: locked at checkout time
--     (alongside `product_slug`) from content/products/{slug}.json,
--     and sent as Paystack metadata — verification cross-checks the
--     provider's echoed-back metadata against these LOCKED values,
--     not a fresh re-fetch, so a legitimate content edit mid-checkout
--     (e.g. a version bump) is caught as a genuine inconsistency
--     rather than silently ignored. See docs/payment-verification.md's
--     "Metadata verification."
--   - `verified_at`/`provider_status` added: set only once
--     verification succeeds; `provider_status` records Paystack's own
--     raw status string for audit, distinct from this table's own
--     `status` (this project's business-state vocabulary).
-- ============================================================
CREATE TABLE purchase_sessions (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  purchase_reference  TEXT UNIQUE, -- e.g. "RWL-2026-000001" — see backend/utils/purchaseReference.ts. Nullable only for the brief instant between insert and the follow-up UPDATE that sets it from the row's own new id; NULL (never a duplicate under SQLite's UNIQUE) avoids a collision window a placeholder string would create under concurrent inserts.
  product_slug        TEXT NOT NULL, -- content/products/{slug}.json — the Product Platform is the source of truth, not a D1 products table (see deprecation note above)
  product_id          TEXT NOT NULL, -- content/products/{slug}.json's own `id` field (e.g. "prod-starting-to-invest-with-gh100") — locked at checkout time, cross-checked at verification, see note above
  product_version     TEXT, -- e.g. "1.0" — nullable (some products haven't set one); locked at checkout time, cross-checked at verification
  product_title       TEXT NOT NULL, -- snapshotted at session-creation time so a later product-content edit never rewrites purchase history
  amount_pesewas      INTEGER NOT NULL CHECK (amount_pesewas >= 0),
  currency             TEXT NOT NULL DEFAULT 'GHS',
  status               TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'failed', 'expired', 'cancelled', 'refunded')),
  provider             TEXT NOT NULL DEFAULT 'paystack', -- the payment-provider abstraction key, see backend/services/payments/
  provider_reference   TEXT, -- the provider's own transaction reference, once it returns one — never the primary identifier, see docs/commerce-foundation.md
  provider_status      TEXT, -- the provider's own raw status string at verification time (e.g. "success") — audit only, see note above
  checkout_url         TEXT, -- the URL the visitor was redirected to; kept for support/debugging
  customer_email       TEXT, -- unknown at session-creation time (the frontend sends only the product identifier); filled in at verification from the provider's own confirmed payer email, never trusted from the client
  verified_at          TEXT, -- set only once verification succeeds (status transitions to 'verified') — the moment Sprint 2.5 delivery is allowed to trust
  expires_at           TEXT NOT NULL, -- short TTL (see backend/services/commerceService.ts) — a session that never resolves should not stay "pending" forever
  created_at           TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at           TEXT NOT NULL DEFAULT (datetime('now')),
  -- No deleted_at: like payment_transactions, a purchase session is a factual record of a purchase attempt, never hidden.

  -- Version 3.0.2 Milestone M1 (Customer Identity & Guest Checkout,
  -- migration 0018) — see docs/v3.0.2-commerce-architecture-blueprint.md.
  -- customer_id is nullable: this row exists (status='pending') before
  -- the customer is ever provisioned, and is set only at verification,
  -- via the find-or-create-by-confirmed-email step (ADR-006 in
  -- docs/v3.0.2-architecture-decision-register.md). The four consent
  -- columns capture Terms of Service / License Agreement / marketing
  -- consent at the moment of the Buy click (ADR-002's zero-form
  -- checkout is preserved — see js/components/buy-button.js — this is
  -- a purchase-time consent record, not a typed form field).
  customer_id          INTEGER REFERENCES customers(id),
  terms_accepted_at    TEXT,
  terms_version        TEXT,
  license_accepted_at  TEXT,
  license_version      TEXT,
  marketing_opt_in     INTEGER NOT NULL DEFAULT 0,

  -- Version 3.2 Milestone M4 (migration 0020) — coupon_id/discount_pesewas
  -- are snapshotted at checkout-session creation time, when the
  -- discount is computed and locked into amount_pesewas above (which
  -- keeps its exact existing meaning: the actual charged amount,
  -- verified against Paystack's own confirmation). The original,
  -- pre-discount price is always recoverable as amount_pesewas +
  -- discount_pesewas, never stored redundantly.
  coupon_id            INTEGER REFERENCES coupons(id),
  discount_pesewas     INTEGER NOT NULL DEFAULT 0 CHECK (discount_pesewas >= 0)
);

CREATE INDEX idx_purchase_sessions_status ON purchase_sessions(status);
CREATE INDEX idx_purchase_sessions_product ON purchase_sessions(product_slug);
CREATE INDEX idx_purchase_sessions_reference ON purchase_sessions(purchase_reference);
CREATE INDEX idx_purchase_sessions_customer ON purchase_sessions(customer_id);

-- ============================================================
-- NEWSLETTER_SUBSCRIBERS
-- ============================================================
CREATE TABLE newsletter_subscribers (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  email            TEXT NOT NULL UNIQUE,
  status           TEXT NOT NULL DEFAULT 'subscribed' CHECK (status IN ('subscribed', 'unsubscribed')),
  source           TEXT, -- e.g. "homepage-footer", "consultation-page" — honest provenance, not guessed
  subscribed_at    TEXT NOT NULL DEFAULT (datetime('now')),
  unsubscribed_at  TEXT,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_newsletter_subscribers_status ON newsletter_subscribers(status);

-- ============================================================
-- CONSULTATION_REQUESTS
-- Mirrors the fields already collected by consultation/index.html's
-- form (Sprint 3) — this table is what that form should eventually
-- submit to, closing the "form submits nowhere" gap flagged in
-- docs/admin-module.md.
-- ============================================================
CREATE TABLE consultation_requests (
  id                        INTEGER PRIMARY KEY AUTOINCREMENT,
  name                      TEXT NOT NULL,
  email                     TEXT NOT NULL,
  phone                     TEXT,
  country                   TEXT NOT NULL,
  category                  TEXT NOT NULL,
  description               TEXT NOT NULL,
  preferred_contact_method  TEXT NOT NULL CHECK (preferred_contact_method IN ('email', 'phone')),
  consent_given             INTEGER NOT NULL DEFAULT 0,
  status                    TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'responded', 'closed')),
  assigned_to               INTEGER REFERENCES admin_users(id), -- added in migration 0010 (Version 2.0 Phase 3) — single assignee, not a join table, see consultation_notes' own comment
  created_at                TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at                TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at                TEXT
);

CREATE INDEX idx_consultation_requests_status ON consultation_requests(status);
CREATE INDEX idx_consultation_requests_email ON consultation_requests(email);
CREATE INDEX idx_consultation_requests_assigned_to ON consultation_requests(assigned_to);

-- ============================================================
-- CONTACT_MESSAGES
-- Added in Version 1.2 Sprint 3. Mirrors contact/index.html's existing
-- form fields exactly (Name, Email, Phone, Message). Distinct from
-- consultation_requests because a general enquiry has no category,
-- no preferred contact method, and no consultation-specific manual-
-- review workflow — conflating the two would blur a real distinction
-- already established on the live site (docs/commerce-architecture.md's
-- Phase 1 audit: general enquiries vs. consultation requests are
-- deliberately kept apart).
-- ============================================================
CREATE TABLE contact_messages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  phone       TEXT,
  message     TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'responded', 'closed')),
  assigned_to INTEGER REFERENCES admin_users(id), -- added in migration 0010 (Version 2.0 Phase 3)
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at  TEXT
);

CREATE INDEX idx_contact_messages_status ON contact_messages(status);
CREATE INDEX idx_contact_messages_email ON contact_messages(email);
CREATE INDEX idx_contact_messages_assigned_to ON contact_messages(assigned_to);

-- ============================================================
-- ADMIN_USERS
-- `name`/`totp_secret` added in migration 0006 (Version 2.0 Phase 0.1,
-- Authentication Foundation) — see docs/v2-authentication-design.md.
-- `password_hash` stores PBKDF2-SHA256 output as `salt:iterations:hash`,
-- decided in docs/v2-authentication-design.md's "Password hashing".
-- ============================================================
-- `must_change_password`/`failed_login_attempts`/`locked_until`/
-- `password_updated_at` added in migration 0013 (Version 2.1 Phase 3,
-- Identity & Security) — see docs/v2.1-phase3-implementation.md.
-- `created_by` added in migration 0014 (Version 2.1 Phase 4, User
-- Management) — NULL for every admin that predates this migration
-- (an honest "unknown/pre-existing," not a fabricated value).
CREATE TABLE admin_users (
  id                     INTEGER PRIMARY KEY AUTOINCREMENT,
  email                  TEXT NOT NULL UNIQUE,
  password_hash          TEXT NOT NULL, -- PBKDF2-SHA256, stored as "salt:iterations:hash"; never plain text
  role                   TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('super_admin', 'editor', 'support')),
  is_active              INTEGER NOT NULL DEFAULT 1,
  last_login_at          TEXT,
  name                   TEXT, -- display name for audit-log readability; nullable
  totp_secret            TEXT, -- nullable; populated only if/when 2FA is turned on for that user (not built in Phase 0.1)
  must_change_password   INTEGER NOT NULL DEFAULT 0, -- forces a redirect to the change-password form on every request until cleared; set on reset-by-another-admin
  failed_login_attempts  INTEGER NOT NULL DEFAULT 0, -- resets to 0 on a successful login
  locked_until           TEXT, -- set after too many consecutive failures; a time-boxed lockout, not permanent
  password_updated_at    TEXT,
  created_by             INTEGER REFERENCES admin_users(id),
  created_at             TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at             TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at             TEXT
);

-- ============================================================
-- ADMIN_SESSIONS
-- Added in migration 0006 (Version 2.0 Phase 0.1, Authentication
-- Foundation) — see docs/v2-authentication-design.md. One row per
-- active login. Mirrors download_tokens'/unsubscribe_tokens' proven
-- shape (random unique token, expires_at, a nullable "consumed"
-- marker — here `revoked_at`) with the two additions a browser session
-- needs: `csrf_secret` (double-submit CSRF pattern) and `last_seen_at`
-- (sliding-expiry window, capped at 12h absolute lifetime).
-- ============================================================
CREATE TABLE admin_sessions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  token        TEXT NOT NULL UNIQUE,        -- 256-bit, same generation pattern as download/unsubscribe tokens
  admin_id     INTEGER NOT NULL REFERENCES admin_users(id),
  csrf_secret  TEXT NOT NULL,               -- per-session, backs the double-submit CSRF pattern
  ip_created   TEXT,                        -- CF-Connecting-IP at login, audit/anomaly context only, never an access decision
  user_agent   TEXT,
  expires_at   TEXT NOT NULL,               -- absolute 12h lifetime, refreshed (slid) on activity up to that cap
  revoked_at   TEXT,                        -- set on logout; a revoked session is never valid again regardless of expires_at
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_admin_sessions_admin ON admin_sessions(admin_id);
CREATE INDEX idx_admin_sessions_expires ON admin_sessions(expires_at);

-- ============================================================
-- PASSWORD_RESET_TOKENS
-- Added in migration 0013 (Version 2.1 Phase 3, Identity & Security).
-- Single-use, short-lived (30 min) — same generation pattern as
-- download_tokens/unsubscribe_tokens/admin_sessions.
-- ============================================================
CREATE TABLE password_reset_tokens (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  token        TEXT NOT NULL UNIQUE,
  admin_id     INTEGER NOT NULL REFERENCES admin_users(id),
  expires_at   TEXT NOT NULL,
  used_at      TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_password_reset_tokens_admin ON password_reset_tokens(admin_id);

-- ============================================================
-- LOGIN_HISTORY
-- Added in migration 0013 (Version 2.1 Phase 3, Identity & Security).
-- Written alongside (not instead of) audit_logs' existing admin.login/
-- admin.login_failed events — a dedicated, purpose-built table so a
-- "Login History" UI doesn't have to filter the shared, general-purpose
-- audit_logs stream on every page load. Same reasoning as
-- consultation_notes/contact_notes being dedicated tables.
-- ============================================================
CREATE TABLE login_history (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_id     INTEGER NOT NULL REFERENCES admin_users(id),
  outcome      TEXT NOT NULL CHECK (outcome IN ('success', 'failed_password', 'failed_locked', 'failed_inactive')),
  ip_address   TEXT,
  user_agent   TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_login_history_admin ON login_history(admin_id);

-- ============================================================
-- ADMIN_INVITES
-- Added in migration 0014 (Version 2.1 Phase 4, User Management).
-- Every new admin sets their own first password via this single-use,
-- emailed link — never a system-generated temporary password. Same
-- proven shape as password_reset_tokens, with a longer TTL (7 days,
-- not 30 minutes) — a genuinely different threat model: an invitation
-- isn't a bearer credential to an already-real account.
-- ============================================================
CREATE TABLE admin_invites (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  token        TEXT NOT NULL UNIQUE,
  email        TEXT NOT NULL,
  name         TEXT,
  role         TEXT NOT NULL CHECK (role IN ('super_admin', 'editor', 'support')),
  invited_by   INTEGER NOT NULL REFERENCES admin_users(id),
  expires_at   TEXT NOT NULL,
  accepted_at  TEXT,
  admin_id     INTEGER REFERENCES admin_users(id),
  revoked_at   TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_admin_invites_email ON admin_invites(email);
CREATE INDEX idx_admin_invites_token ON admin_invites(token);

-- ============================================================
-- AUDIT_LOGS
-- Append-only by design — no deleted_at. Deleting an audit record
-- would defeat the reason it exists.
-- ============================================================
CREATE TABLE audit_logs (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_type   TEXT NOT NULL CHECK (actor_type IN ('admin', 'system', 'customer')),
  actor_id     INTEGER, -- nullable: system-initiated actions have no actor
  action       TEXT NOT NULL, -- e.g. 'product.updated', 'order.refunded', 'admin.login'
  entity_type  TEXT,
  entity_id    INTEGER,
  metadata     TEXT, -- free-form JSON blob, e.g. { "before": {...}, "after": {...} }
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);

-- ============================================================
-- SITE_SETTINGS
-- Added in migration 0015 (Version 2.1 Phase 5, Settings). One
-- generic key-value table for runtime operational configuration that
-- should change without a code deploy — a future setting is a new
-- row with a service-layer default, not a new migration. See
-- docs/v2.1-phase5-implementation.md.
--
-- `settings_schema_version` is seeded here and compared at read time
-- against the service layer's own expected-version constant — a
-- lightweight way to identify which settings structure a given
-- deployment expects.
-- ============================================================
CREATE TABLE site_settings (
  key          TEXT PRIMARY KEY,
  value        TEXT NOT NULL,
  updated_by   INTEGER REFERENCES admin_users(id),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- EMAIL_LOG
-- Added alongside docs/email-architecture.md. Tracks every outbound
-- email attempt so a failed send can be retried by a scheduled Worker
-- (Cron Trigger) without ever blocking the business action that
-- triggered it (see docs/email-architecture.md's "Retry strategy").
-- Uses the same generic entity_type/entity_id pattern as audit_logs,
-- since one send can relate to an order, a consultation request, a
-- newsletter subscriber, or (future) an admin user.
-- ============================================================
-- `skipped` status added in migration 0015 (Version 2.1 Phase 5,
-- Settings) — a send this phase's per-template kill switch
-- intentionally never attempted, distinct from `sent`/`failed`.
CREATE TABLE email_log (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  template       TEXT NOT NULL, -- e.g. 'purchase-receipt', matching backend/emails/templates/{name}.html
  recipient      TEXT NOT NULL,
  entity_type    TEXT, -- e.g. 'order', 'consultation_request', 'newsletter_subscriber'
  entity_id      INTEGER,
  status         TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed', 'permanently_failed', 'skipped')),
  attempt_count  INTEGER NOT NULL DEFAULT 0,
  last_error     TEXT,
  provider_id    TEXT, -- Resend's own message ID, once sent — for cross-referencing a bounce/complaint webhook back to this row
  sent_at        TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
  -- No deleted_at: a send log is a factual record of what was attempted, not something to hide — matches audit_logs' reasoning.
);

CREATE INDEX idx_email_log_status ON email_log(status);
CREATE INDEX idx_email_log_entity ON email_log(entity_type, entity_id);

-- ============================================================
-- UNSUBSCRIBE_TOKENS
-- Added for newsletter compliance (docs/newsletter-unsubscribe-design.md).
-- Mirrors download_tokens' proven shape/pattern exactly: single-use,
-- expiring, atomically-consumed. One outstanding unused token per
-- subscriber is generated lazily (on first need, e.g. the next email
-- sent to them) rather than backfilled for every existing row.
-- ============================================================
CREATE TABLE unsubscribe_tokens (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  token          TEXT NOT NULL UNIQUE,
  subscriber_id  INTEGER NOT NULL REFERENCES newsletter_subscribers(id),
  expires_at     TEXT NOT NULL,
  used_at        TEXT, -- set once redeemed; a used token is never valid again
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_unsubscribe_tokens_subscriber ON unsubscribe_tokens(subscriber_id);

-- ============================================================
-- NEWSLETTER_CAMPAIGNS / NEWSLETTER_CAMPAIGN_RECIPIENTS
-- Added in migration 0016 (Version 2.1 Phase 6, Newsletter Campaigns)
-- — see docs/v2.1-phase6-design.md. `newsletter_campaign_recipients`
-- is a durable, per-recipient roster snapshotted once at the
-- Draft→Sending transition and never re-derived — this, plus a
-- `ctx.waitUntil()` send loop, is what gives duplicate-send
-- prevention and mid-send recovery without any queue/cron
-- infrastructure (none exists in this project).
--
-- `test_sent_at` enforces "a test email is required before Send
-- becomes available" server-side, not just in the UI — cleared on any
-- subject/body edit so a stale test can never authorize sending
-- since-changed content.
-- ============================================================
CREATE TABLE newsletter_campaigns (
  id                        INTEGER PRIMARY KEY AUTOINCREMENT,
  subject                   TEXT NOT NULL,
  body                      TEXT NOT NULL, -- rich text, sanitizeRichTextHtml() at write time, same as blog_posts.body / products.description
  status                    TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sending', 'sent', 'failed')),

  intended_recipient_count  INTEGER, -- snapshotted at Draft→Sending; NULL while still Draft
  test_sent_at              TEXT, -- set on a successful test send; cleared on any subject/body edit

  created_by                INTEGER NOT NULL REFERENCES admin_users(id),
  created_at                TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at                TEXT NOT NULL DEFAULT (datetime('now')),

  sent_by                   INTEGER REFERENCES admin_users(id), -- the admin who triggered the send, not necessarily who drafted it
  sending_started_at        TEXT,
  sent_at                   TEXT, -- set once every recipient row reaches a terminal state

  deleted_at                TEXT -- soft delete, matching every other CMS module's convention
);

CREATE INDEX idx_newsletter_campaigns_status ON newsletter_campaigns(status);

-- Roster is frozen the moment a campaign leaves Draft, per the user's
-- explicit "immutable roster once sending begins" recommendation — a
-- subscriber who joins afterward is never added to an in-progress or
-- completed campaign; one who unsubscribes mid-send is still
-- attempted (best-effort, matching the count shown before confirmation).
CREATE TABLE newsletter_campaign_recipients (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id    INTEGER NOT NULL REFERENCES newsletter_campaigns(id),
  subscriber_id  INTEGER NOT NULL REFERENCES newsletter_subscribers(id),
  status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'sent', 'failed', 'skipped')),
  email_log_id   INTEGER REFERENCES email_log(id), -- set once a real send attempt is recorded; the audit-grade detail lives there
  attempted_at   TEXT,

  UNIQUE(campaign_id, subscriber_id) -- database-enforced duplicate-send guarantee, not merely an application-level check
);

CREATE INDEX idx_campaign_recipients_campaign_status ON newsletter_campaign_recipients(campaign_id, status);

-- ============================================================
-- MEDIA_ASSETS
-- Added in migration 0007 (Version 2.0 Phase 1, Media Library) — see
-- docs/v2-media-library-spec.md. The Media Library's own index over R2
-- (real bucket `robayer-wealthlab-storage`, binding `STORAGE`) — R2 has
-- no native browse/search/folder UI of its own. Every object lives
-- under a `media/` R2 prefix, deliberately distinct from the
-- `ebooks/`/`covers/`/etc. prefixes the separate, pre-existing paid
-- digital-fulfilment system (deliveries/download_tokens) uses — two
-- different domains sharing one bucket, not one system.
-- ============================================================
CREATE TABLE media_assets (
  id                     INTEGER PRIMARY KEY AUTOINCREMENT,
  filename               TEXT NOT NULL,   -- the safe, generated filename actually used
  original_filename      TEXT NOT NULL,   -- as uploaded, sanitized for display only — never used to build storage_key
  mime_type              TEXT NOT NULL,
  size_bytes             INTEGER NOT NULL,
  width                  INTEGER,         -- images only; extracted server-side from real file bytes, never trusted from the client
  height                 INTEGER,         -- images only
  content_hash           TEXT NOT NULL,   -- SHA-256 hex of the file bytes — the real duplicate-detection key
  storage_key            TEXT NOT NULL UNIQUE,
  public_url             TEXT NOT NULL,   -- denormalized on purpose — derived once at upload time so list/search never recomputes it
  thumbnail_storage_key  TEXT,            -- images only; a genuinely separate R2 object (client-generated), not resize-on-read
  thumbnail_public_url   TEXT,
  media_type             TEXT NOT NULL CHECK (media_type IN ('image', 'document')),
  folder                 TEXT NOT NULL DEFAULT 'uncategorized' CHECK (folder IN ('books', 'blog', 'resources', 'branding', 'uncategorized')),
  alt_text               TEXT,
  title                  TEXT,
  description            TEXT,
  tags                   TEXT,            -- comma-separated; no separate tags table at this scale
  status                 TEXT NOT NULL DEFAULT 'ready' CHECK (status IN ('ready', 'processing', 'failed')),
  uploaded_by            INTEGER REFERENCES admin_users(id),
  created_at             TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at             TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at             TEXT
);

CREATE INDEX idx_media_assets_folder ON media_assets(folder);
CREATE INDEX idx_media_assets_media_type ON media_assets(media_type);
CREATE INDEX idx_media_assets_content_hash ON media_assets(content_hash);
CREATE INDEX idx_media_assets_deleted_at ON media_assets(deleted_at);
CREATE INDEX idx_media_assets_created_at ON media_assets(created_at);

-- ============================================================
-- PRODUCTS
-- Added in migration 0008 (Version 2.0 Phase 2, Products Module) — see
-- docs/products-module-implementation.md. The real, live product catalog,
-- replacing content/products/*.json as the source of truth. Also in
-- this migration: the never-populated `products`/`customers`/`orders`/
-- `downloads` cluster from Version 1.2 Sprint 1 planning (formerly
-- documented just above `payment_transactions` in this file) was
-- dropped entirely — 0 rows in production, verified with no live code
-- or foreign key depending on any of the four before removal.
--
-- `product_id` (not `id`) is the stable string identifier locked into
-- Paystack checkout metadata and cross-checked at payment verification
-- (see backend/services/commerceService.ts) — kept separate from the
-- surrogate `id` because real purchase_sessions.product_id values
-- already reference the legacy JSON catalog's "prod-{slug}" strings
-- and must resolve identically after migration. `slug` can change
-- later without orphaning purchase history tied to `product_id`.
--
-- `status` is a single field covering both the publish lifecycle
-- (draft -> active -> archived) and the "Inventory"/visibility states
-- the Phase 2 brief asks for (hidden, unavailable) — extending the
-- same single-status-field convention the legacy JSON model already
-- used, rather than a second, overlapping state machine.
-- ============================================================
CREATE TABLE products (
  id                          INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id                  TEXT NOT NULL UNIQUE,
  slug                        TEXT NOT NULL UNIQUE,
  title                       TEXT NOT NULL,
  subtitle                    TEXT,
  short_description           TEXT,
  description                 TEXT,

  topic                       TEXT NOT NULL CHECK (topic IN ('investing', 'personal-finance', 'budgeting', 'business', 'mindset')),
  product_type                TEXT NOT NULL CHECK (product_type IN ('ebook', 'guide', 'template', 'spreadsheet', 'report', 'checklist', 'course')),

  status                      TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'coming-soon', 'archived', 'hidden', 'unavailable')),

  price_pesewas                INTEGER CHECK (price_pesewas IS NULL OR price_pesewas >= 0),
  compare_at_price_pesewas     INTEGER CHECK (compare_at_price_pesewas IS NULL OR compare_at_price_pesewas >= 0),
  currency                     TEXT NOT NULL DEFAULT 'GHS',
  pricing_model                TEXT NOT NULL DEFAULT 'one-time' CHECK (pricing_model IN ('one-time')),
  tax_behavior                 TEXT NOT NULL DEFAULT 'inclusive' CHECK (tax_behavior IN ('inclusive', 'exclusive', 'exempt')),

  sku                          TEXT UNIQUE,
  version                      TEXT,
  language                     TEXT NOT NULL DEFAULT 'en',
  estimated_reading_time       INTEGER,
  author                       TEXT,

  cover_media_id               INTEGER REFERENCES media_assets(id),
  thumbnail_media_id           INTEGER REFERENCES media_assets(id),
  preview_media_id             INTEGER REFERENCES media_assets(id),
  og_media_id                  INTEGER REFERENCES media_assets(id),

  featured                     INTEGER NOT NULL DEFAULT 0,
  bestseller                   INTEGER NOT NULL DEFAULT 0,
  new_release                  INTEGER NOT NULL DEFAULT 0,
  tags                         TEXT,

  max_downloads                INTEGER,
  download_expires_days        INTEGER,

  seo_title                    TEXT,
  seo_description              TEXT,
  seo_canonical_url            TEXT,

  published_at                 TEXT,
  created_by                   INTEGER REFERENCES admin_users(id),
  updated_by                   INTEGER REFERENCES admin_users(id),
  created_at                   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at                   TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at                   TEXT,

  -- Version 3.0 Founder Edition (migration 0017) — see that migration's
  -- header for why this stays a plain FK to admin_users rather than a
  -- new identity table: the founder is creator #1, no separate creator
  -- identity exists yet. approval_status defaults 'approved' since every
  -- product today is created through the admin, the only path that
  -- exists; a future creator-submission flow (Version 3.1+) sets it to
  -- 'pending_review' instead.
  creator_id                   INTEGER REFERENCES admin_users(id),
  approval_status               TEXT NOT NULL DEFAULT 'approved'
                                   CHECK (approval_status IN ('pending_review', 'approved', 'rejected')),
  rejection_reason              TEXT
);

CREATE INDEX idx_products_status ON products(status);
CREATE INDEX idx_products_topic ON products(topic);
CREATE INDEX idx_products_product_type ON products(product_type);
CREATE INDEX idx_products_featured ON products(featured);
CREATE INDEX idx_products_deleted_at ON products(deleted_at);
CREATE INDEX idx_products_created_at ON products(created_at);
CREATE INDEX idx_products_creator_id ON products(creator_id);
CREATE INDEX idx_products_approval_status ON products(approval_status);

-- ============================================================
-- PRODUCT_FILES
-- One row per downloadable digital asset, replacing content JSON's
-- `downloadFiles[]` array. `asset_id` is the stable identifier
-- `deliveries.asset_id` rows reference — preserved exactly for
-- existing products during data migration so existing deliveries keep
-- resolving. `media_id` references media_assets(id) directly — the
-- file's real bytes live in Media Library, never duplicated.
--
-- Security: unlike cover/gallery images (meant to be public), a paid
-- product's downloadable file must never be reachable through Media
-- Library's public, unauthenticated GET /api/media/file/:key route —
-- see routes/media.ts, which denies (identical 404) any storage key
-- that resolves to a product_files row on a product with
-- price_pesewas > 0, forcing paid files through the existing
-- entitlement -> download-token flow instead.
-- ============================================================
CREATE TABLE product_files (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id    INTEGER NOT NULL REFERENCES products(id),
  asset_id      TEXT NOT NULL UNIQUE,
  media_id      INTEGER NOT NULL REFERENCES media_assets(id),
  display_name  TEXT NOT NULL,
  file_type     TEXT NOT NULL,
  version       TEXT,
  status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  sort_order    INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_product_files_product ON product_files(product_id);
CREATE INDEX idx_product_files_media ON product_files(media_id);

-- ============================================================
-- PRODUCT_GALLERY
-- Many-to-many: a product's gallery images, each a media_assets
-- reference with an explicit sort order.
-- ============================================================
CREATE TABLE product_gallery (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id  INTEGER NOT NULL REFERENCES products(id),
  media_id    INTEGER NOT NULL REFERENCES media_assets(id),
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX idx_product_gallery_unique ON product_gallery(product_id, media_id);

-- ============================================================
-- PRODUCT_RELATIONS
-- Related products / cross-sells / recommended — one row per directed
-- edge (product A can relate to B without B relating back to A).
-- ============================================================
CREATE TABLE product_relations (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id          INTEGER NOT NULL REFERENCES products(id),
  related_product_id  INTEGER NOT NULL REFERENCES products(id),
  relation_type       TEXT NOT NULL CHECK (relation_type IN ('related', 'cross_sell', 'recommended')),
  sort_order          INTEGER NOT NULL DEFAULT 0,
  created_at          TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX idx_product_relations_unique ON product_relations(product_id, related_product_id, relation_type);
CREATE INDEX idx_product_relations_product ON product_relations(product_id);

-- ============================================================
-- CONSULTATION_NOTES / CONTACT_NOTES
-- Added in migration 0010 (Version 2.0 Phase 3: Operational Visibility).
-- Internal, admin-authored notes — append-only by design (no
-- UPDATE/DELETE code path exists), mirroring audit_logs' own "don't
-- rewrite history" philosophy. Two distinct tables, not one polymorphic
-- "notes" table, for the same reason consultation_requests and
-- contact_messages are already two distinct tables, not one.
-- ============================================================
CREATE TABLE consultation_notes (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  consultation_request_id INTEGER NOT NULL REFERENCES consultation_requests(id),
  author_id               INTEGER REFERENCES admin_users(id),
  note                    TEXT NOT NULL,
  created_at              TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_consultation_notes_request ON consultation_notes(consultation_request_id);

CREATE TABLE contact_notes (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  contact_message_id INTEGER NOT NULL REFERENCES contact_messages(id),
  author_id          INTEGER REFERENCES admin_users(id),
  note               TEXT NOT NULL,
  created_at         TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_contact_notes_message ON contact_notes(contact_message_id);

-- ============================================================
-- RESOURCES
-- Added in migration 0011 (Version 2.1 Phase 1, Resources CMS).
-- Mirrors the Products Module's proven "D1 is the sole source of
-- truth, server-rendered public page" pattern (routes/resources.ts),
-- replacing the hand-authored .resource-card markup in
-- resources/index.html (whose "Download" buttons were placeholder
-- stubs — no resource has ever been really downloadable through that
-- page). Deliberately simpler than products: no pricing, no
-- files/gallery/relations join tables — every resource is free and
-- has at most one file and one cover image, matching this content
-- type's real, established shape (never a multi-file digital product,
-- never a gallery), so the join-table generality Products needed
-- would be premature complexity here.
-- ============================================================
CREATE TABLE resources (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  resource_id         TEXT NOT NULL UNIQUE,
  slug                TEXT NOT NULL UNIQUE,
  title               TEXT NOT NULL,
  short_description   TEXT,
  description         TEXT,

  category            TEXT NOT NULL CHECK (category IN ('budgeting', 'saving', 'debt', 'investing', 'planning')),
  format               TEXT NOT NULL CHECK (format IN ('template', 'checklist', 'tracker', 'worksheet', 'guide')),

  status              TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  tags                TEXT,

  file_media_id       INTEGER REFERENCES media_assets(id),
  cover_media_id      INTEGER REFERENCES media_assets(id),
  thumbnail_media_id  INTEGER REFERENCES media_assets(id),

  seo_title           TEXT,
  seo_description     TEXT,
  seo_canonical_url   TEXT,

  featured            INTEGER NOT NULL DEFAULT 0,
  download_count      INTEGER NOT NULL DEFAULT 0,

  published_at        TEXT,
  created_by           INTEGER REFERENCES admin_users(id),
  updated_by           INTEGER REFERENCES admin_users(id),
  created_at           TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at           TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at           TEXT
);

CREATE INDEX idx_resources_status ON resources(status);
CREATE INDEX idx_resources_category ON resources(category);
CREATE INDEX idx_resources_deleted_at ON resources(deleted_at);
CREATE INDEX idx_resources_created_at ON resources(created_at);

-- ============================================================
-- BLOG_POSTS
-- Added in migration 0012 (Version 2.1 Phase 2, Blog CMS). Mirrors
-- the Resources Module's D1-direct, server-rendered-public-page
-- pattern. Two states only (draft/published) — soft delete
-- (deleted_at) already covers "remove from public view" the same way
-- draft does, so no third 'archived' status. Real category vocabulary
-- ('saving', 'investing', 'budgeting') confirmed against the live
-- static blog pages before choosing the CHECK constraint — no other
-- value has ever been used.
-- ============================================================
CREATE TABLE blog_posts (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id             TEXT NOT NULL UNIQUE,
  slug                TEXT NOT NULL UNIQUE,
  title               TEXT NOT NULL,
  excerpt             TEXT,
  body                TEXT,

  category            TEXT NOT NULL CHECK (category IN ('saving', 'investing', 'budgeting')),
  tags                TEXT,

  status              TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  featured            INTEGER NOT NULL DEFAULT 0,

  cover_media_id      INTEGER REFERENCES media_assets(id),
  author_id           INTEGER REFERENCES admin_users(id),

  seo_title           TEXT,
  seo_description     TEXT,
  seo_canonical_url   TEXT,

  published_at        TEXT,
  created_by           INTEGER REFERENCES admin_users(id),
  updated_by           INTEGER REFERENCES admin_users(id),
  created_at           TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at           TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at           TEXT
);

CREATE INDEX idx_blog_posts_status ON blog_posts(status);
CREATE INDEX idx_blog_posts_category ON blog_posts(category);
CREATE INDEX idx_blog_posts_deleted_at ON blog_posts(deleted_at);
CREATE INDEX idx_blog_posts_created_at ON blog_posts(created_at);

-- ============================================================
-- CUSTOMERS / CUSTOMER_PROFILES / CUSTOMER_SESSIONS /
-- CUSTOMER_PASSWORD_TOKENS
-- Added in migration 0018 (Version 3.0.2 Milestone M1: Customer
-- Identity & Guest Checkout) — see
-- docs/v3.0.2-commerce-architecture-blueprint.md and
-- docs/v3.0.2-architecture-decision-register.md (ADR-002, ADR-004,
-- ADR-006). The customer-facing identity, deliberately separate from
-- admin_users (ADR-004: never merged). customer_sessions and
-- customer_password_tokens directly mirror admin_sessions'/
-- password_reset_tokens' already-proven shapes.
-- ============================================================
CREATE TABLE customers (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  email              TEXT NOT NULL UNIQUE,
  password_hash      TEXT, -- NULL until the customer sets a password — an account with no password cannot be logged into by anyone (see ADR-002/ADR-006)
  email_verified_at  TEXT, -- set immediately at purchase-triggered creation; a successful payment is itself the identity signal
  status             TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at         TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at         TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at         TEXT -- soft delete on account-closure request
);

CREATE INDEX idx_customers_status ON customers(status);
CREATE INDEX idx_customers_deleted_at ON customers(deleted_at);

CREATE TABLE customer_profiles (
  customer_id       INTEGER PRIMARY KEY REFERENCES customers(id),
  display_name      TEXT,
  country           TEXT,
  marketing_opt_in  INTEGER NOT NULL DEFAULT 0, -- seeded from purchase_sessions.marketing_opt_in at provisioning; editable later (Milestone M3)
  preferred_topics  TEXT,
  avatar_media_id   INTEGER REFERENCES media_assets(id),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now')),
  -- Version 3.3 Milestone M5 (migration 0021) — lets a customer opt out
  -- of the automated post-purchase review-request email via a one-click
  -- link. review_reminder_opt_out_token is generated lazily on first
  -- send, never pre-populated. See services/customer/reviewReminderService.ts.
  review_reminder_opt_out       INTEGER NOT NULL DEFAULT 0 CHECK (review_reminder_opt_out IN (0, 1)),
  review_reminder_opt_out_token TEXT
);

-- Version 3.3 Milestone M5D.1 (Acceptance Remediation, migration 0022)
-- — the atomic per-purchase claim/status record that fixes the
-- review-reminder Cron Trigger's idempotency defect found during
-- Sprint M5D (docs/v3.3-m5d-review-reminder-validation-report.md).
-- Deliberately separate from email_log (a generic, multi-purpose send
-- log that legitimately allows the same purchase_session_id + template
-- pair to recur for other reasons, e.g. a customer-initiated receipt
-- resend) — see migration 0022's own header comment for the full
-- reasoning. See services/customer/reviewReminderService.ts.
CREATE TABLE review_reminder_attempts (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  purchase_session_id  INTEGER NOT NULL UNIQUE REFERENCES purchase_sessions(id),
  status               TEXT NOT NULL DEFAULT 'claimed' CHECK (status IN ('claimed', 'sent', 'failed', 'permanently_failed')),
  attempt_count        INTEGER NOT NULL DEFAULT 0,
  claimed_at           TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at         TEXT,
  last_email_log_id    INTEGER REFERENCES email_log(id)
);

CREATE INDEX idx_review_reminder_attempts_status ON review_reminder_attempts(status);

CREATE TABLE customer_sessions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  token        TEXT NOT NULL UNIQUE,
  customer_id  INTEGER NOT NULL REFERENCES customers(id),
  csrf_secret  TEXT NOT NULL,
  ip_created   TEXT,
  user_agent   TEXT,
  expires_at   TEXT NOT NULL,
  revoked_at   TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_customer_sessions_customer ON customer_sessions(customer_id);
CREATE INDEX idx_customer_sessions_expires ON customer_sessions(expires_at);

-- Single-use, short-lived token backing BOTH the initial password-setup
-- flow (after first purchase) and any later password-reset request —
-- the mechanics are identical, only the triggering email's copy
-- differs. Mirrors password_reset_tokens exactly.
CREATE TABLE customer_password_tokens (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  token        TEXT NOT NULL UNIQUE,
  customer_id  INTEGER NOT NULL REFERENCES customers(id),
  expires_at   TEXT NOT NULL,
  used_at      TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- Version 3.0.2 Milestone M2 (Orders, Receipts & Customer Library,
-- migration 0019) — see docs/v3.0.2-commerce-architecture-blueprint.md
-- Deliverable 3, ADR-003, ADR-008, ADR-009.
-- ============================================================

-- Line items per purchase (ADR-009: quantity > 1 means N independent
-- licenses/deliveries, never one shared license).
CREATE TABLE order_items (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  purchase_session_id INTEGER NOT NULL REFERENCES purchase_sessions(id),
  product_id          TEXT NOT NULL,
  product_title       TEXT NOT NULL,
  unit_price_pesewas  INTEGER NOT NULL CHECK (unit_price_pesewas >= 0),
  quantity            INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  asset_id            TEXT
);

CREATE INDEX idx_order_items_session ON order_items(purchase_session_id);
CREATE INDEX idx_order_items_product ON order_items(product_id);

-- Customer-facing proof of ownership, deliberately separate from
-- deliveries (access control). revoked_at is only ever set by
-- services/orders/revocationService.ts, always alongside the matching
-- deliveries.status = 'revoked' update (ADR-003).
CREATE TABLE licenses (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  purchase_session_id INTEGER NOT NULL REFERENCES purchase_sessions(id),
  product_id          TEXT NOT NULL,
  customer_id         INTEGER REFERENCES customers(id),
  license_key         TEXT NOT NULL UNIQUE,
  license_type        TEXT NOT NULL DEFAULT 'personal' CHECK (license_type IN ('personal')),
  terms_version       TEXT,
  issued_at           TEXT NOT NULL DEFAULT (datetime('now')),
  revoked_at          TEXT
);

CREATE INDEX idx_licenses_customer ON licenses(customer_id);
CREATE INDEX idx_licenses_purchase_session ON licenses(purchase_session_id);

-- Persisted, regenerable proof of payment. tax_breakdown (ADR-008) is
-- a JSON array of {label, rate_percent, amount_pesewas}; empty by
-- default (this business is assumed not VAT-registered unless site
-- configuration says otherwise — see services/orders/taxService.ts).
CREATE TABLE receipts (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  receipt_number      TEXT UNIQUE, -- nullable between insert and the follow-up UPDATE, mirroring purchase_sessions.purchase_reference exactly
  purchase_session_id INTEGER NOT NULL REFERENCES purchase_sessions(id),
  customer_id         INTEGER REFERENCES customers(id),
  issued_at           TEXT NOT NULL DEFAULT (datetime('now')),
  line_items          TEXT NOT NULL,
  subtotal_pesewas    INTEGER NOT NULL CHECK (subtotal_pesewas >= 0),
  discount_pesewas    INTEGER NOT NULL DEFAULT 0 CHECK (discount_pesewas >= 0),
  tax_breakdown       TEXT NOT NULL DEFAULT '[]',
  tax_pesewas         INTEGER NOT NULL DEFAULT 0 CHECK (tax_pesewas >= 0),
  total_pesewas       INTEGER NOT NULL CHECK (total_pesewas >= 0),
  tax_behavior        TEXT NOT NULL,
  currency            TEXT NOT NULL DEFAULT 'GHS',
  pdf_storage_key     TEXT
);

CREATE INDEX idx_receipts_customer ON receipts(customer_id);
CREATE INDEX idx_receipts_purchase_session ON receipts(purchase_session_id);

-- Single-use, short-lived token for the guest, reference-scoped
-- receipt download (ADR-013 tier 2) — a sibling of download_tokens,
-- not a reuse of it (see migration 0019's own header comment for why).
CREATE TABLE receipt_download_tokens (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  token       TEXT NOT NULL UNIQUE,
  receipt_id  INTEGER NOT NULL REFERENCES receipts(id),
  expires_at  TEXT NOT NULL,
  used_at     TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_receipt_download_tokens_receipt ON receipt_download_tokens(receipt_id);

-- ============================================================
-- Version 3.2 Milestone M4 (Commerce & Trust Foundations) — migration
-- 0020. See that migration's own header comment for the full
-- reasoning, including the Amendment 1 correction to the coupon
-- schema (platform-scope only; no platform_users/marketplace
-- dependency).
-- ============================================================

-- Customer reviews + star ratings, purchase-gated (purchase_session_id
-- must belong to the reviewing customer, enforced in reviewService.ts).
-- One review per (product, customer) — a repurchase edits the
-- existing row rather than creating a second.
CREATE TABLE product_reviews (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id          INTEGER NOT NULL REFERENCES products(id),
  customer_id         INTEGER NOT NULL REFERENCES customers(id),
  purchase_session_id INTEGER NOT NULL REFERENCES purchase_sessions(id),
  rating              INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body                TEXT NOT NULL,
  status              TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  moderated_by        INTEGER REFERENCES admin_users(id),
  moderated_at        TEXT,
  created_at          TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at          TEXT NOT NULL DEFAULT (datetime('now')),

  UNIQUE(product_id, customer_id)
);

CREATE INDEX idx_product_reviews_product ON product_reviews(product_id);
CREATE INDEX idx_product_reviews_customer ON product_reviews(customer_id);
CREATE INDEX idx_product_reviews_status ON product_reviews(status);

-- Platform-wide coupons only (see migration 0020's header comment for
-- why this is deliberately simpler than the original V3.0 marketplace
-- design). redemptions_count is incremented only at payment
-- verification, never at checkout-session creation.
CREATE TABLE coupons (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  code                TEXT NOT NULL UNIQUE,
  product_id          INTEGER REFERENCES products(id),
  discount_type       TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value      INTEGER NOT NULL CHECK (discount_value > 0),
  max_redemptions     INTEGER,
  redemptions_count   INTEGER NOT NULL DEFAULT 0,
  first_purchase_only INTEGER NOT NULL DEFAULT 0,
  starts_at           TEXT,
  expires_at          TEXT,
  status              TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled', 'expired')),
  created_by          INTEGER NOT NULL REFERENCES admin_users(id),
  created_at          TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at          TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_coupons_code ON coupons(code);
CREATE INDEX idx_coupons_product ON coupons(product_id);
CREATE INDEX idx_coupons_status ON coupons(status);

-- One row per successful redemption, written only at payment
-- verification. One coupon per purchase (no stacking).
CREATE TABLE coupon_redemptions (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  coupon_id            INTEGER NOT NULL REFERENCES coupons(id),
  purchase_session_id  INTEGER NOT NULL REFERENCES purchase_sessions(id),
  customer_email       TEXT NOT NULL,
  discount_pesewas     INTEGER NOT NULL CHECK (discount_pesewas >= 0),
  redeemed_at          TEXT NOT NULL DEFAULT (datetime('now')),

  UNIQUE(purchase_session_id)
);

CREATE INDEX idx_coupon_redemptions_coupon ON coupon_redemptions(coupon_id);

CREATE INDEX idx_customer_password_tokens_customer ON customer_password_tokens(customer_id);

-- ============================================================
-- AD PLATFORM SPEND (migration 0066)
-- purchase_sessions also gains client_country, client_region and
-- client_city in that migration.
-- ============================================================
CREATE TABLE ad_platform_spend_daily (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  source              TEXT NOT NULL DEFAULT 'meta' CHECK (source IN ('meta', 'google', 'linkedin', 'other')),
  entry_date          TEXT NOT NULL,
  campaign_id         TEXT NOT NULL DEFAULT '',
  campaign_name       TEXT NOT NULL,
  amount_minor_units  INTEGER NOT NULL CHECK (amount_minor_units >= 0),
  currency            TEXT NOT NULL,
  impressions         INTEGER NOT NULL DEFAULT 0,
  link_clicks         INTEGER NOT NULL DEFAULT 0,
  reported_purchases  INTEGER NOT NULL DEFAULT 0,
  origin              TEXT NOT NULL CHECK (origin IN ('api', 'file')),
  synced_at           TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (source, entry_date, campaign_id, campaign_name)
);

CREATE INDEX idx_ad_platform_spend_date ON ad_platform_spend_daily(entry_date);

CREATE VIEW ad_spend_effective AS
SELECT p.entry_date, p.source, COALESCE(NULLIF(p.campaign_id, ''), p.campaign_name) AS campaign_label, p.amount_minor_units, p.currency
FROM ad_platform_spend_daily p
UNION ALL
SELECT e.entry_date, e.source, e.campaign_label, e.amount_minor_units, e.currency
FROM ad_spend_entries e
WHERE e.deleted_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM ad_platform_spend_daily p WHERE p.source = e.source AND p.entry_date = e.entry_date);
