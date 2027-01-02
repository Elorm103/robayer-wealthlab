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
import { isPaidAdVisit, orderReviewsForDisplay, featuredReviewQuote, renderPaymentHelp } from '../../routes/books';
import { findOrCreateCustomer } from '../../services/customer/identityService';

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

  it('states a download limit before anyone pays, and says nothing when there is none', async () => {
    await seedGseBook(false);
    expect(await getPage()).not.toContain('per file');
    await env.DB.prepare('UPDATE products SET max_downloads = 1 WHERE slug = ?').bind(SLUG).run();
    expect(await getPage()).toContain('One download per file. Read online in My Library at any time.');
    await env.DB.prepare('UPDATE products SET max_downloads = 2, download_expires_days = 7 WHERE slug = ?').bind(SLUG).run();
    expect(await getPage()).toContain('2 downloads per file, within 7 days. Read online');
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

const REAL_REVIEW =
  "This book didn’t just teach me about the Ghana Stock Exchange, it helped me actually start investing. Wow! " +
  'And I did. I bought my first 30 MTN Ghana shares and 10 GCB shares🔥🔥 That was the biggest thing for me.';

async function seedReview(body: string, status: 'approved' | 'pending', rating = 5): Promise<void> {
  const reference = `RWL-2026-${Math.floor(Math.random() * 900000 + 100000)}`;
  const { customerId } = await findOrCreateCustomer(env as any, `reader-${reference}@example.com`, false);
  const purchase = await env.DB.prepare(
    `INSERT INTO purchase_sessions (purchase_reference, product_slug, product_id, product_title, amount_pesewas, currency, status, expires_at, customer_id)
     VALUES (?, ?, ?, 'Understanding the Ghana Stock Exchange', 4999, 'GHS', 'verified', datetime('now', '+30 minutes'), ?)`
  )
    .bind(reference, SLUG, `prod-${SLUG}`, customerId)
    .run();
  const product = await env.DB.prepare('SELECT id FROM products WHERE slug = ?').bind(SLUG).first<{ id: number }>();
  await env.DB.prepare(
    'INSERT INTO product_reviews (product_id, customer_id, purchase_session_id, rating, body, status) VALUES (?, ?, ?, ?, ?, ?)'
  )
    .bind(product!.id, customerId, Number(purchase.meta.last_row_id), rating, body, status)
    .run();
}

function heroSection(html: string): string {
  return html.slice(html.indexOf('book-hero'), html.indexOf('about-heading'));
}

describe('GET /books/:slug/ — reader quote and free course under the buy box', () => {
  it('shows the featured quote from an approved review right after the buy box', async () => {
    await seedGseBook(true);
    await seedReview(REAL_REVIEW, 'approved');
    const hero = heroSection(await getPage());
    const quoteAt = hero.indexOf('book-hero__quote');
    expect(quoteAt).toBeGreaterThan(hero.indexOf('data-buy-button'));
    expect(hero).toContain('It helped me actually start investing … I bought my first 30 MTN Ghana shares and 10 GCB shares.');
    expect(hero).toContain('Verified buyer');
    expect(hero).toContain('href="#reviews"');
  });

  it('shows no quote when the only matching review is not approved', async () => {
    await seedGseBook(true);
    await seedReview(REAL_REVIEW, 'pending');
    expect(heroSection(await getPage())).not.toContain('book-hero__quote');
  });

  it('shows no quote when no approved review contains the quoted words', async () => {
    await seedGseBook(true);
    await seedReview('Clear, practical and Ghana-specific. Highly recommended.', 'approved');
    expect(heroSection(await getPage())).not.toContain('book-hero__quote');
  });

  it('offers the free course link to organic and paid visitors alike', async () => {
    await seedGseBook(true);
    for (const query of ['', '?fbclid=IwAR0abc123']) {
      const hero = heroSection(await getPage(query));
      expect(hero).toContain('<a href="/gse-course/">Start the free 5-day GSE course</a>');
      expect(hero.indexOf('/gse-course/')).toBeGreaterThan(hero.indexOf('data-buy-button'));
    }
  });

  it('keeps the quote and course link inside the sales-only block', async () => {
    await seedGseBook(true);
    await seedReview(REAL_REVIEW, 'approved');
    const hero = heroSection(await getPage());
    const salesBlockAt = hero.lastIndexOf('<div data-sales-mode>', hero.indexOf('book-hero__quote'));
    const salesBlockEnd = hero.indexOf('</div>', hero.indexOf('book-hero__course'));
    expect(salesBlockAt).toBeGreaterThan(hero.indexOf('data-buy-button'));
    expect(hero.slice(salesBlockAt, salesBlockEnd)).toContain('book-hero__course');
  });
});

describe('featuredReviewQuote', () => {
  it('joins the verbatim fragments with an ellipsis and capitalises the first letter', () => {
    expect(featuredReviewQuote(SLUG, [{ rating: 5, body: REAL_REVIEW }])).toBe(
      'It helped me actually start investing … I bought my first 30 MTN Ghana shares and 10 GCB shares.'
    );
  });

  it('needs every fragment in the same review, rated 4 or 5', () => {
    expect(
      featuredReviewQuote(SLUG, [
        { rating: 5, body: 'it helped me actually start investing' },
        { rating: 5, body: 'I bought my first 30 MTN Ghana shares and 10 GCB shares' },
      ])
    ).toBeNull();
    expect(featuredReviewQuote(SLUG, [{ rating: 3, body: REAL_REVIEW }])).toBeNull();
  });

  it('returns null for a book with no featured quote', () => {
    expect(featuredReviewQuote('treasury-bills-made-simple', [{ rating: 5, body: REAL_REVIEW }])).toBeNull();
  });
});

describe('GET /books/:slug/ — payment help line in the buy box', () => {
  it('shows WhatsApp and email help right after the payment note, inside the buy box', async () => {
    await seedGseBook(true);
    const html = await getPage();
    const buyBox = html.slice(html.indexOf('id="buy"'), html.indexOf('</div>', html.indexOf('buy-box__help')));
    const noteAt = buyBox.indexOf('Pay with Mobile Money or card');
    const helpAt = buyBox.indexOf('buy-box__help');
    expect(noteAt).toBeGreaterThan(-1);
    expect(helpAt).toBeGreaterThan(noteAt);
    expect(buyBox).toContain('Trouble paying?');
    expect(buyBox).toContain('href="https://wa.me/233537806352?text=Hi%2C%20I&#39;m%20having%20trouble%20paying%20for%20Understanding%20the%20Ghana%20Stock%20Exchange.');
    expect(buyBox).toContain('href="mailto:hello@robayerwealthlab.com?subject=Payment%20help%3A%20Understanding%20the%20Ghana%20Stock%20Exchange"');
  });

  it('is shown to ad visitors too', async () => {
    await seedGseBook(true);
    expect(await getPage('?fbclid=IwAR0abc123')).toContain('buy-box__help');
  });
});

describe('renderPaymentHelp', () => {
  it('URL-encodes and HTML-escapes the title in both links', () => {
    const html = renderPaymentHelp('Cedis & "Shares" <Guide>');
    expect(html).not.toContain('<Guide>');
    expect(html).toContain('subject=Payment%20help%3A%20Cedis%20%26%20%22Shares%22%20%3CGuide%3E');
    expect(html).toContain('target="_blank" rel="noopener noreferrer"');
  });
});
