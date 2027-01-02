/**
 * GET /blog/*, Version 2.1 Phase 2 (Blog CMS) — public site
 * integration. See docs/v2.1-architecture-plan.md Section 4 and
 * docs/v2.1-phase2-implementation.md.
 *
 * Full owner of the `/blog/*` path via a new Cloudflare Workers Route
 * (backend/wrangler.jsonc), mirroring `routes/books.ts`'s and
 * `routes/resources.ts`'s exact pattern — every request is rendered
 * or 404'd entirely from D1, no proxy/fetch to the static origin.
 *
 * The hand-authored static `blog/index.html` and
 * `blog/what-are-treasury-bills-in-ghana/index.html` become
 * unreachable dead code once this Route is live (shadowed, not
 * deleted). Hero/FAQ copy on the listing page is carried over
 * verbatim; the one real article's content was migrated into
 * `blog_posts` with intentionally reduced fidelity (its pull-quote/
 * alert-box styling, "Key takeaways" card, sticky table-of-contents,
 * and per-article FAQ block are not reproducible through this
 * phase's plain rich-text schema — a deliberate, explicitly-approved
 * trade-off; see the implementation log).
 *
 * Preview: `?preview=1` on a detail page bypasses the
 * published-only filter if (and only if) the request carries a valid
 * admin session — reusing `requireAuth()` directly rather than
 * building a separate preview-token table/mechanism. A non-admin
 * visitor hitting the same URL still gets an honest 404 (a draft's
 * existence is never revealed to a logged-out visitor).
 */

import type { Env } from '../worker/env';
import type { Logger } from '../utils/logger';
import type { RouteParams } from '../worker/index';
import * as blogService from '../services/blogService';
import { isPubliclyVisibleStatus, estimateReadingTimeMinutes } from '../services/blogService';
import type { BlogPostLink, BlogPostRecord } from '../services/blogService';
import { requireAuth } from '../middleware/requireAuth';
import { insertInlineOffer, renderArticleOffer } from '../services/articleBookOffer';

const SITE_NAME = 'Robayer WealthLab';
const SITE_ORIGIN = 'https://robayerwealthlab.com';

// media_assets.public_url is always site-relative (/api/media/file/...) —
// correct for CSS background-image (resolves against the current page),
// but og:image/JSON-LD image must be absolute for social crawlers and
// schema.org consumers to resolve them.
function absoluteMediaUrl(url: string): string {
  return url.startsWith('/') ? `${SITE_ORIGIN}${url}` : url;
}

function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function htmlResponse(html: string, status: number): Response {
  return new Response(html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

const HEAD_ASSETS = `
  <link rel="icon" type="image/svg+xml" href="/assets/icons/favicon.svg">
  <link rel="icon" type="image/png" sizes="32x32" href="/assets/icons/favicon-32.png">
  <link rel="apple-touch-icon" href="/assets/icons/apple-touch-icon.png">

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Newsreader:ital,wght@0,600;1,500&family=Space+Grotesk:wght@500&family=Work+Sans:wght@400;500&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">

  <link rel="stylesheet" href="/css/tokens.css?v=2706187f0b">
  <link rel="stylesheet" href="/css/base.css?v=57a963bc6f">
  <link rel="stylesheet" href="/css/layout.css?v=a6fb0c7359">
  <link rel="stylesheet" href="/css/components.css?v=59e32b9e79b">
  <link rel="stylesheet" href="/css/utilities.css?v=406dfe7300">
`;

const ORGANIZATION_JSON_LD = `
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": "Robayer WealthLab",
    "url": "${SITE_ORIGIN}",
    "logo": "${SITE_ORIGIN}/assets/branding/logo/logo.png",
    "description": "Financial education for ordinary Ghanaians: practical, honest guidance on saving, investing, and building wealth.",
    "telephone": "+233 53 780 6352",
    "address": { "@type": "PostalAddress", "addressLocality": "Accra", "addressCountry": "GH" },
    "founder": { "@type": "Person", "name": "Robert Loh Kobla" },
    "sameAs": [
      "https://facebook.com/RobayerWealthLab",
      "https://www.instagram.com/robayerwealthlab/",
      "https://linkedin.com/company/robayerwealthlab",
      "https://www.youtube.com/@RobayerWealthLab",
      "https://wa.me/233537806352",
      "https://www.tiktok.com/@robayerwealthlab"
    ]
  }
  </script>
`;

interface ShellOptions {
  title: string;
  description: string;
  canonical: string;
  ogImage: string;
  extraHead?: string;
  breadcrumb?: string;
  bodyContent: string;
  scripts: string[];
}

function renderShell(opts: ShellOptions): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">

  <title>${escapeHtml(opts.title)}</title>
  <meta name="description" content="${escapeHtml(opts.description)}">
  <link rel="canonical" href="${escapeHtml(opts.canonical)}">

  <meta property="og:type" content="website">
  <meta property="og:title" content="${escapeHtml(opts.title)}">
  <meta property="og:description" content="${escapeHtml(opts.description)}">
  <meta property="og:url" content="${escapeHtml(opts.canonical)}">
  <meta property="og:image" content="${escapeHtml(opts.ogImage)}">
  <meta property="og:site_name" content="${SITE_NAME}">

  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(opts.title)}">
  <meta name="twitter:description" content="${escapeHtml(opts.description)}">
${HEAD_ASSETS}${ORGANIZATION_JSON_LD}${opts.extraHead ?? ''}
</head>
<body>
  <a href="#main-content" class="skip-link">Skip to main content</a>

  <div data-include="/partials/header.html"></div>
${opts.breadcrumb ?? ''}
  <main id="main-content">
${opts.bodyContent}
  </main>

  <div data-include="/partials/footer.html"></div>

  <script src="/js/includes.js?v=cba95d9aa1"></script>
  <script src="/js/components/analytics.js?v=e2ac84dc99"></script>
  <script src="/js/components/nav.js?v=0a04ccf371"></script>
  <script src="/js/components/theme-toggle.js?v=eebe98960c"></script>
  <script src="/js/components/branding.js?v=483b048741"></script>
  <script src="/js/content-inject.js?v=10a4d215c2"></script>
  <script src="/js/components/newsletter-form.js?v=381333088d"></script>
${opts.scripts.map((s) => `  <script src="${s}"></script>`).join('\n')}
</body>
</html>`;
}

const NEWSLETTER_BAND = `
    <section class="section section--tight">
      <div class="container">
        <div class="newsletter-band">
          <div>
            <h2 class="mb-2">Get one better money tip</h2>
            <p>Free, practical money tips. Unsubscribe any time.</p>
          </div>
          <form class="cluster gap-2" data-newsletter-form novalidate aria-label="Newsletter signup">
            <label for="newsletter-email" class="sr-only">Email address</label>
            <input type="email" id="newsletter-email" class="field__input newsletter-band__input" placeholder="name@example.com" required>
            <button type="submit" class="btn btn--accent">Subscribe</button>
            <span class="field__error" hidden>Enter a valid email to subscribe.</span>
          </form>
        </div>
      </div>
    </section>`;

const LISTING_FAQ_QA: Array<{ q: string; a: string }> = [
  { q: 'How often do you publish new articles?', a: "As often as we have something genuinely useful to share, not on a fixed schedule. Subscribe above to get each one as it's published." },
  { q: 'Do I need any background knowledge to follow along?', a: 'No, articles are written for complete beginners first, with more advanced topics clearly marked.' },
  { q: 'Can I suggest a topic?', a: 'Yes, reach out through the Contact page. Reader questions are where most articles start.' },
  { q: 'Are these articles the same as the free resources?', a: 'No. Resources are practical templates and checklists; articles are explanations and stories written to build understanding.' },
  { q: 'Is the advice in these articles personalized to me?', a: 'No. Articles are financial education, not licensed financial advice; always consider your own circumstances.' },
];

function labelize(value: string): string {
  return value.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDate(isoDate: string): string {
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00.000Z`);
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

// ============================================================
// Topics. Every article so far is stored under the "investing"
// category, so filtering by category showed everything or nothing.
// The topic comes from the article itself: its slug for treasury
// bills and fixed deposits (whichever is named first, as in
// services/articleBookOffer.ts), its tags for shares, and otherwise
// its category.
// ============================================================
interface Topic {
  key: string;
  label: string;
}

export function topicOf(post: Pick<BlogPostRecord, 'slug' | 'category' | 'tags'>): Topic {
  const treasury = post.slug.indexOf('treasury-bill');
  const deposit = post.slug.indexOf('fixed-deposit');
  if (treasury !== -1 && (deposit === -1 || treasury < deposit)) return { key: 'treasury-bills', label: 'Treasury bills' };
  if (deposit !== -1) return { key: 'fixed-deposits', label: 'Fixed deposits' };
  if ((post.tags ?? '').toLowerCase().includes('ghana stock exchange')) return { key: 'shares', label: 'Ghana Stock Exchange' };
  return { key: post.category, label: labelize(post.category) };
}

// ============================================================
// Blog card. data-category/data-title are what
// js/components/content-filters.js reads.
// ============================================================
function renderCover(url: string | null, alt: string, loading: 'lazy' | 'eager' = 'lazy'): string {
  if (!url) return '';
  const priority = loading === 'eager' ? ' fetchpriority="high"' : '';
  return `<img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" width="1280" height="720" loading="${loading}" decoding="async"${priority}>`;
}

function renderBlogCard(post: BlogPostRecord): string {
  const topic = topicOf(post);
  const readingTime = estimateReadingTimeMinutes(post.body);

  return `<div class="blog-card" id="${escapeHtml(post.slug)}" data-category="${escapeHtml(topic.key)}" data-title="${escapeHtml(`${post.title} ${topic.label}`)}">
  <div class="blog-card__image">${renderCover(post.coverPublicUrl, '')}</div>
  <span class="eyebrow">${escapeHtml(topic.label)}</span>
  <p class="blog-card__title"><a href="/blog/${escapeHtml(post.slug)}/">${escapeHtml(post.title)}</a></p>
  ${post.excerpt ? `<p class="blog-card__excerpt">${escapeHtml(post.excerpt)}</p>` : ''}
  <span class="blog-card__meta">${readingTime} min read</span>
</div>`;
}

/** The next articles on the same topic, in the order they were written, wrapping round to the first. */
export function pickRelated(links: BlogPostLink[], current: Pick<BlogPostRecord, 'slug' | 'category' | 'tags'>, count = 3): BlogPostLink[] {
  const topic = topicOf(current).key;
  const same = links.filter((link) => topicOf(link).key === topic);
  const at = same.findIndex((link) => link.slug === current.slug);
  return [...same.slice(at + 1), ...same.slice(0, Math.max(at, 0))].slice(0, count);
}

function renderRelated(links: BlogPostLink[]): string {
  if (links.length === 0) return '';
  const cards = links.map(
    (link) => `<div class="blog-card">
            <div class="blog-card__image">${renderCover(link.coverPublicUrl, '')}</div>
            <p class="blog-card__title"><a href="/blog/${escapeHtml(link.slug)}/">${escapeHtml(link.title)}</a></p>
          </div>`,
  );
  return `
    <section class="section bg-sand" aria-labelledby="related-heading">
      <div class="container">
        <h2 id="related-heading" class="mb-4">Keep reading</h2>
        <div class="grid grid--3">
          ${cards.join('\n          ')}
        </div>
      </div>
    </section>`;
}

/** Gives each section heading an id and lists them, so a reader can jump to the part they came for. */
export function addContents(body: string): { body: string; contents: string } {
  const items: string[] = [];
  const used = new Set<string>();
  const withIds = body.replace(/<h2>([\s\S]*?)<\/h2>/gi, (_match, inner: string) => {
    const text = inner.replace(/<[^>]+>/g, '').trim();
    const base = text.toLowerCase().replace(/&[a-z0-9#]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'section';
    let id = `s-${base}`;
    for (let n = 2; used.has(id); n += 1) id = `s-${base}-${n}`;
    used.add(id);
    items.push(`<li><a href="#${id}">${text}</a></li>`);
    return `<h2 id="${id}">${inner}</h2>`;
  });
  if (items.length < 4) return { body, contents: '' };
  return {
    body: withIds,
    contents: `<details class="article-contents" data-toc><summary>In this article<span class="faq__icon" aria-hidden="true"></span></summary><ol>${items.join('')}</ol></details>`,
  };
}

// ============================================================
// GET /blog/ — listing page
// ============================================================

/** The first article to read on each topic. Any that are not published are left out. */
const START_HERE = ['what-are-treasury-bills-in-ghana', 'what-is-a-fixed-deposit-in-ghana', 'what-is-the-ghana-stock-exchange'];

async function renderBlogIndex(env: Env): Promise<Response> {
  const result = await blogService.listPosts(env, {
    search: null,
    status: 'published',
    category: null,
    featured: null,
    showDeleted: false,
    sort: 'newest',
    page: 1,
    pageSize: 100,
  });

  const cardsHtml = result.items.length > 0 ? result.items.map(renderBlogCard).join('\n') : '';
  const featured = result.items.find((p) => p.featured) ?? result.items[0] ?? null;

  const featuredSection = featured
    ? `
    <section class="section bg-navy" aria-labelledby="featured-article-heading">
      <div class="container feature-banner">
        <div class="blog-card__image">${renderCover(featured.coverPublicUrl, '', 'eager')}</div>
        <div>
          <span class="eyebrow feature-banner__eyebrow">Featured article</span>
          <h2 id="featured-article-heading" class="mt-2 mb-2 feature-banner__title">${escapeHtml(featured.title)}</h2>
          <p class="mb-2 feature-banner__copy">${escapeHtml(featured.excerpt ?? '')}</p>
          ${featured.publishedAt ? `<p class="mb-4 feature-banner__copy text-small"><time datetime="${escapeHtml(featured.publishedAt.slice(0, 10))}">${escapeHtml(formatDate(featured.publishedAt))}</time> &bull; ${estimateReadingTimeMinutes(featured.body)} min read</p>` : ''}
          <a href="/blog/${escapeHtml(featured.slug)}/" class="btn btn--accent">Read the article</a>
        </div>
      </div>
    </section>`
    : '';

  const starters = START_HERE.map((slug) => result.items.find((p) => p.slug === slug)).filter((p) => p !== undefined);
  const startHereSection =
    starters.length > 0
      ? `
    <section class="section bg-sand" aria-labelledby="start-here-heading">
      <div class="container content-column">
        <span class="eyebrow text-center">New here?</span>
        <h2 id="start-here-heading" class="mt-2 mb-4 text-center">Start with these</h2>
        <ol class="toc">
          ${starters.map((p, i) => `<li class="toc__item"><span class="toc__number numeric">0${i + 1}</span><span class="toc__title"><a href="/blog/${escapeHtml(p.slug)}/">${escapeHtml(p.title)}</a></span></li>`).join('\n          ')}
        </ol>
      </div>
    </section>`
      : '';

  const topics = new Map<string, Topic & { count: number }>();
  for (const post of result.items) {
    const topic = topicOf(post);
    topics.set(topic.key, { ...topic, count: (topics.get(topic.key)?.count ?? 0) + 1 });
  }
  const topicPills = [...topics.values()]
    .map((t) => `<button type="button" class="filter-pill" data-filter="${escapeHtml(t.key)}" aria-pressed="false">${escapeHtml(t.label)} (${t.count})</button>`)
    .join('\n              ');

  const body = `
    <section class="hero bg-paper">
      <div class="container hero__content">
        <span class="eyebrow hero__eyebrow">Blog</span>
        <h1 class="hero__title">Real answers to real money questions</h1>
        <p class="hero__subtitle">Plain-language articles on saving, investing, and building wealth in Ghana, written for wherever you're starting.</p>
        <div class="hero__actions">
          <a href="#articles-grid" class="btn btn--primary">Browse articles</a>
        </div>
      </div>
    </section>
${featuredSection}
    <section class="section" id="articles-grid" aria-labelledby="articles-grid-heading">
      <div class="container">
        <span class="eyebrow">Latest articles</span>
        <h2 id="articles-grid-heading" class="mt-2 mb-4">Everything we've published</h2>

        <div class="stack gap-4 mb-5">
          <div class="cluster gap-2">
            <label for="article-search" class="sr-only">Search articles</label>
            <input type="search" id="article-search" class="field__input flex-1" placeholder="Search articles…" data-filter-search>
          </div>
          <div class="cluster gap-3">
            <span id="filter-label" class="text-secondary text-small">Filter by topic:</span>
            <div class="filter-bar" role="group" aria-labelledby="filter-label" data-filter-controls>
              <button type="button" class="filter-pill" data-filter="all" aria-pressed="true">All</button>
              ${topicPills}
            </div>
          </div>
        </div>

        <p class="alert alert--info hidden" data-filter-empty aria-live="polite">No articles match. Try a different term, or <a href="/newsletter/">subscribe</a> to request one.</p>

        <div class="grid grid--3" data-filter-grid data-filter-limit="9">
          ${cardsHtml || '<p class="text-secondary col-span-full">No articles published yet. Check back soon.</p>'}
        </div>
        <div class="text-center mt-5"><button type="button" class="btn btn--secondary hidden" data-filter-more>Show more articles</button></div>
      </div>
    </section>
${startHereSection}
${NEWSLETTER_BAND}
    <section class="section" aria-labelledby="faq-heading">
      <div class="container content-column">
        <span class="eyebrow text-center">Questions</span>
        <h2 id="faq-heading" class="mt-2 mb-5 text-center">Frequently asked questions</h2>
        <div class="faq">
          ${LISTING_FAQ_QA.map((qa) => `<details class="faq__item"><summary class="faq__question">${escapeHtml(qa.q)}<span class="faq__icon" aria-hidden="true"></span></summary><p class="faq__answer">${escapeHtml(qa.a)}</p></details>`).join('\n          ')}
        </div>
      </div>
    </section>`;

  const faqJsonLd = `
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
      ${LISTING_FAQ_QA.map((qa) => `{ "@type": "Question", "name": ${JSON.stringify(qa.q)}, "acceptedAnswer": { "@type": "Answer", "text": ${JSON.stringify(qa.a)} } }`).join(',\n      ')}
    ]
  }
  </script>`;

  const html = renderShell({
    title: 'Financial Lessons & Guides | Robayer WealthLab',
    description: 'Plain-language articles on saving, investing, and building wealth in Ghana: treasury bills, mobile money, budgeting, and more.',
    canonical: `${SITE_ORIGIN}/blog/`,
    ogImage: `${SITE_ORIGIN}/assets/branding/social/og-image.jpg`,
    extraHead: faqJsonLd,
    bodyContent: body,
    scripts: ['/js/components/content-filters.js?v=55e10dbcd1', '/js/main.js?v=e685102f9bb'],
  });

  return htmlResponse(html, 200);
}

// ============================================================
// GET /blog/{slug}/ — detail page
// ============================================================

function render404(slug: string): Response {
  const html = renderShell({
    title: 'Article not found | Robayer WealthLab',
    description: 'This article could not be found.',
    canonical: `${SITE_ORIGIN}/blog/`,
    ogImage: `${SITE_ORIGIN}/assets/branding/social/og-image.jpg`,
    bodyContent: `
    <section class="section">
      <div class="container content-column text-center">
        <h1 class="mb-3">We couldn't find that article</h1>
        <p class="mb-4 text-secondary">"${escapeHtml(slug)}" may have been moved, renamed, or is no longer available.</p>
        <a href="/blog/" class="btn btn--primary">Browse all articles</a>
      </div>
    </section>`,
    scripts: ['/js/main.js?v=e685102f9bb'],
  });
  return htmlResponse(html, 404);
}

async function renderPostDetail(request: Request, env: Env, logger: Logger, slug: string): Promise<Response> {
  const post = await blogService.getPostBySlug(env, slug);
  if (!post) return render404(slug);

  const isPreviewRequest = new URL(request.url).searchParams.get('preview') === '1';
  let isPreview = false;
  if (!isPubliclyVisibleStatus(post.status)) {
    // A draft is only ever revealed to a real, authenticated admin
    // session requesting the exact preview URL — never to a logged-out
    // visitor, and never just because the slug is guessed. No new
    // token table: this reuses the same session check every admin
    // route already performs.
    if (!isPreviewRequest) return render404(slug);
    const auth = await requireAuth(request, env, logger);
    if (!auth.ok) return render404(slug);
    isPreview = true;
  }

  const offer = await renderArticleOffer(env, logger, post.slug);
  const { body: bodyWithIds, contents } = addContents(post.body ?? '');
  const articleBody = offer ? insertInlineOffer(bodyWithIds, offer.inline) : bodyWithIds;
  // Related links are an extra: if they cannot be read, the article still has to render.
  let related: BlogPostLink[] = [];
  try {
    related = pickRelated(await blogService.listPublishedLinks(env), post);
  } catch (error) {
    logger.warn('blog_related_failed', { slug: post.slug, error: String(error) });
  }
  const shareUrl = `https://wa.me/?text=${encodeURIComponent(`${post.title}\n${SITE_ORIGIN}/blog/${post.slug}/`)}`;
  const updated = post.publishedAt && post.updatedAt.slice(0, 10) > post.publishedAt.slice(0, 10) ? post.updatedAt : null;
  const readingTime = estimateReadingTimeMinutes(post.body);
  const authorInitial = (post.authorName ?? 'R').trim().charAt(0).toUpperCase() || 'R';

  const previewBanner = isPreview
    ? `<div class="container mt-3"><p class="alert alert--warning">Preview: this post is <strong>${escapeHtml(labelize(post.status))}</strong> and is not visible to the public.</p></div>`
    : '';

  const body = `
  <div class="reading-progress" data-reading-progress aria-hidden="true"></div>
${previewBanner}
    <section class="hero bg-paper">
      <div class="container hero__content">
        <span class="eyebrow hero__eyebrow">${escapeHtml(topicOf(post).label)}</span>
        <h1 class="hero__title">${escapeHtml(post.title)}</h1>
        ${post.excerpt ? `<p class="hero__subtitle">${escapeHtml(post.excerpt)}</p>` : ''}
        <div class="testimonial__attribution cluster--center">
          <div class="testimonial__avatar" aria-hidden="true">${escapeHtml(authorInitial)}</div>
          <div class="text-left">
            <p class="testimonial__name">${escapeHtml(post.authorName ?? 'Robayer WealthLab')}</p>
            <p class="testimonial__context">${updated ? `Updated <time datetime="${escapeHtml(updated.slice(0, 10))}">${escapeHtml(formatDate(updated))}</time> &bull; ` : post.publishedAt ? `Published <time datetime="${escapeHtml(post.publishedAt.slice(0, 10))}">${escapeHtml(formatDate(post.publishedAt))}</time> &bull; ` : ''}${readingTime} min read</p>
          </div>
        </div>
      </div>
    </section>
    <section class="section">
      <div class="container content-column">
        <div class="blog-card__image mb-5">${renderCover(post.coverPublicUrl, post.coverAltText ?? post.title, 'eager')}</div>
        ${contents}
        <div class="article-body" data-article-body>
          ${articleBody}
        </div>
        <p class="article-share"><a href="${escapeHtml(shareUrl)}" class="btn btn--secondary" target="_blank" rel="noopener noreferrer">Share on WhatsApp</a></p>
${offer?.card ?? ''}
        <p class="alert alert--warning mt-5">Robayer WealthLab provides financial education, not licensed financial advice. This article is for informational purposes only; always do your own research and consider your personal circumstances before making investment decisions.</p>
      </div>
    </section>
${renderRelated(related)}
${NEWSLETTER_BAND}`;

  const breadcrumb = `
  <nav class="breadcrumbs container" aria-label="Breadcrumb">
    <a href="/">Home</a><span class="breadcrumbs__separator" aria-hidden="true">/</span><a href="/blog/">Blog</a><span class="breadcrumbs__separator" aria-hidden="true">/</span><span aria-current="page">${escapeHtml(post.title)}</span>
  </nav>`;

  const breadcrumbJsonLd = `
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": ${JSON.stringify(SITE_ORIGIN + '/')} },
      { "@type": "ListItem", "position": 2, "name": "Blog", "item": ${JSON.stringify(SITE_ORIGIN + '/blog/')} },
      { "@type": "ListItem", "position": 3, "name": ${JSON.stringify(post.title)}, "item": ${JSON.stringify(`${SITE_ORIGIN}/blog/${post.slug}/`)} }
    ]
  }
  </script>`;

  const articleJsonLd = `
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": ${JSON.stringify(post.title)},
    "description": ${JSON.stringify(post.excerpt ?? '')},
    "image": ${JSON.stringify(post.coverPublicUrl ? absoluteMediaUrl(post.coverPublicUrl) : `${SITE_ORIGIN}/assets/branding/social/og-image.jpg`)},
    "author": { "@type": "Person", "name": ${JSON.stringify(post.authorName ?? 'Robayer WealthLab')} },
    "publisher": {
      "@type": "Organization",
      "name": "Robayer WealthLab",
      "logo": { "@type": "ImageObject", "url": "${SITE_ORIGIN}/assets/branding/logo/logo.png" }
    },
    "datePublished": ${JSON.stringify(post.publishedAt ?? '')},
    "dateModified": ${JSON.stringify(post.updatedAt)},
    "mainEntityOfPage": { "@type": "WebPage", "@id": ${JSON.stringify(`${SITE_ORIGIN}/blog/${post.slug}/`)} }
  }
  </script>`;

  // Version 5.0 (Customer Acquisition Phase 2) — see
  // backend/routes/books.ts's identical pageContentScript for the full
  // reasoning (a <meta> tag, not an inline <script>, per this site's
  // CSP). Omitted on a preview render (isPreview) — a draft/preview
  // view is never a real ViewContent.
  const pageContentScript = isPreview
    ? ''
    : `
  <meta name="robayer-page-content" content="${escapeHtml(JSON.stringify({ contentType: 'article', contentId: post.slug, contentName: post.title }))}">`;

  const html = renderShell({
    title: post.seoTitle ?? `${post.title} | ${SITE_NAME}`,
    description: post.seoDescription ?? post.excerpt ?? '',
    canonical: post.seoCanonicalUrl ?? `${SITE_ORIGIN}/blog/${post.slug}/`,
    ogImage: post.coverPublicUrl ? absoluteMediaUrl(post.coverPublicUrl) : `${SITE_ORIGIN}/assets/branding/social/og-image.jpg`,
    extraHead: `
  <link rel="stylesheet" href="/css/article-offer.css?v=ed8b87b89a">` + breadcrumbJsonLd + (isPreview ? '' : articleJsonLd) + pageContentScript,
    breadcrumb,
    bodyContent: body,
    scripts: ['/js/components/article-reading.js?v=954b78747a', '/js/main.js?v=e685102f9bb'],
  });

  return htmlResponse(html, isPreview ? 200 : 200);
}

// ============================================================
// Dispatcher
// ============================================================

export async function handleBlogIndex(_request: Request, env: Env, _logger: Logger): Promise<Response> {
  return renderBlogIndex(env);
}

export async function handleBlogDetail(request: Request, env: Env, logger: Logger, params: RouteParams): Promise<Response> {
  const slug = params.slug ?? '';
  if (!slug) return render404('');
  return renderPostDetail(request, env, logger, slug);
}

/** `/blog/{slug}` (no trailing slash) — 301s to the canonical `/blog/{slug}/` form, matching every other URL on this site. */
export async function handleBlogRedirect(request: Request, _env: Env, _logger: Logger, params: RouteParams): Promise<Response> {
  const slug = params.slug ?? '';
  const url = new URL(request.url);
  return Response.redirect(`${url.origin}/blog/${slug}/`, 301);
}
