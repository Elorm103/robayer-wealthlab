/**
 * Unit tests: the post-purchase "next book" suggestion -
 * fulfilmentService.ts's getFulfilmentStatus()'s nextBook field, against
 * a real D1 instance seeded like financialLiteracyBundleUpsell.test.ts.
 *
 * The suggestion replaces the disabled full-bundle offer with one
 * related book at its own live price, and must never be shown to a
 * buyer who already owns that book, directly or through a bundle.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { env } from 'cloudflare:test';
import { getFulfilmentStatus } from '../../services/fulfilmentService';
import { setBundleItems } from '../../services/productService';
import { createLogger } from '../../utils/logger';

const logger = createLogger('test-request-id', 'test');

const SMALL_CEDIS = 'starting-to-invest-with-gh100';
const GSE = 'understanding-the-ghana-stock-exchange';
const TBILLS = 'treasury-bills-made-simple';
const REMOTE_WORK = 'checked-not-copied';
const BUNDLE = 'financial-literacy-bundle';

async function cleanupAll(): Promise<void> {
  await env.DB.exec('DELETE FROM deliveries');
  await env.DB.exec('DELETE FROM purchase_sessions');
  await env.DB.exec('DELETE FROM bundle_items');
  await env.DB.exec('DELETE FROM product_files');
  await env.DB.exec('DELETE FROM media_assets');
  await env.DB.exec('DELETE FROM products');
  await env.DB.exec('DELETE FROM admin_users');
}

async function seedBook(
  slug: string,
  title: string,
  pricePesewas: number,
  opts: { salePesewas?: number; status?: 'active' | 'draft' } = {}
): Promise<number> {
  const insert = await env.DB.prepare(
    `INSERT INTO products (product_id, slug, title, topic, product_type, status, price_pesewas, sale_price_pesewas, sale_enabled, currency, pricing_model, tax_behavior, language)
     VALUES (?, ?, ?, 'investing', 'ebook', ?, ?, ?, ?, 'GHS', 'one-time', 'inclusive', 'en')`
  )
    .bind(`prod-${slug}`, slug, title, opts.status ?? 'active', pricePesewas, opts.salePesewas ?? null, opts.salePesewas ? 1 : 0)
    .run();
  const productId = Number(insert.meta.last_row_id);
  const media = await env.DB.prepare(
    `INSERT INTO media_assets (filename, original_filename, mime_type, size_bytes, content_hash, storage_key, public_url, media_type, folder, status)
     VALUES (?, ?, 'application/pdf', 1024, 'deadbeef', ?, ?, 'document', 'books', 'ready')`
  )
    .bind(`${slug}.pdf`, `${slug}.pdf`, `ebooks/${slug}.pdf`, `https://example.com/${slug}.pdf`)
    .run();
  await env.DB.prepare(
    `INSERT INTO product_files (product_id, asset_id, media_id, display_name, file_type, status) VALUES (?, ?, ?, ?, 'PDF', 'published')`
  )
    .bind(productId, `asset-${slug}-v1`, Number(media.meta.last_row_id), `${title} (PDF)`)
    .run();
  return productId;
}

async function seedBundle(itemIds: number[]): Promise<void> {
  const admin = await env.DB.prepare(`INSERT INTO admin_users (email, password_hash, role, is_active) VALUES (?, 'x:1:x', 'super_admin', 1)`)
    .bind(`admin-${Math.random().toString(36).slice(2)}@example.com`)
    .run();
  const bundle = await env.DB.prepare(
    `INSERT INTO products (product_id, slug, title, topic, product_type, status, price_pesewas, currency, pricing_model, tax_behavior, language, is_bundle)
     VALUES (?, ?, 'Robayer WealthLab Financial Literacy Bundle', 'investing', 'ebook', 'active', 13997, 'GHS', 'one-time', 'inclusive', 'en', 1)`
  )
    .bind(`prod-${BUNDLE}`, BUNDLE)
    .run();
  await setBundleItems(env as any, logger, Number(admin.meta.last_row_id), Number(bundle.meta.last_row_id), itemIds.map((itemProductId) => ({ itemProductId })));
}

async function purchase(email: string, slug: string, reference: string, status: 'verified' | 'pending' = 'verified'): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO purchase_sessions (purchase_reference, product_slug, product_id, product_title, amount_pesewas, currency, status, customer_email, verified_at, expires_at)
     VALUES (?, ?, ?, 'A book', 4999, 'GHS', ?, ?, datetime('now'), datetime('now', '+30 minutes'))`
  )
    .bind(reference, slug, `prod-${slug}`, status, email)
    .run();
}

async function seedCatalog(opts: { tbillsStatus?: 'active' | 'draft' } = {}): Promise<Record<string, number>> {
  return {
    [SMALL_CEDIS]: await seedBook(SMALL_CEDIS, 'Small Cedis, Big Wealth', 6000, { salePesewas: 3999 }),
    [GSE]: await seedBook(GSE, 'Understanding the Ghana Stock Exchange', 8000, { salePesewas: 4999 }),
    [TBILLS]: await seedBook(TBILLS, 'Treasury Bills Made Simple', 5000, { salePesewas: 3999, status: opts.tbillsStatus }),
    [REMOTE_WORK]: await seedBook(REMOTE_WORK, 'CHECKED, NOT COPIED', 8000),
  };
}

describe('getFulfilmentStatus — nextBook suggestion', () => {
  beforeEach(cleanupAll);

  it('suggests Treasury Bills Made Simple after a GSE purchase, at its live sale price with the regular price', async () => {
    await seedCatalog();
    await purchase('new-buyer@example.com', GSE, 'RWL-2026-910001');

    const status = await getFulfilmentStatus(env as any, 'RWL-2026-910001');
    expect(status?.nextBook).toEqual({
      slug: TBILLS,
      title: 'Treasury Bills Made Simple',
      pitch: expect.stringContaining('Treasury Bills'),
      priceDisplay: 'GH₵39.99',
      regularPriceDisplay: 'GH₵50.00',
    });
  });

  it('suggests the GSE guide after a Treasury Bills purchase', async () => {
    await seedCatalog();
    await purchase('tb-buyer@example.com', TBILLS, 'RWL-2026-910002');

    const status = await getFulfilmentStatus(env as any, 'RWL-2026-910002');
    expect(status?.nextBook?.slug).toBe(GSE);
    expect(status?.nextBook?.priceDisplay).toBe('GH₵49.99');
  });

  it('suggests nothing to a buyer who already owns the suggested book', async () => {
    await seedCatalog();
    await purchase('owner@example.com', TBILLS, 'RWL-2026-910003');
    await purchase('owner@example.com', GSE, 'RWL-2026-910004');

    const status = await getFulfilmentStatus(env as any, 'RWL-2026-910004');
    expect(status?.nextBook).toBeNull();
  });

  it('suggests nothing to a buyer who owns the suggested book through the bundle', async () => {
    const ids = await seedCatalog();
    await seedBundle([ids[SMALL_CEDIS], ids[GSE], ids[TBILLS]]);
    await purchase('bundle-owner@example.com', BUNDLE, 'RWL-2026-910005');
    await purchase('bundle-owner@example.com', GSE, 'RWL-2026-910006');

    const status = await getFulfilmentStatus(env as any, 'RWL-2026-910006');
    expect(status?.nextBook).toBeNull();
  });

  it('still suggests the book when an earlier checkout for it was never paid', async () => {
    await seedCatalog();
    await purchase('abandoner@example.com', TBILLS, 'RWL-2026-910007', 'pending');
    await purchase('abandoner@example.com', GSE, 'RWL-2026-910008');

    const status = await getFulfilmentStatus(env as any, 'RWL-2026-910008');
    expect(status?.nextBook?.slug).toBe(TBILLS);
  });

  it('suggests nothing when the suggested book is not on sale to the public', async () => {
    await seedCatalog({ tbillsStatus: 'draft' });
    await purchase('buyer@example.com', GSE, 'RWL-2026-910009');

    const status = await getFulfilmentStatus(env as any, 'RWL-2026-910009');
    expect(status?.nextBook).toBeNull();
  });

  it('suggests nothing after a book with no pairing', async () => {
    await seedCatalog();
    await purchase('remote@example.com', REMOTE_WORK, 'RWL-2026-910010');

    const status = await getFulfilmentStatus(env as any, 'RWL-2026-910010');
    expect(status?.nextBook).toBeNull();
  });

  it('suggests nothing while the purchase is still being confirmed', async () => {
    await seedCatalog();
    await purchase('waiting@example.com', GSE, 'RWL-2026-910011', 'pending');

    const status = await getFulfilmentStatus(env as any, 'RWL-2026-910011');
    expect(status?.status).toBe('processing');
    expect(status?.nextBook).toBeNull();
  });

  it('keeps the full-bundle offer switched off', async () => {
    const ids = await seedCatalog();
    await seedBundle([ids[SMALL_CEDIS], ids[GSE], ids[TBILLS]]);
    await purchase('first-time@example.com', GSE, 'RWL-2026-910012');

    const status = await getFulfilmentStatus(env as any, 'RWL-2026-910012');
    expect(status?.bundleUpsell).toBeNull();
    expect(status?.nextBook?.slug).toBe(TBILLS);
  });
});
