/**
 * Regression tests for the December 2026 site audit: text on the site
 * that had gone stale because it was typed by hand, and the book page's
 * lookups being read together instead of one after another.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SELF, env } from 'cloudflare:test';

const get = async (path: string) => {
  const res = await SELF.fetch(`https://robayerwealthlab.com${path}`);
  return { status: res.status, html: await res.text() };
};

describe('hand-typed text that goes stale', () => {
  it('states no price in the home page launch spotlight, because the price changes with every sale', async () => {
    const { html } = await get('/');
    const spotlight = html.slice(html.indexOf('launch-spotlight-heading'), html.indexOf('</section>', html.indexOf('launch-spotlight-heading')));
    expect(spotlight).toContain('/books/checked-not-copied/');
    expect(spotlight).not.toMatch(/GH₵\s?\d/);
  });

  it('links to the live Treasury Bills calculator from /resources/ instead of calling it coming soon', async () => {
    const { html } = await get('/resources/');
    const start = html.indexOf('data-title="Treasury Bills Calculator"');
    const card = html.slice(start, html.indexOf('</div>', start));
    expect(card).toContain('href="/calculators/treasury-bills/"');
    expect(card).not.toContain('Coming soon');
    expect(html).not.toContain('When will the calculators be ready?');
  });
});

describe('GET /books/:slug/ with its lookups read together', () => {
  const BOOK = 'audit-test-book';
  const BUNDLE = 'financial-literacy-bundle';
  let originalBundleStatus: string | null = null;

  const insert = (slug: string, isBundle: number) =>
    env.DB.prepare(
      `INSERT INTO products (product_id, slug, title, topic, product_type, status, price_pesewas, currency, pricing_model, tax_behavior, language, featured, is_bundle)
       VALUES (?, ?, 'Audit Test', 'investing', 'ebook', 'active', 9000, 'GHS', 'one-time', 'inclusive', 'en', 0, ?)`
    )
      .bind(`prod-${slug}`, slug, isBundle)
      .run();

  beforeEach(async () => {
    await env.DB.prepare('DELETE FROM products WHERE slug = ?').bind(BOOK).run();
    await insert(BOOK, 0);
    const row = await env.DB.prepare('SELECT status FROM products WHERE slug = ?').bind(BUNDLE).first<{ status: string }>();
    originalBundleStatus = row?.status ?? null;
    if (originalBundleStatus === null) await insert(BUNDLE, 1);
    else await env.DB.prepare(`UPDATE products SET status = 'active' WHERE slug = ?`).bind(BUNDLE).run();
  });

  afterEach(async () => {
    await env.DB.prepare('DELETE FROM products WHERE slug = ?').bind(BOOK).run();
    if (originalBundleStatus === null) await env.DB.prepare('DELETE FROM products WHERE slug = ?').bind(BUNDLE).run();
    else await env.DB.prepare('UPDATE products SET status = ? WHERE slug = ?').bind(originalBundleStatus, BUNDLE).run();
  });

  it('offers the bundle on a single book, and hides the offer when the bundle is not published', async () => {
    const withBundle = await get(`/books/${BOOK}/`);
    expect(withBundle.status).toBe(200);
    expect(withBundle.html).toContain('data-bundle-cross-sell');
    expect(withBundle.html).toContain('id="reviews"');

    await env.DB.prepare(`UPDATE products SET status = 'draft' WHERE slug = ?`).bind(BUNDLE).run();
    const without = await get(`/books/${BOOK}/`);
    expect(without.status).toBe(200);
    expect(without.html).not.toContain('data-bundle-cross-sell');
  });

  it('never offers the bundle on its own page, and still returns 404 for an unknown book', async () => {
    const bundle = await get(`/books/${BUNDLE}/`);
    expect(bundle.status).toBe(200);
    expect(bundle.html).not.toContain('data-bundle-cross-sell');
    expect((await get('/books/no-such-book/')).status).toBe(404);
  });
});
