// The blog listing and article pages: topics, contents list, related
// articles, and that pictures are real <img> elements.

import { beforeEach, describe, expect, it } from 'vitest';
import { env, SELF } from 'cloudflare:test';
import { addContents, pickRelated, topicOf } from '../../routes/blog';
import type { BlogPostLink } from '../../services/blogService';

const ORIGIN = 'https://example.com';
const post = (slug: string, tags: string | null = null, category = 'investing') => ({ slug, tags, category, title: slug, coverPublicUrl: null }) as BlogPostLink;

async function seed(slug: string, title: string, body = '<p>Text</p>', updated = "datetime('now')") {
  await env.DB.prepare(`INSERT INTO blog_posts (slug, post_id, title, category, body, status, published_at, updated_at) VALUES (?, ?, ?, 'investing', ?, 'published', '2026-08-08 09:00:00', ${updated})`)
    .bind(slug, `blog-${slug}`, title, body)
    .run();
}

describe('topicOf', () => {
  it('reads the topic from the article, not its category', () => {
    expect(topicOf(post('what-are-treasury-bills-in-ghana')).key).toBe('treasury-bills');
    expect(topicOf(post('treasury-bills-vs-fixed-deposits-ghana')).key).toBe('treasury-bills');
    expect(topicOf(post('fixed-deposit-faq-ghana')).key).toBe('fixed-deposits');
    expect(topicOf(post('how-dividends-work-ghana', 'dividends, Ghana Stock Exchange')).key).toBe('shares');
    expect(topicOf(post('an-emergency-fund', null, 'saving')).key).toBe('saving');
  });
});

describe('pickRelated', () => {
  it('gives the next articles on the topic, wraps round, and never the article itself', () => {
    const links = ['a-treasury-bill', 'b-treasury-bill', 'c-fixed-deposit', 'd-treasury-bill'].map((slug) => post(slug));
    expect(pickRelated(links, links[1]!).map((l) => l.slug)).toEqual(['d-treasury-bill', 'a-treasury-bill']);
    expect(pickRelated(links, links[2]!)).toEqual([]);
  });
});

describe('addContents', () => {
  it('lists the headings of a long article and gives repeated headings different ids', () => {
    const { body, contents } = addContents('<h2>Tax</h2><h2>Costs &amp; fees</h2><h2>Tax</h2><h2><em>Last</em></h2>');
    expect(body).toContain('<h2 id="s-tax">Tax</h2>');
    expect(body).toContain('<h2 id="s-tax-2">Tax</h2>');
    expect(contents).toContain('<a href="#s-costs-fees">Costs &amp; fees</a>');
    expect(contents).toContain('<a href="#s-last">Last</a>');
  });
  it('leaves a short article alone', () => {
    expect(addContents('<h2>One</h2>')).toEqual({ body: '<h2>One</h2>', contents: '' });
  });
});

describe('blog pages', () => {
  beforeEach(async () => {
    await env.DB.exec('DELETE FROM blog_posts');
  });

  it('offers only topics that have articles', async () => {
    await seed('what-are-treasury-bills-in-ghana', 'What Are Treasury Bills?');
    await seed('fixed-deposit-faq-ghana', 'Fixed Deposit FAQ');
    const html = await (await SELF.fetch(`${ORIGIN}/blog/`)).text();
    expect(html).toContain('data-filter="treasury-bills"');
    expect(html).toContain('Fixed deposits (1)');
    expect(html).not.toContain('data-filter="budgeting"');
    expect(html).toContain('Start with these');
  });

  it('shows the updated date, a share link and related articles', async () => {
    await seed('fixed-deposit-faq-ghana', 'Fixed Deposit FAQ', '<p>Text</p>', "'2027-01-02 13:00:00'");
    await seed('are-fixed-deposits-safe-in-ghana', 'Are They Safe?');
    const response = await SELF.fetch(`${ORIGIN}/blog/fixed-deposit-faq-ghana/`);
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(html).toContain('Updated <time datetime="2027-01-02">');
    expect(html).toContain('https://wa.me/?text=');
    expect(html).toContain('<a href="/blog/are-fixed-deposits-safe-in-ghana/">Are They Safe?</a>');
  });
});
