/**
 * Integration tests: access-window (access_expires_at) display gap.
 *
 * Found during a live production smoke test: a real delivery whose
 * access_expires_at had passed was still listed as available in both
 * the Customer Library (resolveAssetsWithDeliveryInfo()) and the guest
 * fulfilment status page (getFulfilmentStatus()), because neither
 * function checked access_expires_at at all — only delivery existence
 * and revoked status. Clicking it correctly failed at checkEntitlement()
 * with 'access_expired', but the button itself shouldn't have appeared —
 * the same "advertise something the entitlement layer will reject"
 * class of bug already fixed twice this project for missing/revoked
 * deliveries, now closed for the third denial reason.
 *
 * The fix extracts isDeliveryRevoked()/isDeliveryAccessExpired() out of
 * entitlementService.ts's checkEntitlement() itself (byte-identical
 * logic, just named and exported) so both display surfaces reuse the
 * exact same predicate checkEntitlement() evaluates — never a
 * hand-copied second rule that could drift.
 *
 * Updated 2 January 2027: the access window limits DOWNLOADING only.
 * Hiding an expired delivery from the Library, and refusing its owner
 * online reading, locked paying customers out of their books after seven
 * days. The Library now keeps it, marked `downloadExpired: true`, and a
 * signed-in owner can always read. The guest status page and guest links
 * still stop at the window, exactly as before.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { SELF, env } from 'cloudflare:test';
import { resolveAssetsWithDeliveryInfo, getFulfilmentStatus } from '../../services/fulfilmentService';
import { checkEntitlement } from '../../services/entitlementService';
import { findOrCreateCustomer } from '../../services/customer/identityService';
import { createSession } from '../../services/customer/sessionService';
import { seedTestProduct, cleanupTestProduct, TEST_PRODUCT_SLUG, TEST_ASSET_ID } from '../helpers';

async function addSecondPdfFile(assetId: string): Promise<void> {
  const productRow = await env.DB.prepare('SELECT id FROM products WHERE slug = ?').bind(TEST_PRODUCT_SLUG).first<{ id: number }>();
  const mediaInsert = await env.DB.prepare(
    `INSERT INTO media_assets (filename, original_filename, mime_type, size_bytes, content_hash, storage_key, public_url, media_type, folder, status)
     VALUES ('test-guide-mobile.pdf', 'test-guide-mobile.pdf', 'application/pdf', 4096, 'mobilehash3', 'media/documents/uncategorized/test-guide-mobile3.pdf', 'https://example.com/test-guide-mobile3.pdf', 'document', 'books', 'ready')`
  ).run();
  const mediaId = Number(mediaInsert.meta.last_row_id);
  await env.DB.prepare(
    `INSERT INTO product_files (product_id, asset_id, media_id, display_name, file_type, status, sort_order)
     VALUES (?, ?, ?, 'Test Guide (Mobile PDF)', 'PDF', 'published', 1)`
  )
    .bind(productRow!.id, assetId, mediaId)
    .run();
}

async function seedVerifiedPurchase(reference: string): Promise<number> {
  const insert = await env.DB.prepare(
    `INSERT INTO purchase_sessions (purchase_reference, product_slug, product_id, product_title, amount_pesewas, currency, status, verified_at, expires_at)
     VALUES (?, ?, 'prod-test-guide', 'Test Guide', 3900, 'GHS', 'verified', datetime('now'), datetime('now', '+30 minutes'))`
  )
    .bind(reference, TEST_PRODUCT_SLUG)
    .run();
  return Number(insert.meta.last_row_id);
}

/** accessExpiresAt: null = never expires; an ISO string in the past or future to test the boundary. */
async function insertDelivery(
  purchaseSessionId: number,
  assetId: string,
  options: { status?: 'delivered' | 'revoked'; accessExpiresAt?: string | null } = {}
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO deliveries (purchase_session_id, asset_id, product_slug, max_downloads, downloads_used, status, access_expires_at) VALUES (?, ?, ?, 10, 0, ?, ?)`
  )
    .bind(purchaseSessionId, assetId, TEST_PRODUCT_SLUG, options.status ?? 'delivered', options.accessExpiresAt ?? null)
    .run();
}

const PAST = new Date(Date.now() - 60_000).toISOString(); // 1 minute ago — genuinely expired, no boundary ambiguity
const FUTURE = new Date(Date.now() + 60 * 60_000).toISOString(); // 1 hour from now — genuinely still valid

beforeEach(async () => {
  await env.DB.exec('DELETE FROM download_tokens');
  await env.DB.exec('DELETE FROM deliveries');
  await env.DB.exec('DELETE FROM purchase_sessions');
  await cleanupTestProduct(env as any);
  await seedTestProduct(env as any);
});

describe('Case 1 — delivery exists, no expiry at all: visible on both surfaces', () => {
  it('resolveAssetsWithDeliveryInfo() shows it', async () => {
    const id = await seedVerifiedPurchase('RWL-2026-992001');
    await insertDelivery(id, TEST_ASSET_ID, { accessExpiresAt: null });
    const assets = await resolveAssetsWithDeliveryInfo(env as any, id, TEST_PRODUCT_SLUG);
    expect(assets.map((a) => a.assetId)).toEqual([TEST_ASSET_ID]);
    expect(assets[0].revoked).toBe(false);
  });

  it('getFulfilmentStatus() shows it', async () => {
    const id = await seedVerifiedPurchase('RWL-2026-992002');
    await insertDelivery(id, TEST_ASSET_ID, { accessExpiresAt: null });
    const status = await getFulfilmentStatus(env as any, 'RWL-2026-992002');
    expect(status!.assets.map((a) => a.assetId)).toEqual([TEST_ASSET_ID]);
  });
});

describe('Case 2 — delivery exists, expiry in the future: visible on both surfaces', () => {
  it('resolveAssetsWithDeliveryInfo() shows it', async () => {
    const id = await seedVerifiedPurchase('RWL-2026-992003');
    await insertDelivery(id, TEST_ASSET_ID, { accessExpiresAt: FUTURE });
    const assets = await resolveAssetsWithDeliveryInfo(env as any, id, TEST_PRODUCT_SLUG);
    expect(assets.map((a) => a.assetId)).toEqual([TEST_ASSET_ID]);
  });

  it('getFulfilmentStatus() shows it', async () => {
    const id = await seedVerifiedPurchase('RWL-2026-992004');
    await insertDelivery(id, TEST_ASSET_ID, { accessExpiresAt: FUTURE });
    const status = await getFulfilmentStatus(env as any, 'RWL-2026-992004');
    expect(status!.assets.map((a) => a.assetId)).toEqual([TEST_ASSET_ID]);
  });
});

describe('Case 3 — delivery exists, expiry already past: kept in the Library, hidden from guests', () => {
  it('resolveAssetsWithDeliveryInfo() keeps it and marks the download window as over', async () => {
    const id = await seedVerifiedPurchase('RWL-2026-992005');
    await insertDelivery(id, TEST_ASSET_ID, { accessExpiresAt: PAST });
    const assets = await resolveAssetsWithDeliveryInfo(env as any, id, TEST_PRODUCT_SLUG);
    expect(assets).toHaveLength(1);
    expect(assets[0]).toMatchObject({ assetId: TEST_ASSET_ID, revoked: false, downloadExpired: true });
  });

  it('getFulfilmentStatus() omits it, same as a missing delivery', async () => {
    const id = await seedVerifiedPurchase('RWL-2026-992006');
    await insertDelivery(id, TEST_ASSET_ID, { accessExpiresAt: PAST });
    const status = await getFulfilmentStatus(env as any, 'RWL-2026-992006');
    expect(status!.assets).toHaveLength(0);
  });
});

describe('Case 4 — revoked delivery: existing behavior fully preserved (not conflated with expiry)', () => {
  it('resolveAssetsWithDeliveryInfo() still returns a revoked asset marked revoked:true, even with no expiry set', async () => {
    const id = await seedVerifiedPurchase('RWL-2026-992007');
    await insertDelivery(id, TEST_ASSET_ID, { status: 'revoked', accessExpiresAt: null });
    const assets = await resolveAssetsWithDeliveryInfo(env as any, id, TEST_PRODUCT_SLUG);
    expect(assets).toHaveLength(1);
    expect(assets[0].revoked).toBe(true);
  });

  it('getFulfilmentStatus() omits a revoked delivery, exactly as before this change', async () => {
    const id = await seedVerifiedPurchase('RWL-2026-992008');
    await insertDelivery(id, TEST_ASSET_ID, { status: 'revoked', accessExpiresAt: null });
    const status = await getFulfilmentStatus(env as any, 'RWL-2026-992008');
    expect(status!.assets).toHaveLength(0);
  });
});

describe('Case 5 — missing delivery: still hidden, unaffected by this change', () => {
  it('resolveAssetsWithDeliveryInfo() and getFulfilmentStatus() both omit it', async () => {
    const id = await seedVerifiedPurchase('RWL-2026-992009');
    const assets = await resolveAssetsWithDeliveryInfo(env as any, id, TEST_PRODUCT_SLUG);
    expect(assets).toHaveLength(0);
    const status = await getFulfilmentStatus(env as any, 'RWL-2026-992009');
    expect(status!.assets).toHaveLength(0);
  });
});

describe('Case 6 — mixed assets', () => {
  it('the Library lists both files and marks only the expired one; a guest sees just the valid one', async () => {
    const mobilePdfAssetId = 'asset-test-guide-mobile-pdf-expired';
    await addSecondPdfFile(mobilePdfAssetId);
    const id = await seedVerifiedPurchase('RWL-2026-992010');
    await insertDelivery(id, TEST_ASSET_ID, { accessExpiresAt: null });
    await insertDelivery(id, mobilePdfAssetId, { accessExpiresAt: PAST });

    const libraryAssets = await resolveAssetsWithDeliveryInfo(env as any, id, TEST_PRODUCT_SLUG);
    expect(Object.fromEntries(libraryAssets.map((a) => [a.assetId, a.downloadExpired]))).toEqual({
      [TEST_ASSET_ID]: false,
      [mobilePdfAssetId]: true,
    });

    const status = await getFulfilmentStatus(env as any, 'RWL-2026-992010');
    expect(status!.assets.map((a) => a.assetId)).toEqual([TEST_ASSET_ID]);
  });
});

describe('Case 7 — Library and guest fulfilment status agree on what can be downloaded', () => {
  it('both surfaces expose the exact same downloadable set', async () => {
    const expiredAssetId = 'asset-test-guide-mobile-pdf-agree';
    await addSecondPdfFile(expiredAssetId);
    const id = await seedVerifiedPurchase('RWL-2026-992011');
    await insertDelivery(id, TEST_ASSET_ID, { accessExpiresAt: FUTURE });
    await insertDelivery(id, expiredAssetId, { accessExpiresAt: PAST });

    const libraryAssets = await resolveAssetsWithDeliveryInfo(env as any, id, TEST_PRODUCT_SLUG);
    const status = await getFulfilmentStatus(env as any, 'RWL-2026-992011');

    const libraryIds = libraryAssets.filter((a) => !a.revoked && !a.downloadExpired).map((a) => a.assetId).sort();
    const statusIds = status!.assets.map((a) => a.assetId).sort();
    expect(libraryIds).toEqual(statusIds);
    expect(libraryIds).toEqual([TEST_ASSET_ID]);
  });
});

describe('Case 8 — every asset either surface exposes passes the real checkEntitlement() decision', () => {
  it('holds for a purchase with a valid, an expired, and a missing asset', async () => {
    const expiredAssetId = 'asset-test-guide-mobile-pdf-invariant3';
    await addSecondPdfFile(expiredAssetId);
    const id = await seedVerifiedPurchase('RWL-2026-992012');
    await insertDelivery(id, TEST_ASSET_ID, { accessExpiresAt: FUTURE });
    await insertDelivery(id, expiredAssetId, { accessExpiresAt: PAST });
    // A third published asset is added by addSecondPdfFile's sibling helper pattern is not needed here —
    // TEST_ASSET_ID's own product already has no third asset by default, so "missing" is implicit for anything else.

    const libraryAssets = await resolveAssetsWithDeliveryInfo(env as any, id, TEST_PRODUCT_SLUG);
    const status = await getFulfilmentStatus(env as any, 'RWL-2026-992012');

    for (const asset of status!.assets) {
      expect((await checkEntitlement(env as any, 'RWL-2026-992012', asset.assetId, 'view')).granted).toBe(true);
    }
    const { customerId } = await findOrCreateCustomer(env as any, 'invariant-owner@example.com', false);
    await env.DB.prepare('UPDATE purchase_sessions SET customer_id = ? WHERE id = ?').bind(customerId, id).run();
    for (const asset of libraryAssets.filter((a) => !a.revoked)) {
      expect((await checkEntitlement(env as any, 'RWL-2026-992012', asset.assetId, 'view', customerId)).granted).toBe(true);
    }
  });
});

describe('Case 9 — a guest still cannot open an expired asset', () => {
  it('checkEntitlement() still returns access_expired, unchanged by this display-layer fix', async () => {
    const id = await seedVerifiedPurchase('RWL-2026-992013');
    await insertDelivery(id, TEST_ASSET_ID, { accessExpiresAt: PAST });

    const result = await checkEntitlement(env as any, 'RWL-2026-992013', TEST_ASSET_ID, 'view');
    expect(result.granted).toBe(false);
    if (!result.granted) expect(result.reason).toBe('access_expired');
  });

  it('the real GET /api/purchases/:reference/read-access route denies it the same way', async () => {
    const id = await seedVerifiedPurchase('RWL-2026-992014');
    await insertDelivery(id, TEST_ASSET_ID, { accessExpiresAt: PAST });

    const res = await SELF.fetch('https://example.com/api/purchases/RWL-2026-992014/read-access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assetId: TEST_ASSET_ID }),
    });
    expect(res.status).toBe(403);
    const body = await res.json<any>();
    expect(body.success).toBe(false);
  });
});

describe('Case 10 — valid access remains completely unchanged', () => {
  it('a non-expiring delivery is still fully readable end-to-end via the real route', async () => {
    const id = await seedVerifiedPurchase('RWL-2026-992015');
    await insertDelivery(id, TEST_ASSET_ID, { accessExpiresAt: null });

    const res = await SELF.fetch('https://example.com/api/purchases/RWL-2026-992015/read-access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assetId: TEST_ASSET_ID }),
    });
    expect(res.status).toBe(200);
    const body = await res.json<any>();
    expect(body.success).toBe(true);
  });

  it('a future-expiring delivery is still fully readable end-to-end via the real route', async () => {
    const id = await seedVerifiedPurchase('RWL-2026-992016');
    await insertDelivery(id, TEST_ASSET_ID, { accessExpiresAt: FUTURE });

    const res = await SELF.fetch('https://example.com/api/purchases/RWL-2026-992016/read-access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assetId: TEST_ASSET_ID }),
    });
    expect(res.status).toBe(200);
  });
});

/** A purchase the way a real one looks since October 2026: it has an owner AND an emailed-link token. */
async function seedOwnedPurchase(reference: string, email: string, delivery: Parameters<typeof insertDelivery>[2]) {
  const { customerId } = await findOrCreateCustomer(env as any, email, false);
  const session = await createSession(env as any, customerId, { ip: null, userAgent: null });
  const id = await seedVerifiedPurchase(reference);
  await env.DB.prepare('UPDATE purchase_sessions SET customer_id = ?, access_token = ? WHERE id = ?').bind(customerId, `link-${reference}`, id).run();
  await insertDelivery(id, TEST_ASSET_ID, delivery);
  return { id, cookie: `customer_session=${session.sessionToken}` };
}

function ask(reference: string, action: 'read-access' | 'downloads', headers: Record<string, string> = {}, extra: Record<string, unknown> = {}) {
  return SELF.fetch(`https://example.com/api/purchases/${reference}/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ assetId: TEST_ASSET_ID, ...extra }),
  });
}

describe('Case 11 — the owner, signed in, opening a real purchase from the Library', () => {
  it('can read and download without the emailed-link token', async () => {
    const { cookie } = await seedOwnedPurchase('RWL-2026-992020', 'owner20@example.com', { accessExpiresAt: FUTURE });
    expect((await ask('RWL-2026-992020', 'read-access', { Cookie: cookie })).status).toBe(200);
    expect((await ask('RWL-2026-992020', 'downloads', { Cookie: cookie })).status).toBe(200);
  });

  it('can still read after the download window has passed, and the link it gets really opens', async () => {
    const { cookie } = await seedOwnedPurchase('RWL-2026-992021', 'owner21@example.com', { accessExpiresAt: PAST });
    const res = await ask('RWL-2026-992021', 'read-access', { Cookie: cookie });
    expect(res.status).toBe(200);
    const { data } = await res.json<any>();
    const file = await env.DB.prepare('SELECT m.storage_key FROM media_assets m JOIN product_files f ON f.media_id = m.id WHERE f.asset_id = ?')
      .bind(TEST_ASSET_ID)
      .first<{ storage_key: string }>();
    await env.STORAGE.put(file!.storage_key, 'the book');
    const opened = await SELF.fetch(`https://example.com${data.readUrl}`);
    expect(opened.status).toBe(200);
    expect(await opened.text()).toBe('the book');
  });

  it('cannot download once the window has passed', async () => {
    const { cookie } = await seedOwnedPurchase('RWL-2026-992022', 'owner22@example.com', { accessExpiresAt: PAST });
    expect((await ask('RWL-2026-992022', 'downloads', { Cookie: cookie })).status).toBe(403);
  });

  it('can read but not download once every download is used', async () => {
    const { id, cookie } = await seedOwnedPurchase('RWL-2026-992023', 'owner23@example.com', { accessExpiresAt: FUTURE });
    await env.DB.prepare('UPDATE deliveries SET downloads_used = max_downloads WHERE purchase_session_id = ?').bind(id).run();
    expect((await ask('RWL-2026-992023', 'downloads', { Cookie: cookie })).status).toBe(403);
    expect((await ask('RWL-2026-992023', 'read-access', { Cookie: cookie })).status).toBe(200);
  });

  it('cannot read a revoked book', async () => {
    const { cookie } = await seedOwnedPurchase('RWL-2026-992024', 'owner24@example.com', { status: 'revoked' });
    expect((await ask('RWL-2026-992024', 'read-access', { Cookie: cookie })).status).toBe(403);
  });
});

describe('Case 12 — everyone else is still refused', () => {
  it('a guest with no token, a guest with a wrong token, and another signed-in customer', async () => {
    await seedOwnedPurchase('RWL-2026-992030', 'owner30@example.com', { accessExpiresAt: FUTURE });
    const other = await seedOwnedPurchase('RWL-2026-992031', 'other31@example.com', { accessExpiresAt: FUTURE });
    for (const action of ['read-access', 'downloads'] as const) {
      expect((await ask('RWL-2026-992030', action)).status).toBe(403);
      expect((await ask('RWL-2026-992030', action, {}, { accessToken: 'wrong' })).status).toBe(403);
      expect((await ask('RWL-2026-992030', action, { Cookie: other.cookie })).status).toBe(403);
    }
  });

  it('a guest with the right token can read inside the window, and not after it', async () => {
    const { id } = await seedOwnedPurchase('RWL-2026-992032', 'owner32@example.com', { accessExpiresAt: FUTURE });
    expect((await ask('RWL-2026-992032', 'read-access', {}, { accessToken: 'link-RWL-2026-992032' })).status).toBe(200);
    await env.DB.prepare('UPDATE deliveries SET access_expires_at = ? WHERE purchase_session_id = ?').bind(PAST, id).run();
    expect((await ask('RWL-2026-992032', 'read-access', {}, { accessToken: 'link-RWL-2026-992032' })).status).toBe(403);
  });
});

describe('Case 13 - one download per file, with an hour to repeat a broken one', () => {
  async function seedOneDownload(n: number): Promise<{ id: number; ref: string; cookie: string }> {
    const ref = `RWL-2026-99210${n}`;
    const { id, cookie } = await seedOwnedPurchase(ref, `once${n}@example.com`, {});
    await env.DB.prepare('UPDATE deliveries SET max_downloads = 1 WHERE purchase_session_id = ?').bind(id).run();
    const file = await env.DB.prepare('SELECT m.storage_key FROM media_assets m JOIN product_files f ON f.media_id = m.id WHERE f.asset_id = ?')
      .bind(TEST_ASSET_ID)
      .first<{ storage_key: string }>();
    await env.STORAGE.put(file!.storage_key, 'the book');
    return { id, ref, cookie };
  }

  /** The whole journey: ask for a link, then open it. Returns the status of the step that decided. */
  async function download(ref: string, cookie: string): Promise<number> {
    const asked = await ask(ref, 'downloads', { Cookie: cookie, 'CF-Connecting-IP': `198.51.100.${ref.slice(-1)}` });
    if (asked.status !== 200) return asked.status;
    const { data } = await asked.json<any>();
    const opened = await SELF.fetch(new URL(data.downloadUrl, 'https://example.com').toString(), { headers: { 'CF-Connecting-IP': `198.51.100.${ref.slice(-1)}` } });
    await opened.arrayBuffer();
    return opened.status;
  }

  const row = (id: number) =>
    env.DB.prepare('SELECT downloads_used AS used, last_download_at AS lastAt FROM deliveries WHERE purchase_session_id = ?').bind(id).first<{ used: number; lastAt: string }>();

  async function moveBack(id: number, minutes: number): Promise<void> {
    await env.DB.prepare(`UPDATE deliveries SET last_download_at = datetime(last_download_at, ?) WHERE purchase_session_id = ?`).bind(`-${minutes} minutes`, id).run();
    await env.DB.prepare(`UPDATE download_tokens SET used_at = strftime('%Y-%m-%dT%H:%M:%fZ', used_at, ?) WHERE used_at IS NOT NULL`).bind(`-${minutes} minutes`).run();
  }

  it('repeats inside the hour are free, and the hour still runs from the first download', async () => {
    const { id, ref, cookie } = await seedOneDownload(1);
    expect(await download(ref, cookie)).toBe(200);
    await moveBack(id, 30);
    const first = await row(id);
    expect(await download(ref, cookie)).toBe(200);
    expect(await row(id)).toEqual(first);
    expect(first!.used).toBe(1);
  });

  it('is refused once the hour is over, while reading still works', async () => {
    const { id, ref, cookie } = await seedOneDownload(2);
    expect(await download(ref, cookie)).toBe(200);
    await moveBack(id, 61);
    expect(await download(ref, cookie)).toBe(403);
    expect((await ask(ref, 'read-access', { Cookie: cookie, 'CF-Connecting-IP': `198.51.100.${ref.slice(-1)}` })).status).toBe(200);
  });

  it('allows three repeats and no more', async () => {
    const { id, ref, cookie } = await seedOneDownload(3);
    const results: number[] = [];
    for (let i = 0; i < 6; i++) results.push(await download(ref, cookie));
    expect(results).toEqual([200, 200, 200, 200, 403, 403]);
    expect((await row(id))!.used).toBe(1);
  });

  it('links collected in advance cannot get round the limit', async () => {
    const { id, ref, cookie } = await seedOneDownload(4);
    const links: string[] = [];
    for (let i = 0; i < 6; i++) links.push((await (await ask(ref, 'downloads', { Cookie: cookie, 'CF-Connecting-IP': `198.51.100.${ref.slice(-1)}` })).json<any>()).data.downloadUrl);
    const opened = await Promise.all(links.map(async (l) => { const r = await SELF.fetch(new URL(l, 'https://example.com').toString(), { headers: { 'CF-Connecting-IP': '198.51.100.4' } }); await r.arrayBuffer(); return r.status; }));
    // Opened all at once, later links may be refused early; never more than four files go out.
    const served = opened.filter((s) => s === 200).length;
    expect(served).toBeGreaterThanOrEqual(1);
    expect(served).toBeLessThanOrEqual(4);
    expect((await row(id))!.used).toBe(1);
  });

  it('a revoked order gets no repeat', async () => {
    const { id, ref, cookie } = await seedOneDownload(5);
    expect(await download(ref, cookie)).toBe(200);
    await env.DB.prepare(`UPDATE deliveries SET status = 'revoked' WHERE purchase_session_id = ?`).bind(id).run();
    expect(await download(ref, cookie)).toBe(403);
  });

  it('the Library is told until when a repeat is open, and reading never opens one', async () => {
    const { id, ref, cookie } = await seedOneDownload(6);
    await ask(ref, 'read-access', { Cookie: cookie, 'CF-Connecting-IP': `198.51.100.${ref.slice(-1)}` });
    expect((await resolveAssetsWithDeliveryInfo(env as any, id, TEST_PRODUCT_SLUG))[0]!.downloadRetryUntil).toBeNull();
    await download(ref, cookie);
    const until = (await resolveAssetsWithDeliveryInfo(env as any, id, TEST_PRODUCT_SLUG))[0]!.downloadRetryUntil!;
    expect(new Date(until).getTime() - Date.now()).toBeGreaterThan(58 * 60_000);
    expect(new Date(until).getTime() - Date.now()).toBeLessThanOrEqual(60 * 60_000);
  });
});

