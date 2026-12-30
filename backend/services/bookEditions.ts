/**
 * Books that exist in two editions, both on sale. Each edition is its own
 * product with its own page, price, files and buyers; this file only
 * holds what connects the two pages: a callout at the top of the older
 * edition's page, a short line on the newer one, and one comparison
 * section shown on both. Nothing renders unless both products are live,
 * so the link disappears by itself if either is ever unpublished.
 */
import { computeSaleState, type ProductRecord } from './productService';

export const GSE_ORIGINAL_SLUG = 'understanding-the-ghana-stock-exchange';
export const GSE_SECOND_EDITION_SLUG = 'understanding-the-ghana-stock-exchange-second-edition';

/** The other edition of this book, or null when it only has one. */
export function otherEditionSlug(slug: string): string | null {
  if (slug === GSE_ORIGINAL_SLUG) return GSE_SECOND_EDITION_SLUG;
  if (slug === GSE_SECOND_EDITION_SLUG) return GSE_ORIGINAL_SLUG;
  return null;
}

type EditionProduct = Pick<
  ProductRecord,
  'slug' | 'title' | 'pricePesewas' | 'salePricePesewas' | 'saleEnabled' | 'saleStartsAt' | 'saleEndsAt'
>;

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** The price a buyer would pay right now, from the same sale rules checkout uses. */
function priceNow(product: EditionProduct): string {
  const sale = computeSaleState(product);
  const pesewas = sale.isActive ? sale.effectivePricePesewas : product.pricePesewas;
  return pesewas === null ? '' : `GH₵${(pesewas / 100).toFixed(2)}`;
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
          <h2 id="new-edition-heading" class="mb-1" style="color:#fff;font-size:1.25rem;line-height:1.3;">Now with all 37 companies on the exchange</h2>
          <p class="mb-0 text-small" style="color:rgba(255,255,255,0.85);">You are looking at the original edition. The new one adds a company directory, the 2026 dividend list and everything that changed this year.</p>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:var(--space-3);align-items:center;">
          <a href="${href}" class="btn btn--accent">See the Second Edition (${priceNow(second)})</a>
          <a href="#editions" style="color:#fff;text-decoration:underline;">Compare the two</a>
        </div>
      </div>
    </section>`;
}

/** One line under the title on the Second Edition's own page. */
export function renderOriginalEditionNote(): string {
  return `<p class="text-small mb-2" data-original-edition-note><strong>Second Edition, December 2026.</strong> The original is still on sale. <a href="#editions">Compare the two</a>.</p>`;
}

const COMPARISON: readonly (readonly [string, string, string])[] = [
  ['Best if you want', 'The basics and the steps to your first share', 'The same steps, plus a guide to every company'],
  ['Companies covered', 'About a dozen, as examples', 'All 37, one by one'],
  ['Who paid dividends in 2026', 'Not covered', 'Full list, compared with share prices'],
  ['Who joined and left', 'Not covered', 'Covered, to December 2026'],
  ['Lessons from 2026', 'Not covered', 'In six chapters'],
  ['14 step-by-step chapters', 'Yes', 'Yes, updated'],
  ['PDF, phone PDF and EPUB', 'Yes', 'Yes'],
];

/** "Which edition should you buy?", shown on both pages. */
export function renderEditionComparison(original: EditionProduct, second: EditionProduct, viewingSlug: string): string {
  const cell = 'padding:var(--space-2) var(--space-3);border-bottom:1px solid var(--color-border);text-align:left;vertical-align:top;';
  const strong = `${cell}font-weight:600;`;
  const rows = [...COMPARISON, ['Price today', priceNow(original), priceNow(second)] as const]
    .map(([label, first, newer]) => `<tr><th scope="row" style="${cell}font-weight:500;">${label}</th><td style="${cell}">${first}</td><td style="${strong}">${newer}</td></tr>`)
    .join('\n            ');
  const onOriginal = viewingSlug === original.slug;
  const action = onOriginal
    ? `<a href="/books/${escapeHtml(second.slug)}/" class="btn btn--accent">Get the Second Edition</a> <a href="#buy" class="btn btn--secondary">Stay with the original</a>`
    : `<a href="#buy" class="btn btn--accent">Get the Second Edition</a> <a href="/books/${escapeHtml(original.slug)}/" class="btn btn--secondary">See the original edition</a>`;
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
        <div class="mt-4 mb-4" style="display:flex;flex-wrap:wrap;gap:var(--space-3);">${action}</div>
        <p class="text-secondary text-small mb-0"><strong>Already own the original?</strong> The two editions are sold separately. Two facts in your Chapter 2 have since been corrected: the exchange opened in 1990 with eleven listed companies, not eight, and the Ghana Fixed Income Market operates under the exchange's licence, not apart from it.</p>
      </div>
    </section>`;
}
