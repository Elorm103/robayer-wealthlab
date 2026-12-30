/**
 * Books that exist in two editions, both on sale. Each edition is its own
 * product with its own page, price, files and buyers; this file only
 * holds what connects the two pages: a callout at the top of the older
 * edition's page, a short line on the newer one, and one comparison
 * section shown on both. Nothing renders unless both products are live,
 * so the link disappears by itself if either is ever unpublished.
 */
import type { ProductRecord } from './productService';

export const GSE_ORIGINAL_SLUG = 'understanding-the-ghana-stock-exchange';
export const GSE_SECOND_EDITION_SLUG = 'understanding-the-ghana-stock-exchange-second-edition';

/** The other edition of this book, or null when it only has one. */
export function otherEditionSlug(slug: string): string | null {
  if (slug === GSE_ORIGINAL_SLUG) return GSE_SECOND_EDITION_SLUG;
  if (slug === GSE_SECOND_EDITION_SLUG) return GSE_ORIGINAL_SLUG;
  return null;
}

type EditionProduct = Pick<ProductRecord, 'slug'>;

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Top of the original edition's page: the new edition, impossible to miss. */
export function renderNewEditionCallout(second: EditionProduct, coverUrl: string | null): string {
  const href = `/books/${escapeHtml(second.slug)}/`;
  const cover = coverUrl
    ? `<a href="${href}" tabindex="-1" aria-hidden="true" style="flex:0 0 72px;"><img src="${escapeHtml(coverUrl)}" alt="" width="72" height="96" style="width:72px;height:96px;object-fit:cover;border-radius:4px;display:block;"></a>`
    : '';
  return `
    <section class="bg-navy" aria-labelledby="new-edition-heading" data-new-edition-callout style="padding-block:var(--space-4);">
      <div class="container" style="display:flex;flex-wrap:wrap;gap:var(--space-4);align-items:center;">
        ${cover}
        <div style="flex:1 1 220px;min-width:0;">
          <p class="mb-1 text-small" style="color:var(--color-sika-gold);font-weight:600;">New: the Second Edition is here</p>
          <h2 id="new-edition-heading" class="mb-1" style="color:#fff;font-size:1.25rem;line-height:1.3;">All 37 companies, side by side</h2>
          <p class="mb-0 text-small" style="color:rgba(255,255,255,0.85);">You are looking at the original edition. The new one shows who paid dividends in 2026, which shares are hard to sell, and what to ask about each kind of company.</p>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:var(--space-3);align-items:center;">
          <a href="${href}" class="btn btn--accent">See the Second Edition</a>
          <a href="#editions" style="color:#fff;text-decoration:underline;">Compare the two</a>
        </div>
      </div>
    </section>`;
}

/**
 * The line under the title on the Second Edition's own page. It replaces
 * the catalogue facts other books show there (topic, version, language),
 * which gave a visitor no reason to buy, and it links down this page
 * rather than away from it.
 */
export const SECOND_EDITION_UPDATED = '30 December 2026';
export function renderSecondEditionFacts(hasComparison: boolean): string {
  const whatsNew = hasComparison ? ' <a href="#editions">See what is new</a>.' : '';
  return `<p class="text-small mb-2" data-second-edition-facts><strong>Updated ${SECOND_EDITION_UPDATED}.</strong> PDF, phone PDF and EPUB.${whatsNew}</p>`;
}

/** Section headings on the Second Edition's page, written for a buyer who thinks a web search would do. */
export const SECOND_EDITION_HEADINGS = {
  gallery: 'Look inside before you pay',
  why: 'Why a search is not enough',
  learn: 'What you will be able to do',
  audience: 'Is this book for you?',
  closing: 'Know the companies before your money goes in',
} as const;

/** Trust strip for the Second Edition: only what is true of this book. */
export const SECOND_EDITION_TRUST_SIGNALS: readonly string[] = [
  '&#127468;&#127469;&nbsp;&nbsp;Written specifically for Ghanaian readers',
  '&#128270;&nbsp;&nbsp;Checked against the exchange&#39;s own notices, with a dated source list',
  '&#128683;&nbsp;&nbsp;No tips and no guaranteed-return promises',
  '&#128203;&nbsp;&nbsp;Reflection questions and an action step in every chapter',
  '&#128241;&nbsp;&nbsp;A separate PDF made for phone screens',
  '&#128274;&nbsp;&nbsp;Instant, secure digital delivery',
];

// No prices here: they change, and each page already shows its own live price.
const COMPARISON: readonly (readonly [string, string, string])[] = [
  ['Best if you want', 'The basics, and the steps to your first share', 'To compare every company before you choose'],
  ['Companies covered', 'About a dozen, as examples', 'All 37, one by one'],
  ['Who paid dividends in 2026', 'Not covered', 'Ranked against share prices, with 2025 beside it'],
  ['Shares that are hard to sell', 'Explained in general', 'Real examples, by name'],
  ['What to ask before you buy', 'General guidance', 'Questions for each kind of business'],
  ['Who joined, who left, what may change next', 'Not covered', 'Covered'],
  ['Lessons from 2026', 'Not covered', 'In six chapters'],
  ['14 step-by-step chapters', 'Yes', 'Yes, updated'],
];

/** "Which edition should you buy?", shown on both pages. */
export function renderEditionComparison(original: EditionProduct, second: EditionProduct, viewingSlug: string): string {
  const cell = 'padding:var(--space-2) var(--space-3);border-bottom:1px solid var(--color-border);text-align:left;vertical-align:top;';
  const strong = `${cell}font-weight:600;`;
  const rows = COMPARISON.map(([label, first, newer]) => `<tr><th scope="row" style="${cell}font-weight:500;">${label}</th><td style="${cell}">${first}</td><td style="${strong}">${newer}</td></tr>`).join('\n            ');
  const onOriginal = viewingSlug === original.slug;
  const action = onOriginal
    ? `<a href="/books/${escapeHtml(second.slug)}/" class="btn btn--accent">Get the Second Edition</a> <a href="#buy" class="btn btn--secondary">Stay with the original</a>`
    : `<a href="#buy" class="btn btn--accent">Get the Second Edition</a> <a href="/books/${escapeHtml(original.slug)}/" class="text-small">I only want the basics: see the original</a>`;
  return `
    <section class="section bg-paper" aria-labelledby="editions-heading" id="editions">
      <div class="container content-column">
        <span class="eyebrow">Two editions</span>
        <h2 id="editions-heading" class="mt-2 mb-4">Which edition should you buy?</h2>
        <div style="overflow-x:auto;">
          <table style="width:100%;border-collapse:collapse;">
            <thead><tr><td style="${cell}"></td><th scope="col" style="${strong}">Original</th><th scope="col" style="${strong}">Second Edition</th></tr></thead>
            <tbody>
            ${rows}
            </tbody>
          </table>
        </div>
        <div class="mt-4" style="display:flex;flex-wrap:wrap;gap:var(--space-3);align-items:center;">${action}</div>
      </div>
    </section>`;
}
