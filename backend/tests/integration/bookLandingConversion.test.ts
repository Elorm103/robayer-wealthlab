/**
 * Landing-page conversion pass (Facebook ad launch) — GET /books/:slug/.
 *
 * Covers what the book page now renders for a phone visitor arriving
 * from a paid ad: the email field before the Buy button, no visible
 * "Tags:" line, a Mobile Money payment note, the cover thumbnail, the
 * book-page-only stylesheet and script, the fixed Buy bar, and the
 * free-alternative links left out for paid visits only (organic
 * visitors and crawlers still get them).
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { SELF, env } from 'cloudflare:test';
import { isPaidAdVisit, orderReviewsForDisplay } from '../../routes/books';

const SLUG = 'understanding-the-ghana-stock-exchange';

const DESCRIPTION = [
  '<p>The Ghana Stock Exchange has existed since 1990.</p>',
  "<h2>What you'll learn</h2><ul><li>What a share is</li></ul>",
  '<h2>Related Resources</h2><p>Read our free <a href="/blog/gse/">companion article</a>.</p>',
].join('');

async function cleanup(): Promise<void> {
  // Same dependency order as financialLiteracyBundle.test.ts's cleanupAll().
  await env.DB.exec('DELETE FROM product_reviews');
  await env.DB.exec('DELETE FROM deliveries');
  await env.DB.exec('DELETE FROM purchase_sessions');
  await env.DB.exec('DELETE FROM bundle_items');
  await env.DB.exec('DELETE FROM product_files');
  await env.DB.exec('DELETE FROM products');
  await env.DB.exec('DELETE FROM media_assets');
}

async function seedGseBook(withCover: boolean): Promise<void> {
  let coverId: number | null = null;
  if (withCover) {
    const media = await env.DB.prepare(
      `INSERT INTO media_assets (filename, original_filename, mime_type, size_bytes, content_hash, storage_key, public_url, media_type, folder, status)
       VALUES ('gse-cover.png', 'gse-cover.png', 'image/png', 2048, 'cafebabe', 'media/images/gse-cover.png', '/api/media/file/media/images/gse-cover.png', 'image', 'books', 'ready')`
    ).run();
    coverId = Number(media.meta.last_row_id);
  }
  await env.DB.prepare(
    `INSERT INTO products (product_id, slug, title, subtitle, description, tags, topic, product_type, status, price_pesewas, sale_price_pesewas, sale_enabled, currency, pricing_model, tax_behavior, language, cover_media_id)
     VALUES (?, ?, 'Understanding the Ghana Stock Exchange', 'A Beginner''s Guide', ?, 'ghana stock exchange, GSE, shares', 'investing', 'ebook', 'active', 8000, 4999, 1, 'GHS', 'one-time', 'inclusive', 'en', ?)`
  )
    .bind(`prod-${SLUG}`, SLUG, DESCRIPTION, coverId)
    .run();
}

async function getPage(query = ''): Promise<string> {
  const res = await SELF.fetch(`https://example.com/books/${SLUG}/${query}`);
  expect(res.status).toBe(200);
  return res.text();
}

beforeEach(cleanup);

describe('GET /books/:slug/ — landing-page conversion pass', () => {
  it('renders the email field before the hero Buy button, then the Mobile Money payment note', async () => {
    await seedGseBook(true);
    const html = await getPage();
    const buyBox = html.slice(html.indexOf('id="buy"'));
    const emailAt = buyBox.indexOf('id="purchase-email"');
    const buyAt = buyBox.indexOf('data-buy-button');
    const noteAt = buyBox.indexOf('Pay with Mobile Money or card');
    expect(emailAt).toBeGreaterThan(-1);
    expect(buyAt).toBeGreaterThan(emailAt);
    expect(noteAt).toBeGreaterThan(buyAt);
    // Still exactly one of each page-singleton field buy-button.js reads.
    expect(html.match(/id="purchase-email"/g)).toHaveLength(1);
    expect(html.match(/id="purchase-coupon-code"/g)).toHaveLength(1);
    expect(html.match(/id="purchase-marketing-optin"/g)).toHaveLength(1);
  });

  it('no longer shows the internal "Tags:" line', async () => {
    await seedGseBook(true);
    const html = await getPage();
    expect(html).not.toContain('Tags: ');
  });

  it('shows a cover thumbnail beside the title only when a real cover exists', async () => {
    await seedGseBook(true);
    const withCover = await getPage();
    expect(withCover).toContain('class="book-hero__thumb" src="/api/media/file/media/images/gse-cover.png"');
    expect(withCover).toContain('book-hero__title-row--with-thumb');

    await cleanup();
    await seedGseBook(false);
    const withoutCover = await getPage();
    expect(withoutCover).not.toContain('book-hero__thumb');
    expect(withoutCover).not.toContain('book-hero__title-row--with-thumb');
  });

  it('loads the book-page-only stylesheet and script with content-hash versions', async () => {
    await seedGseBook(true);
    const html = await getPage();
    expect(html).toMatch(/<link rel="stylesheet" href="\/css\/book-page\.css\?v=[0-9a-f]{10}">/);
    expect(html).toMatch(/<script src="\/js\/components\/book-landing\.js\?v=[0-9a-f]{10}"><\/script>/);
    expect(html).not.toContain('?v=0000000000');
  });

  it('renders the mobile Buy bar as a sales-only element that is not a second checkout trigger', async () => {
    await seedGseBook(true);
    const html = await getPage();
    const bar = html.slice(html.indexOf('data-buy-bar'), html.indexOf('</div>', html.indexOf('data-buy-bar-action')));
    expect(html).toMatch(/<div class="buy-bar" data-sales-mode data-buy-bar aria-hidden="true">/);
    expect(bar).toContain('GH₵49.99');
    expect(bar).toContain('data-buy-bar-action');
    expect(bar).not.toContain('data-buy-button');
  });

  it('keeps the free-overview and Related Resources links for organic visitors', async () => {
    await seedGseBook(true);
    const html = await getPage();
    expect(html).toContain('Want the free overview first?');
    expect(html).toContain('Related Resources');
  });

  it('leaves both free-alternative sections out for a Facebook ad click (fbclid)', async () => {
    await seedGseBook(true);
    const html = await getPage('?fbclid=IwAR0abc123');
    expect(html).not.toContain('Want the free overview first?');
    expect(html).not.toContain('Related Resources');
    // The rest of the description still renders.
    expect(html).toContain('What a share is');
  });

  it('leaves them out for a hand-tagged paid campaign too', async () => {
    await seedGseBook(true);
    const html = await getPage('?utm_source=facebook&utm_medium=paid_social&utm_campaign=gse');
    expect(html).not.toContain('Want the free overview first?');
  });
});

describe('isPaidAdVisit', () => {
  const visit = (q: string) => isPaidAdVisit(new URL(`https://robayerwealthlab.com/books/x/${q}`));

  it('is true for ad click ids and paid utm_medium values', () => {
    expect(visit('?fbclid=abc')).toBe(true);
    expect(visit('?gclid=abc')).toBe(true);
    expect(visit('?utm_medium=paid_social')).toBe(true);
    expect(visit('?utm_medium=CPC')).toBe(true);
  });

  it('is false for organic, email, referral and empty visits', () => {
    expect(visit('')).toBe(false);
    expect(visit('?utm_source=newsletter&utm_medium=email')).toBe(false);
    expect(visit('?utm_medium=organic_social')).toBe(false);
    expect(visit('?ref=AFF123')).toBe(false);
    expect(visit('?fbclid=')).toBe(false);
  });
});

describe('orderReviewsForDisplay', () => {
  const review = (id: number, rating: number, body: string, createdAt: string) => ({ id, rating, body, createdAt });

  it('puts higher ratings first, then the most detailed review, then the newest', () => {
    const ordered = orderReviewsForDisplay([
      review(3, 5, 'Short but sweet.', '2026-09-10 10:00:00'),
      review(2, 5, 'A much longer, detailed review about buying my first MTN shares.', '2026-09-05 10:00:00'),
      review(1, 4, 'An even longer four-star review that still ranks below every five-star review shown.', '2026-08-19 10:00:00'),
      review(4, 5, 'Short but sweet.', '2026-09-12 10:00:00'),
    ]);
    expect(ordered.map((r) => r.id)).toEqual([2, 4, 3, 1]);
  });

  it('returns a sorted copy and leaves the input untouched', () => {
    const input = [review(1, 4, 'b', '2026-01-01'), review(2, 5, 'a', '2026-01-02')];
    const ordered = orderReviewsForDisplay(input);
    expect(ordered.map((r) => r.id)).toEqual([2, 1]);
    expect(input.map((r) => r.id)).toEqual([1, 2]);
  });
});
