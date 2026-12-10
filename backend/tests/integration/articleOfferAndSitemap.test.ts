/**
 * Book offers inside articles (services/articleBookOffer.ts) and the live
 * sitemap (routes/sitemap.ts), through the real Worker routes.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { env, SELF } from 'cloudflare:test';
import { chooseOffer, insertInlineOffer } from '../../services/articleBookOffer';

const ORIGIN = 'https://robayerwealthlab.com';
const GSE = 'understanding-the-ghana-stock-exchange';

async function seedProduct(slug: string, status: string): Promise<void> {
  await env.DB.prepare(`DELETE FROM products WHERE slug = ?`).bind(slug).run();
  await env.DB.prepare(`INSERT INTO products (slug, product_id, title, status, price_pesewas, product_type, topic) VALUES (?, ?, 'Book & Guide', ?, 5000, 'ebook', 'investing')`)
    .bind(slug, `prod-${slug}`, status)
    .run();
}

async function seedPost(slug: string, status: string, body = '<p>Hello.</p>'): Promise<void> {
  await env.DB.prepare(`INSERT INTO blog_posts (slug, post_id, title, category, body, status, published_at) VALUES (?, ?, 'A title', 'investing', ?, ?, datetime('now'))`)
    .bind(slug, `post-${slug}`, body, status)
    .run();
}

describe('chooseOffer', () => {
  it.each([
    ['how-to-open-a-fixed-deposit-in-ghana', 'fixed-deposits-in-ghana'],
    ['treasury-bills-vs-fixed-deposits-ghana', GSE],
    ['how-to-calculate-treasury-bill-returns-ghana', GSE],
    ['opening-a-cds-account-ghana', GSE],
  ])('%s offers %s', (article, book) => {
    expect(chooseOffer(article).productSlug).toBe(book);
  });
});

describe('insertInlineOffer', () => {
  const long = '<h2>1</h2><h2>2</h2><h2 id="x">3</h2><h2>4</h2>';
  it('goes before the third heading', () => {
    expect(insertInlineOffer(long, '[offer]')).toBe('<h2>1</h2><h2>2</h2>[offer]<h2 id="x">3</h2><h2>4</h2>');
  });
  it('leaves short articles and articles that already link to a book alone', () => {
    expect(insertInlineOffer('<h2>1</h2>', '[offer]')).toBe('<h2>1</h2>');
    const linked = `${long}<a href="/books/x/">x</a>`;
    expect(insertInlineOffer(linked, '[offer]')).toBe(linked);
  });
});

describe('through the Worker', () => {
  beforeEach(async () => {
    await env.DB.exec('DELETE FROM blog_posts');
  });

  it('shows the matching book with its live price, and escapes the title', async () => {
    await seedProduct(GSE, 'active');
    await seedPost('how-dividends-work-ghana', 'published');
    const html = await (await SELF.fetch(`${ORIGIN}/blog/how-dividends-work-ghana/`)).text();
    expect(html).toContain('class="article-offer"');
    expect(html).toContain(`href="/books/${GSE}/"`);
    expect(html).toContain('Book &amp; Guide');
    expect(html).toContain('GH₵50');
  });

  it('still renders the article, without an offer, when the book is not on sale', async () => {
    await seedProduct(GSE, 'archived');
    await seedPost('how-dividends-work-ghana', 'published');
    const response = await SELF.fetch(`${ORIGIN}/blog/how-dividends-work-ghana/`);
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(html).toContain('<p>Hello.</p>');
    expect(html).not.toContain('class="article-offer"');
  });

  it('lists static pages, published articles and active books once each, and nothing unpublished', async () => {
    await seedProduct('brand-new-book', 'active');
    await seedProduct('hidden-book', 'draft');
    await seedPost('brand-new-article', 'published');
    await seedPost('hidden-article', 'draft');

    const response = await SELF.fetch(`${ORIGIN}/sitemap.xml`);
    const xml = await response.text();
    expect(response.headers.get('Content-Type')).toContain('application/xml');
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toContain(`${ORIGIN}/about/`);
    expect(locs).toContain(`${ORIGIN}/books/brand-new-book/`);
    expect(locs).toContain(`${ORIGIN}/blog/brand-new-article/`);
    expect(xml).not.toContain('hidden-');
    expect(new Set(locs).size).toBe(locs.length);
    expect(xml.trim().endsWith('</urlset>')).toBe(true);
  });
});
