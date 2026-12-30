/**
 * The two editions of the Ghana Stock Exchange book: separate products
 * whose pages point at each other (services/bookEditions.ts).
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { SELF, env } from 'cloudflare:test';
import { findOrCreateCustomer } from '../../services/customer/identityService';
import { GSE_ORIGINAL_SLUG, GSE_SECOND_EDITION_SLUG, otherEditionSlug } from '../../services/bookEditions';

const REVIEW =
  'Wow, it helped me actually start investing. I had searched online several times about shares and investing in Ghana, but the information I found was scattered. This book was different. I bought my first 30 MTN Ghana shares and 10 GCB shares.';

async function cleanup(): Promise<void> {
  await env.DB.exec('DELETE FROM product_reviews');
  await env.DB.exec('DELETE FROM deliveries');
  await env.DB.exec('DELETE FROM purchase_sessions');
  await env.DB.exec('DELETE FROM bundle_items');
  await env.DB.exec('DELETE FROM product_files');
  await env.DB.exec('DELETE FROM products');
  await env.DB.exec('DELETE FROM media_assets');
}

async function seed(slug: string, title: string, price: number, opts: { sale?: number; status?: string; bundle?: number } = {}): Promise<number> {
  const row = await env.DB.prepare(
    `INSERT INTO products (product_id, slug, title, subtitle, description, topic, product_type, status, price_pesewas, sale_price_pesewas, sale_enabled, currency, pricing_model, tax_behavior, language, is_bundle)
     VALUES (?, ?, ?, 'Sub', '<p>About.</p>', 'investing', 'ebook', ?, ?, ?, ?, 'GHS', 'one-time', 'inclusive', 'en', ?)`
  )
    .bind(`prod-${slug}`, slug, title, opts.status ?? 'active', price, opts.sale ?? null, opts.sale ? 1 : 0, opts.bundle ?? 0)
    .run();
  return Number(row.meta.last_row_id);
}

async function page(slug: string): Promise<string> {
  const res = await SELF.fetch(`https://example.com/books/${slug}/`);
  expect(res.status).toBe(200);
  return res.text();
}

beforeEach(cleanup);

describe('two editions of the GSE book', () => {
  it('pairs only the two GSE editions', () => {
    expect(otherEditionSlug(GSE_ORIGINAL_SLUG)).toBe(GSE_SECOND_EDITION_SLUG);
    expect(otherEditionSlug(GSE_SECOND_EDITION_SLUG)).toBe(GSE_ORIGINAL_SLUG);
    expect(otherEditionSlug('treasury-bills-made-simple')).toBeNull();
  });

  it('shows the Second Edition at the top of the original page, before its own Buy box, and keeps prices out of the comparison', async () => {
    await seed(GSE_ORIGINAL_SLUG, 'Understanding the Ghana Stock Exchange', 8000, { sale: 4999 });
    await seed(GSE_SECOND_EDITION_SLUG, 'Understanding the Ghana Stock Exchange: Second Edition', 8000);
    const html = await page(GSE_ORIGINAL_SLUG);
    const callout = html.indexOf('data-new-edition-callout');
    expect(callout).toBeGreaterThan(-1);
    expect(callout).toBeLessThan(html.indexOf('id="buy"'));
    expect(html).toContain('>See the Second Edition</a>');
    const comparison = html.slice(html.indexOf('id="editions"'), html.indexOf('</section>', html.indexOf('id="editions"')));
    expect(comparison).toContain('Who paid dividends in 2026');
    expect(comparison).not.toContain('GH₵');
    // The original keeps its own checkout.
    expect(html).toContain(`data-product-slug="${GSE_ORIGINAL_SLUG}"`);
    expect(html).not.toContain(`data-product-slug="${GSE_SECOND_EDITION_SLUG}"`);
  });

  it('links the Second Edition back to the original and leaves out the bundle, which holds the original', async () => {
    await seed(GSE_ORIGINAL_SLUG, 'Understanding the Ghana Stock Exchange', 8000);
    await seed(GSE_SECOND_EDITION_SLUG, 'Understanding the Ghana Stock Exchange: Second Edition', 8000);
    await seed('financial-literacy-bundle', 'Bundle', 13997, { bundle: 1 });
    const second = await page(GSE_SECOND_EDITION_SLUG);
    expect(second).toContain('Updated 30 December 2026.');
    expect(second).toContain('id="editions"');
    expect(second).toContain(`href="/books/${GSE_ORIGINAL_SLUG}/"`);
    expect(second).not.toContain('data-new-edition-callout');
    expect(second).not.toContain('data-bundle-cross-sell');
    expect(second).not.toContain('Already own the original');
    // Its own closing Buy section, and no exit to the free article.
    expect(second.indexOf('id="cta-heading"')).toBeGreaterThan(-1);
    expect(second).not.toContain('Want the free overview first?');
    expect(await page(GSE_ORIGINAL_SLUG)).toContain('data-bundle-cross-sell');
  });

  it.each(['draft', 'archived', 'coming-soon'])('changes nothing on the original page while the Second Edition is %s', async (status) => {
    await seed(GSE_ORIGINAL_SLUG, 'Understanding the Ghana Stock Exchange', 8000);
    await seed(GSE_SECOND_EDITION_SLUG, 'Understanding the Ghana Stock Exchange: Second Edition', 8000, { status });
    const html = await page(GSE_ORIGINAL_SLUG);
    expect(html).not.toContain('data-new-edition-callout');
    expect(html).not.toContain('id="editions"');
  });

  it('labels a borrowed reader quote as being about the original, and claims no rating of its own', async () => {
    const id = await seed(GSE_ORIGINAL_SLUG, 'Understanding the Ghana Stock Exchange', 8000);
    await seed(GSE_SECOND_EDITION_SLUG, 'Understanding the Ghana Stock Exchange: Second Edition', 8000);
    const { customerId } = await findOrCreateCustomer(env as any, 'reader@example.com', false);
    const purchase = await env.DB.prepare(
      `INSERT INTO purchase_sessions (purchase_reference, product_slug, product_id, product_title, amount_pesewas, currency, status, expires_at, customer_id)
       VALUES ('ref-ed-1', ?, ?, 'GSE', 8000, 'GHS', 'verified', datetime('now', '+30 minutes'), ?)`
    )
      .bind(GSE_ORIGINAL_SLUG, `prod-${GSE_ORIGINAL_SLUG}`, customerId)
      .run();
    await env.DB.prepare(`INSERT INTO product_reviews (product_id, customer_id, purchase_session_id, rating, body, status) VALUES (?, ?, ?, 5, ?, 'approved')`)
      .bind(id, customerId, Number(purchase.meta.last_row_id), REVIEW)
      .run();
    const second = await page(GSE_SECOND_EDITION_SLUG);
    expect(second).toContain('Verified buyer of the original edition');
    expect(second).toContain('What readers said about the original edition');
    expect(second).not.toContain('No reviews yet');
    expect(second).not.toContain('AggregateRating');
    const original = await page(GSE_ORIGINAL_SLUG);
    expect(original).not.toContain('Verified buyer of the original edition');
    expect(original).not.toContain('What readers said about the original edition');
  });
});
