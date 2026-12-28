/**
 * Integration tests: /api/admin/reports/* and /api/admin/orders/export
 * through the real Worker, plus the Meta copy in
 * adPlatformSpendService.ts with Meta's own reply stubbed.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SELF, env } from 'cloudflare:test';
import { createSession as createAdminSession } from '../../services/admin/sessionService';
import { getMetaSyncStatus, syncMetaAdSpend } from '../../services/admin/adPlatformSpendService';

const RANGE = 'from=2026-12-01&to=2026-12-31';
const logger = { info() {}, warn() {}, error() {} } as any;
const connected = { ...(env as any), META_ADS_ACCESS_TOKEN: 'test-token', META_AD_ACCOUNT_ID: 'act_123' };

beforeEach(async () => {
  for (const table of ['ad_platform_spend_daily', 'ad_spend_entries', 'site_settings', 'purchase_sessions', 'audit_logs', 'admin_sessions', 'admin_users']) {
    await env.DB.exec(`DELETE FROM ${table}`);
  }
});
afterEach(() => vi.restoreAllMocks());

async function seedAdmin(role: 'super_admin' | 'editor' | 'support' = 'editor') {
  const insert = await env.DB.prepare(`INSERT INTO admin_users (email, password_hash, role, is_active) VALUES (?, 'x:1:x', ?, 1)`)
    .bind(`admin-${role}-${Math.random().toString(36).slice(2)}@example.com`, role)
    .run();
  const adminId = Number(insert.meta.last_row_id);
  const session = await createAdminSession(env as any, adminId, { ip: null, userAgent: null });
  const headers = { Cookie: `admin_session=${session.sessionToken}; admin_csrf=${session.csrfSecret}` };
  return { adminId, headers, writeHeaders: { ...headers, 'X-CSRF-Token': session.csrfSecret, 'Content-Type': 'application/json' } };
}

async function seedOrder(reference: string, status = 'verified') {
  await env.DB.prepare(
    `INSERT INTO purchase_sessions (purchase_reference, product_id, product_slug, product_version, product_title, amount_pesewas, currency, status, customer_email,
       created_at, updated_at, expires_at, verified_at, client_ip_address, client_user_agent, client_country, client_city, acquisition_source, utm_source, utm_campaign, data_classification)
     VALUES (?, 'p', 'book-a', '1.0', 'Book A', 5000, 'GHS', ?, 'buyer@example.org', '2026-12-07 09:15:30', '2026-12-07 09:15:30', '2027-12-07 09:15:30', ?, '203.0.113.7',
       'Mozilla/5.0 (iPhone; CPU iPhone OS 26_6 like Mac OS X) Mobile [FBAN/FBIOS]', 'GH', 'Kumasi', 'paid', 'fb', '777', 'PRODUCTION')`
  )
    .bind(reference, status, status === 'verified' ? '2026-12-07 09:20:00' : null)
    .run();
}

const call = (path: string, init?: RequestInit) => SELF.fetch(`https://example.com/api/admin/${path}`, init);
const spendRow = { entryDate: '2026-12-07', campaignId: '777', campaignName: 'Book sales', amountMinorUnits: 200, currency: 'USD', impressions: 900, linkClicks: 30, reportedPurchases: 3 };
const importRows = (headers: Record<string, string>, rows: unknown) => call('reports/ad-spend/import', { method: 'POST', headers, body: JSON.stringify({ rows }) });

describe('business report', () => {
  it('needs a login and a valid period', async () => {
    expect((await call(`reports/business?${RANGE}`)).status).toBe(401);
    const { headers } = await seedAdmin();
    for (const bad of ['', 'from=2026-12-31&to=2026-12-01', 'from=2024-01-01&to=2026-12-01', `${RANGE}&group=hour`]) {
      expect((await (await call(`reports/business?${bad}`, { headers })).json<any>()).error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('matches imported spend to our own sales, and uses the saved rate', async () => {
    const { headers, writeHeaders } = await seedAdmin();
    await seedOrder('RWL-2026-900001');
    await seedOrder('RWL-2026-900002', 'pending');
    // Twice on purpose: a repeated import must not count spend twice.
    await importRows(writeHeaders, [spendRow]);
    expect((await (await importRows(writeHeaders, [spendRow])).json<any>()).data).toEqual({ rows: 1, days: 1 });

    const before = (await (await call(`reports/business?${RANGE}`, { headers })).json<any>()).data;
    expect(before.totals).toMatchObject({ checkouts: 2, purchases: 1, adSpendPesewas: null, profitPesewas: null });
    expect(before.campaigns).toEqual([expect.objectContaining({ campaignId: '777', amountMinorUnits: 200, purchases: 1, revenuePesewas: 5000, reportedPurchases: 3 })]);

    await call('reports/exchange-rate', { method: 'PUT', headers: writeHeaders, body: JSON.stringify({ rate: 12 }) });
    const after = (await (await call(`reports/business?${RANGE}`, { headers })).json<any>()).data;
    // $2.00 at 12 cedis, plus the 20% tax Meta adds.
    expect(after).toMatchObject({ adTaxPercent: 20, totals: { adSpendPesewas: 2880, adTaxPesewas: 480, profitPesewas: 2120 } });

    await call('reports/exchange-rate', { method: 'PUT', headers: writeHeaders, body: JSON.stringify({ rate: 12, adTaxPercent: 0 }) });
    expect((await (await call(`reports/business?${RANGE}`, { headers })).json<any>()).data.totals.profitPesewas).toBe(2600);
    expect((await call('reports/exchange-rate', { method: 'PUT', headers: writeHeaders, body: JSON.stringify({ rate: 12, adTaxPercent: 90 }) })).status).toBe(400);
  });

  it('ignores a hand-typed Meta entry for a day Meta itself covers, and keeps the rest', async () => {
    const { adminId, headers, writeHeaders } = await seedAdmin();
    const typed = env.DB.prepare(`INSERT INTO ad_spend_entries (entry_date, source, campaign_label, amount_minor_units, currency, created_by) VALUES (?, ?, 'typed', ?, 'GHS', ?)`);
    await env.DB.batch([typed.bind('2026-12-07', 'meta', 1000, adminId), typed.bind('2026-12-08', 'meta', 30, adminId), typed.bind('2026-12-07', 'google', 4, adminId)]);
    await importRows(writeHeaders, [spendRow]);
    const { totals } = (await (await call(`reports/business?${RANGE}`, { headers })).json<any>()).data;
    expect(Object.fromEntries(totals.adSpendByCurrency.map((s: any) => [s.currency, s.amountMinorUnits]))).toEqual({ USD: 200, GHS: 34 });
  });

  it('lets support view but not download or change anything', async () => {
    const { headers, writeHeaders } = await seedAdmin('support');
    expect((await call(`reports/business?${RANGE}`, { headers })).status).toBe(200);
    expect((await call(`reports/business/export?${RANGE}&type=summary`, { headers })).status).toBe(403);
    expect((await call('orders/export', { headers })).status).toBe(403);
    expect((await importRows(writeHeaders, [spendRow])).status).toBe(403);
  });

  it('refuses a change without the CSRF token', async () => {
    const { headers } = await seedAdmin();
    expect((await importRows(headers as any, [spendRow])).status).toBe(403);
  });

  it('downloads both files', async () => {
    const { headers } = await seedAdmin();
    await seedOrder('RWL-2026-900001');
    const summary = await call(`reports/business/export?${RANGE}&group=month&type=summary`, { headers });
    expect(summary.headers.get('Content-Disposition')).toContain('wealthlab-summary-2026-12-01-to-2026-12-31.csv');
    expect(await summary.text()).toContain('2026-12-01,0,1,1,50,0,0,0,50');
    expect(await (await call(`reports/business/export?${RANGE}&type=breakdown`, { headers })).text()).toContain('Location,"Kumasi, Ghana",1,1,50');
  });
});

describe('orders', () => {
  it('downloads the filtered orders with times, without the IP address, and logs it', async () => {
    const { headers } = await seedAdmin();
    await seedOrder('RWL-2026-900001');
    await seedOrder('RWL-2026-900002', 'pending');
    const csv = await (await call('orders/export?status=verified', { headers })).text();
    expect(csv).toContain('RWL-2026-900001,2026-12-07,09:15:30,2026-12-07,09:20:00,Book A');
    expect(csv).not.toContain('RWL-2026-900002');
    expect(csv).not.toContain('203.0.113.7');
    expect(await env.DB.prepare(`SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'order.exported'`).first('n')).toBe(1);
  });

  it('shows device and location to everyone but the IP address only to editors', async () => {
    await seedOrder('RWL-2026-900001');
    const view = async (role: 'editor' | 'support') => (await (await call('orders/RWL-2026-900001', { headers: (await seedAdmin(role)).headers })).json<any>()).data;
    expect(await view('editor')).toMatchObject({ ipAddress: '203.0.113.7', location: 'Kumasi, Ghana', source: 'Facebook ad', client: { deviceName: 'iPhone', browser: 'Facebook app' } });
    expect(await view('support')).toMatchObject({ ipAddress: null, location: 'Kumasi, Ghana' });
  });
});

describe('syncMetaAdSpend', () => {
  const metaRow = { campaign_id: '777', campaign_name: 'Book sales', account_currency: 'USD', date_start: '2026-12-07', spend: '2.00' };
  const stored = () => env.DB.prepare(`SELECT COUNT(*) AS n, SUM(amount_minor_units) AS total FROM ad_platform_spend_daily`).first<any>();

  it('does nothing until it is connected', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    expect(await syncMetaAdSpend(env as any, logger, '2026-12-01', '2026-12-31', null)).toEqual({ ok: false, reason: 'not_connected' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('reads every page, keeps the token out of the address, and replaces rather than adds', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) =>
      String(input).includes('after=next')
        ? Response.json({ data: [{ ...metaRow, date_start: '2026-12-08' }] })
        : Response.json({ data: [metaRow], paging: { cursors: { after: 'next' }, next: 'more' } })
    );
    await syncMetaAdSpend(connected, logger, '2026-12-01', '2026-12-31', null);
    expect(await syncMetaAdSpend(connected, logger, '2026-12-01', '2026-12-31', null)).toEqual({ ok: true, rows: 2 });
    expect(await stored()).toEqual({ n: 2, total: 400 });
    expect(String(fetchSpy.mock.calls[0]![0])).not.toContain('test-token');
    expect((fetchSpy.mock.calls[0]![1]!.headers as any).Authorization).toBe('Bearer test-token');
  });

  it('keeps the earlier figures and says so when Meta refuses', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce(async () => Response.json({ data: [metaRow] }));
    await syncMetaAdSpend(connected, logger, '2026-12-01', '2026-12-31', null);
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ error: { message: 'Token expired' } }, { status: 400 }));
    expect(await syncMetaAdSpend(connected, logger, '2026-12-01', '2026-12-31', null)).toMatchObject({ ok: false, reason: 'failed', message: 'Token expired' });
    expect(await stored()).toEqual({ n: 1, total: 200 });
    expect((await getMetaSyncStatus(connected)).lastError).toBe('Token expired');
  });
});
