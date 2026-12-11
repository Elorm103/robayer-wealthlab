-- ============================================================
-- 0065_campaign_scheduled_send.sql — send a newsletter campaign at a
-- set time instead of immediately.
--
-- The daily 06:00 Cron sends every draft whose scheduled_send_at has
-- passed, through the same sendCampaign() path as the admin's Send
-- button (test-send required, recipient cap, atomic draft->sending).
-- datetime() text format, so it compares correctly with datetime('now').
--
-- Additive only. Rollback: `ALTER TABLE newsletter_campaigns DROP COLUMN
-- scheduled_send_at;`. A campaign then simply waits as a draft.
-- ============================================================

ALTER TABLE newsletter_campaigns ADD COLUMN scheduled_send_at TEXT;
