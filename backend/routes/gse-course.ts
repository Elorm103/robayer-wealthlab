/**
 * GET /gse-course/ — signup page for the free 5-day email course
 * "Buy Your First GSE Share" (services/emailCourseService.ts).
 *
 * Same arrangement as routes/free-guide.ts: owned by its own Workers
 * Route, rendered here, and the form is the ordinary newsletter form.
 * newsletterService.ts recognises the /gse-course/ source and enrols
 * the subscriber in the course instead of sending the generic welcome.
 *
 * The book named at the bottom is read live from the products table, so
 * a rename or price change never leaves this page stale.
 */

import type { Env } from '../worker/env';
import type { Logger } from '../utils/logger';
import * as productService from '../services/productService';
import { escapeHtml, htmlResponse, renderShell } from './free-guide';

const SITE_ORIGIN = 'https://robayerwealthlab.com';
const BOOK_SLUG = 'understanding-the-ghana-stock-exchange';
const FALLBACK_BOOK_TITLE = 'Understanding the Ghana Stock Exchange';

const TITLE = 'Buy Your First GSE Share: Free 5-Day Email Course | Robayer WealthLab';
const DESCRIPTION =
  'A free 5-day email course for Ghanaians: what a share is, who the GSE, SEC, CSD and brokers are, how to open your account, and how to place your first order. One short lesson each morning.';

const DAYS: Array<{ title: string; detail: string }> = [
  { title: 'What you really own when you buy a share', detail: 'Dividends, price changes, and the one rule about which money never goes into shares.' },
  { title: 'The four players behind every trade', detail: 'The GSE, the SEC, the CSD and your broker, and how to check a firm is licensed.' },
  { title: 'Opening your CSD and trading account', detail: 'What documents you need, why there is no fixed minimum, and five questions to ask any broker.' },
  { title: 'Placing your first order', detail: 'Market and limit orders, and the simple sum that stops fees from eating a small order.' },
  { title: 'After you buy', detail: 'Reading prices and the GSE-CI calmly, spreading your money out, and five beginner mistakes.' },
];

const FAQ_QA: Array<{ q: string; a: string }> = [
  { q: 'Is the course really free?', a: 'Yes. No payment and no card details. You only need an email address.' },
  {
    q: 'How does it arrive?',
    a: 'Lesson 1 arrives within a few minutes of signing up. The next four arrive one each morning. Each takes about five minutes to read. Check your spam folder if lesson 1 has not arrived.',
  },
  { q: 'How much money do I need to start investing?', a: 'There is no fixed minimum to open a CSD and trading account. Lesson 4 shows how broker fees affect very small orders, so you can choose a sensible first amount.' },
  { q: 'Will you tell me which shares to buy?', a: 'No. This is financial education, not licensed financial advice. The course teaches how the process works so you can make your own decisions.' },
  { q: 'Can I stop the emails?', a: 'Yes. Every email has a one-click unsubscribe link, and you can unsubscribe at any time.' },
];

function faqJsonLd(): string {
  return `
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
      ${FAQ_QA.map((qa) => `{ "@type": "Question", "name": ${JSON.stringify(qa.q)}, "acceptedAnswer": { "@type": "Answer", "text": ${JSON.stringify(qa.a)} } }`).join(',\n      ')}
    ]
  }
  </script>`;
}

function signupForm(id: string, label: string): string {
  return `<form class="stack gap-3" data-newsletter-form data-confirmation-message="You're in. Lesson 1 is on its way to your inbox now." novalidate aria-label="${escapeHtml(label)}">
              <div class="cluster gap-2">
                <label for="${id}" class="sr-only">Email address</label>
                <input type="email" id="${id}" class="field__input newsletter-band__input" placeholder="name@example.com" autocomplete="email" required>
                <button type="submit" class="btn btn--accent">Start the Free Course</button>
              </div>
              <span class="field__error" hidden>Enter a valid email to start the course.</span>
            </form>`;
}

async function renderGseCourseIndex(env: Env): Promise<Response> {
  const book = await productService.getProductBySlug(env, BOOK_SLUG);
  const bookTitle = book?.title ?? FALLBACK_BOOK_TITLE;

  const body = `
    <section class="hero hero--free-guide">
      <div class="container content-column">
        <span class="eyebrow eyebrow--gold hero__eyebrow">Free 5-day email course</span>
        <h1 class="hero__title">Buy your first GSE share</h1>
        <p class="hero__subtitle">Five short lessons, one each morning, that take you from &ldquo;I don't know where to start&rdquo; to knowing exactly how to open an account and place your first order on the Ghana Stock Exchange.</p>
        <p class="free-guide-hero__emphasis">Plain English. Ghana-specific. No tips, no hype.</p>
        ${signupForm('gse-course-email', 'Start the free GSE course')}
        <p class="text-secondary text-small mt-2">Free. One email a day for five days, then our newsletter. Unsubscribe any time.</p>
      </div>
    </section>

    <section class="section bg-sand" aria-labelledby="days-heading">
      <div class="container content-column">
        <span class="eyebrow text-center">The five lessons</span>
        <h2 id="days-heading" class="mt-2 mb-4 text-center">What arrives each morning</h2>
        <ol class="toc">
          ${DAYS.map(
            (day, i) =>
              `<li class="toc__item"><span class="toc__number numeric" aria-hidden="true">${i + 1}</span><span class="toc__title"><strong>Day ${i + 1}: ${escapeHtml(day.title)}</strong><br><span class="text-secondary text-small">${escapeHtml(day.detail)}</span></span></li>`
          ).join('\n          ')}
        </ol>
        <p class="text-secondary text-small mt-4 text-center">Every lesson ends with one small, practical step, so by Day 5 you have compared brokers, know your fees and have a written plan.</p>
      </div>
    </section>

    <section class="section" aria-labelledby="who-heading">
      <div class="container content-column">
        <span class="eyebrow text-center">Who it's for</span>
        <h2 id="who-heading" class="mt-2 mb-4 text-center">Made for first-time investors in Ghana</h2>
        <ul class="stack gap-2">
          <li class="check-item"><svg class="icon check-item__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l4 4 10-10"/></svg><span class="check-item__text">You have heard about the stock market but never bought a share.</span></li>
          <li class="check-item"><svg class="icon check-item__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l4 4 10-10"/></svg><span class="check-item__text">You already use Treasury Bills or savings and want to understand shares too.</span></li>
          <li class="check-item"><svg class="icon check-item__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l4 4 10-10"/></svg><span class="check-item__text">You want to know how it works before you trust anyone with your money.</span></li>
        </ul>
      </div>
    </section>

    <section class="section bg-sand" aria-labelledby="faq-heading">
      <div class="container content-column">
        <span class="eyebrow text-center">Questions</span>
        <h2 id="faq-heading" class="mt-2 mb-5 text-center">Frequently asked questions</h2>
        <div class="faq">
          ${FAQ_QA.map((qa) => `<details class="faq__item"><summary class="faq__question">${escapeHtml(qa.q)}<span class="faq__icon" aria-hidden="true"></span></summary><p class="faq__answer">${escapeHtml(qa.a)}</p></details>`).join('\n          ')}
        </div>
      </div>
    </section>

    <section class="section bg-navy" aria-labelledby="book-heading">
      <div class="container feature-banner">
        <div class="book-card__cover book-card__cover--compact" aria-hidden="true"></div>
        <div>
          <span class="eyebrow feature-banner__eyebrow">Want the full picture now?</span>
          <h2 id="book-heading" class="mt-2 mb-2 feature-banner__title">${escapeHtml(bookTitle)}</h2>
          <p class="mb-4 feature-banner__copy">The course covers the essential steps. The book goes further in 14 chapters: how companies list and raise money, dividends, bonus and rights issues, risk, and building your first portfolio.</p>
          <a href="/books/${BOOK_SLUG}/" class="btn btn--primary">See the book</a>
        </div>
      </div>
    </section>

    <section class="section--tight">
      <div class="container content-column">
        <p class="alert alert--warning">Robayer WealthLab provides financial education, not licensed financial advice. This course does not recommend any share, broker or investment. Share prices can fall as well as rise. Consider your own circumstances before investing.</p>
      </div>
    </section>

    <section class="section section--tight">
      <div class="container">
        <div class="newsletter-band">
          <div>
            <h2 class="mb-2">Start tomorrow morning</h2>
            <p>Lesson 1 arrives in minutes. The rest arrive one each morning.</p>
          </div>
          ${signupForm('gse-course-email-2', 'Start the free GSE course')}
        </div>
      </div>
    </section>`;

  const breadcrumb = `
  <nav class="breadcrumbs container" aria-label="Breadcrumb">
    <a href="/">Home</a><span class="breadcrumbs__separator" aria-hidden="true">/</span><span aria-current="page">Free GSE Course</span>
  </nav>`;

  const breadcrumbJsonLd = `
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": ${JSON.stringify(SITE_ORIGIN + '/')} },
      { "@type": "ListItem", "position": 2, "name": "Free GSE Course", "item": ${JSON.stringify(SITE_ORIGIN + '/gse-course/')} }
    ]
  }
  </script>`;

  return htmlResponse(
    renderShell({
      title: TITLE,
      description: DESCRIPTION,
      canonical: `${SITE_ORIGIN}/gse-course/`,
      ogImage: `${SITE_ORIGIN}/assets/branding/social/og-image.jpg`,
      extraHead: breadcrumbJsonLd + faqJsonLd(),
      breadcrumb,
      bodyContent: body,
      scripts: ['/js/main.js?v=e37faf0861'],
    }),
    200
  );
}

export async function handleGseCourseIndex(_request: Request, env: Env, _logger: Logger): Promise<Response> {
  return renderGseCourseIndex(env);
}

/** /gse-course without the trailing slash. */
export async function handleGseCourseRedirect(request: Request): Promise<Response> {
  const url = new URL(request.url);
  url.pathname = '/gse-course/';
  return Response.redirect(url.toString(), 301);
}
