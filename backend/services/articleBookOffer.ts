/**
 * The book offered inside a blog article.
 *
 * In December 2026, 22 of the 37 articles had no link to any book. The
 * offer is chosen from the article's own slug, so new articles get one
 * without anyone remembering to add it; the title, price and cover are
 * read live from the product.
 *
 * Treasury bill articles offer the Ghana Stock Exchange book for now:
 * Treasury Bills Made Simple quotes 2024 rates as if they were current,
 * and should not be promoted until the file is corrected.
 */

import type { Env } from '../worker/env';
import type { Logger } from '../utils/logger';
import { computeSaleState, displayCoverUrl, getProductBySlug, isPurchasableStatus } from './productService';

interface Offer {
  productSlug: string;
  heading: string;
  copy: string;
  inlineLead: string;
}

const GSE_BOOK = 'understanding-the-ghana-stock-exchange';

const SHARES_OFFER: Offer = {
  productSlug: GSE_BOOK,
  heading: 'Ready to learn how to buy shares?',
  copy: 'The full step-by-step guide to the Ghana Stock Exchange: how shares work, how to open an account and buy, and the risks to understand first.',
  inlineLead: 'Want the whole process in one place?',
};

const TREASURY_BILL_OFFER: Offer = {
  productSlug: GSE_BOOK,
  heading: 'Curious about shares as well?',
  copy: 'Treasury bills are one way to put money to work. This guide explains how owning shares in companies on the Ghana Stock Exchange works, and the risks to understand first.',
  inlineLead: 'Curious how shares compare with treasury bills?',
};

const FIXED_DEPOSIT_OFFER: Offer = {
  productSlug: 'fixed-deposits-in-ghana',
  heading: 'Before you lock your money away',
  copy: 'Read the full guide to fixed deposits in Ghana, so you know what you are agreeing to before you sign.',
  inlineLead: 'Planning to open a fixed deposit?',
};

export function chooseOffer(articleSlug: string): Offer {
  // "treasury-bills-vs-fixed-deposits" is a treasury bill article, so the topic named first wins.
  const treasury = articleSlug.indexOf('treasury-bill');
  const deposit = articleSlug.indexOf('fixed-deposit');
  if (deposit !== -1 && (treasury === -1 || deposit < treasury)) return FIXED_DEPOSIT_OFFER;
  if (treasury !== -1) return TREASURY_BILL_OFFER;
  return SHARES_OFFER;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function cedis(pesewas: number): string {
  const amount = pesewas / 100;
  return `GH₵${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
}

/** Puts a one-line link before the third section heading, for readers who never reach the end. Short articles, and articles that already link to a book, are left alone. */
export function insertInlineOffer(body: string, inlineHtml: string): string {
  if (body.includes('/books/')) return body;
  const headings = [...body.matchAll(/<h2[\s>]/gi)];
  if (headings.length < 4) return body;
  const at = headings[2].index;
  return `${body.slice(0, at)}${inlineHtml}${body.slice(at)}`;
}

export interface ArticleOfferHtml {
  inline: string;
  card: string;
}

/** Null when the book is not on sale or cannot be read. An article must always render, with or without an offer. */
export async function renderArticleOffer(env: Env, logger: Logger, articleSlug: string): Promise<ArticleOfferHtml | null> {
  const offer = chooseOffer(articleSlug);
  try {
    const product = await getProductBySlug(env, offer.productSlug);
    if (!product || !isPurchasableStatus(product.status) || product.pricePesewas === null) return null;

    const sale = computeSaleState(product);
    const price = cedis(sale.isActive && sale.effectivePricePesewas !== null ? sale.effectivePricePesewas : product.pricePesewas);
    const regular = sale.isActive ? ` <s class="article-offer__was">${cedis(product.pricePesewas)}</s>` : '';
    const href = `/books/${encodeURIComponent(product.slug)}/`;
    const title = escapeHtml(product.title);
    const coverUrl = displayCoverUrl(product);
    const cover = coverUrl
      ? `<img class="article-offer__cover" src="${escapeHtml(coverUrl)}" alt="" width="120" height="160" loading="lazy" decoding="async">`
      : '';

    // data-feature-cta is already counted by js/components/analytics.js,
    // together with the page path, so clicks show up per article.
    return {
      inline: `<p class="article-offer-inline"><strong>${offer.inlineLead}</strong> <a href="${href}" data-feature-cta>See ${title}</a> (${price}).</p>`,
      card: `
        <aside class="article-offer" aria-labelledby="article-offer-heading">
          ${cover}
          <div>
            <h2 id="article-offer-heading" class="article-offer__heading">${offer.heading}</h2>
            <p class="article-offer__title">${title}</p>
            <p class="article-offer__copy">${offer.copy}</p>
            <div class="article-offer__action">
              <a href="${href}" class="btn btn--accent" data-feature-cta>See the book</a>
              <span class="article-offer__price">${price}${regular}</span>
            </div>
          </div>
        </aside>`,
    };
  } catch (err) {
    logger.error('article_offer.failed', { articleSlug, error: err instanceof Error ? err.message : String(err) });
    return null;
  }
}
