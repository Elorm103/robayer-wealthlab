-- ============================================================
-- 0066_order_location_and_platform_spend.sql
--
-- 1. Approximate buyer location on each checkout. Cloudflare works out
--    the country, region and town from the connection at the edge; no
--    outside lookup service is used. Older orders stay NULL.
--
-- 2. ad_platform_spend_daily: spend read from an advertising platform
--    (Meta's API, or a file exported from Ads Manager), one row per
--    campaign per day. Kept apart from ad_spend_entries, which stays a
--    ledger typed by an admin with created_by and soft delete. Rows here
--    are a copy of the platform's own figures, so a refresh replaces the
--    days it covers instead of adding to them.
--
-- 3. ad_spend_effective: the one place reports read spend from. When a
--    platform's own figures exist for a day, entries typed by hand for
--    that same platform and day are left out, so nothing counts twice.
--
-- Amounts keep the currency the platform charged. Nothing is converted
-- in storage.
--
-- Additive only. Rollback: DROP VIEW ad_spend_effective;
-- DROP TABLE ad_platform_spend_daily; and drop the three columns.
-- ============================================================

ALTER TABLE purchase_sessions ADD COLUMN client_country TEXT;
ALTER TABLE purchase_sessions ADD COLUMN client_region TEXT;
ALTER TABLE purchase_sessions ADD COLUMN client_city TEXT;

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
