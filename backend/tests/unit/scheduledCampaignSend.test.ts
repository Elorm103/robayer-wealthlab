/**
 * Newsletter campaigns sent at a set time by the daily Cron
 * (campaignService.sendDueScheduledCampaigns, migration 0065).
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { env } from 'cloudflare:test';
import { sendDueScheduledCampaigns } from '../../services/campaignService';
import { createLogger } from '../../utils/logger';

const logger = createLogger('test-request-id', 'test');

function fakeCtx(): { ctx: ExecutionContext; settle: () => Promise<void> } {
  const pending: Promise<unknown>[] = [];
  const ctx = { waitUntil: (p: Promise<unknown>) => pending.push(p), passThroughOnException: () => {} } as unknown as ExecutionContext;
  return { ctx, settle: async () => void (await Promise.all(pending)) };
}

let adminId = 0;

async function seedCampaign(opts: { scheduled: string | null; tested?: boolean }): Promise<number> {
  const insert = await env.DB.prepare(
    `INSERT INTO newsletter_campaigns (subject, body, status, created_by, test_sent_at, scheduled_send_at)
     VALUES ('Hello', '<p>Hi</p>', 'draft', ?, ?, ${opts.scheduled === null ? 'NULL' : opts.scheduled})`
  )
    .bind(adminId, opts.tested === false ? null : '2026-12-10 12:00:00')
    .run();
  return Number(insert.meta.last_row_id);
}

async function campaign(id: number) {
  return env.DB.prepare(`SELECT status, scheduled_send_at AS scheduledSendAt, intended_recipient_count AS recipients FROM newsletter_campaigns WHERE id = ?`)
    .bind(id)
    .first<{ status: string; scheduledSendAt: string | null; recipients: number | null }>();
}

describe('scheduled newsletter campaigns', () => {
  beforeEach(async () => {
    await env.DB.exec('DELETE FROM newsletter_campaign_recipients');
    await env.DB.exec('DELETE FROM newsletter_campaigns');
    await env.DB.exec('DELETE FROM unsubscribe_tokens');
    await env.DB.exec('DELETE FROM newsletter_subscribers');
    await env.DB.exec(`DELETE FROM admin_users WHERE email = 'scheduler-admin@example.com'`);
    const admin = await env.DB.prepare(`INSERT INTO admin_users (email, password_hash, role, is_active) VALUES ('scheduler-admin@example.com', 'x:1:x', 'super_admin', 1)`).run();
    adminId = Number(admin.meta.last_row_id);
    for (const email of ['sched-1@example.com', 'sched-2@example.com']) {
      await env.DB.prepare(`INSERT INTO newsletter_subscribers (email, status, subscribed_at) VALUES (?, 'subscribed', datetime('now'))`).bind(email).run();
    }
    await env.DB.prepare(`INSERT INTO newsletter_subscribers (email, status, subscribed_at) VALUES ('sched-gone@example.com', 'unsubscribed', datetime('now'))`).run();
  });

  it('sends a campaign whose time has come to every subscribed address', async () => {
    const id = await seedCampaign({ scheduled: `datetime('now', '-1 minute')` });
    const { ctx, settle } = fakeCtx();

    const result = await sendDueScheduledCampaigns(env as any, logger, ctx);
    await settle();

    expect(result).toEqual({ due: 1, started: 1, refused: 0 });
    expect(await campaign(id)).toMatchObject({ status: 'sent', recipients: 2 });
  });

  it('leaves a campaign scheduled for later alone', async () => {
    const id = await seedCampaign({ scheduled: `datetime('now', '+1 day')` });
    const { ctx } = fakeCtx();
    expect((await sendDueScheduledCampaigns(env as any, logger, ctx)).due).toBe(0);
    expect(await campaign(id)).toMatchObject({ status: 'draft' });
  });

  it('ignores drafts with no schedule', async () => {
    const id = await seedCampaign({ scheduled: null });
    const { ctx } = fakeCtx();
    expect((await sendDueScheduledCampaigns(env as any, logger, ctx)).due).toBe(0);
    expect(await campaign(id)).toMatchObject({ status: 'draft' });
  });

  it('still requires a test send, and clears the schedule instead of retrying daily', async () => {
    const id = await seedCampaign({ scheduled: `datetime('now', '-1 minute')`, tested: false });
    const { ctx } = fakeCtx();

    const result = await sendDueScheduledCampaigns(env as any, logger, ctx);
    expect(result).toEqual({ due: 1, started: 0, refused: 1 });
    expect(await campaign(id)).toMatchObject({ status: 'draft', scheduledSendAt: null });

    const audit = await env.DB.prepare(`SELECT metadata FROM audit_logs WHERE action = 'newsletter_campaign.scheduled_send_refused' AND entity_id = ?`).bind(id).first<{ metadata: string }>();
    expect(audit?.metadata).toContain('test_required');
  });

  it('never sends the same campaign twice', async () => {
    const id = await seedCampaign({ scheduled: `datetime('now', '-1 minute')` });
    const first = fakeCtx();
    await sendDueScheduledCampaigns(env as any, logger, first.ctx);
    await first.settle();

    const second = fakeCtx();
    expect((await sendDueScheduledCampaigns(env as any, logger, second.ctx)).due).toBe(0);
    const rows = await env.DB.prepare(`SELECT COUNT(*) AS n FROM newsletter_campaign_recipients WHERE campaign_id = ?`).bind(id).first<{ n: number }>();
    expect(rows?.n).toBe(2);
  });
});
