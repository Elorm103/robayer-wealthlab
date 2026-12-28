/**
 * Commerce Service — Version 1.2 Sprint 2.3 (Commerce Foundation),
 * extended Sprint 2.4 (Payment Verification).
 *
 * Checkout (Sprint 2.3):
 *   1. Validate the requested product against the Product Platform
 *      (productCatalogService.ts) — price/currency/status all come
 *      from there, never from the request.
 *   2. Create an internal purchase session + reference in D1, before
 *      any payment provider is contacted.
 *   3. Ask the configured payment provider (services/payments/) to
 *      prepare a checkout session.
 *   4. Record the result and return the checkout URL.
 *
 * Webhook verification (Sprint 2.4, handlePaymentWebhook()):
 *   1. Record the webhook delivery in payment_transactions
 *      (idempotency layer 1 — see "Idempotency" below).
 *   2. Look up the purchase_sessions row by reference.
 *   3. Reject if not found, already resolved, or expired.
 *   4. For charge.success: call the provider's OWN verifyPayment() —
 *      never trust the webhook payload's business fields directly —
 *      and cross-check status/amount/currency/metadata against the
 *      LOCKED values recorded at checkout time, plus a fresh
 *      product-still-valid check.
 *   5. Atomically transition the session to 'verified' (idempotency
 *      layer 2 — a status-gated conditional UPDATE).
 *
 * Never issues a download (Sprint 2.5) — see
 * docs/payment-verification.md for the full lifecycle, state machine,
 * and trust-boundary reasoning.
 */

import type { Env } from '../worker/env';
import type { Logger } from '../utils/logger';
import { fetchCatalogProduct, isPurchasable } from './productCatalogService';
import { isValidEmail } from '../utils/validation';
import { getPaymentProvider } from './payments';
import { formatPurchaseReference } from '../utils/purchaseReference';
import { generateDownloadToken } from '../utils/downloadToken';
import { buildFulfilmentUrl } from '../utils/fulfilmentUrl';
import { fulfilPurchase } from './fulfilmentService';
import { findOrCreateCustomer } from './customer/identityService';
import { createOrderArtifacts } from './orders/orderService';
import { validateCoupon, redeemCoupon, checkFirstPurchaseOnlyViolation } from './couponService';
import { dispatchPurchase } from './analytics/conversionDispatchService';
import { paystackKeyToDataClassification } from '../utils/paystackEnvironment';
import { resolveAffiliateForCheckout } from './affiliateAttributionService';
import { recordCommission } from './affiliateCommissionService';

/** A pending session outlives a genuinely slow checkout, but doesn't sit "pending" forever if the visitor abandons it — see docs/commerce-foundation.md. */
const PURCHASE_SESSION_TTL_MINUTES = 30;

/**
 * Version 3.0.2 Milestone M1 — the Terms of Service / License Agreement
 * versions a checkout locks acceptance against. Server-stamped, never
 * client-supplied (the same "never trust the client for anything that
 * matters" discipline this file already applies to price/currency) —
 * see legal/terms-of-use/index.html and legal/license-agreement/index.html.
 * Bump these constants (and note the change in the M1 documentation)
 * whenever either document's substance changes; a past purchase's
 * locked version must never silently drift to match a newer document.
 */
const CURRENT_TERMS_VERSION = 'v1.0';
const CURRENT_LICENSE_VERSION = 'v1.0';

export type CommerceErrorCode = 'PRODUCT_NOT_FOUND' | 'PRODUCT_NOT_ACTIVE' | 'PAYSTACK_API_ERROR' | 'CONSENT_REQUIRED' | 'COUPON_INVALID' | 'VALIDATION_ERROR';

/**
 * Thrown for every expected failure in this service. routes/checkout.ts
 * catches this and maps `code`/`message` directly onto the standard API
 * envelope — `message` is always safe to show a visitor as-is (never a
 * raw exception or internal detail), per docs/commerce-foundation.md's
 * "Never expose internal error messages" rule.
 */
export class CommerceError extends Error {
  code: CommerceErrorCode;
  constructor(code: CommerceErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export interface CreateCheckoutSessionInput {
  /** The Product Platform's `slug` — the wire field is named `productId` (matching the sprint brief's contract); there is no separate numeric product ID in this project's architecture, see docs/commerce-foundation.md. */
  productSlug: unknown;
  /**
   * Milestone M1 consent capture — see
   * docs/v3.0.2-commerce-architecture-blueprint.md's ratified Checkout
   * Architecture. Both required: `true` means the visitor clicked Buy
   * with the Terms/License consent statement visibly attached (see
   * js/components/buy-button.js) — this is a purchase-time consent
   * record, not a typed form field, so ADR-002's zero-form-checkout
   * decision is unchanged. `marketingOptIn` is the one genuinely
   * optional, separately-rendered checkbox — defaults to `false`
   * (opt-out) if omitted or not strictly `true`.
   */
  termsAccepted: unknown;
  licenseAccepted: unknown;
  marketingOptIn: unknown;
  /**
   * Version 3.2 Milestone M4 (Commerce & Trust Foundations) — a code,
   * never a price. `null`/absent means no coupon. See
   * docs/v3.2-m4c-amendment-2-coupon-security-review.md.
   */
  couponCode: string | null;
  /**
   * Version 3.4.3 Milestone M6.3 (Production Authentication & Email
   * Recovery) — a real, buyer-provided email is now required before
   * checkout starts, not left to the payment provider's own hosted
   * page to collect. A live production purchase proved that
   * assumption false for the mobile_money channel: Paystack never
   * prompts for/returns a different email there, so relying on it
   * alone meant zero real customers were ever reachable by email,
   * could ever set a password, sign in, or leave a review. See
   * services/payments/paystackProvider.ts's updated header comment for
   * the full trace.
   */
  customerEmail: unknown;
  /**
   * Version 5.0 (Customer Acquisition Phase 1, Event Match Quality) —
   * read by routes/checkout.ts from the real customer request itself
   * (CF-Connecting-IP / User-Agent headers, `_fbc`/`_fbp` cookies
   * already set by js/components/meta-pixel.js's base Pixel script).
   * This is the one point in the whole purchase flow with a direct
   * customer request — stored on the purchase_sessions row and
   * forwarded to Meta's Conversions API at verification time, since
   * the later Paystack webhook is a server-to-server call with no
   * customer request to read these from. All genuinely optional: a
   * visitor with an ad-blocker, or no CF-Connecting-IP in a given
   * environment, legitimately has none of these — never fabricated.
   */
  clientIpAddress: string | null;
  clientUserAgent: string | null;
  /** Approximate location from Cloudflare (migration 0066). For support and reports only; never sent to Meta. */
  clientCountry?: string | null;
  clientRegion?: string | null;
  clientCity?: string | null;
  fbc: string | null;
  fbp: string | null;
  /**
   * P0-C (Attribution Continuity) — forwarded by routes/checkout.ts
   * from the sessionStorage values js/components/analytics.js already
   * captures on the landing page, via buy-button.js. Already
   * sanitized (trimmed, length-capped, empty-string-to-null) by
   * utils/validation.ts's sanitizeUtmValue() before reaching here.
   * Campaign-level only — no ad-set/ad-level equivalent exists.
   */
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  /** Reliable Sales Funnel Measurement pass (migration 0046) — the 4th UTM dimension, e.g. "50_percent_offer". Same sanitize/forward path as the other three; never feeds attribution_confidence (a sub-dimension of an already-attributed campaign, not itself evidence of attribution). */
  utmContent: string | null;
  /**
   * Affiliate Programme: the `rwl_ref` attribution cookie's value, if
   * present, read by routes/checkout.ts exactly like fbc/fbp above (a
   * cookie on this same real customer request). A code, never an
   * affiliate id or a commission amount; resolveAffiliateForCheckout()
   * below re-validates it fully (real code, currently 'approved',
   * not a self-referral) before anything is locked onto the session.
   * See services/affiliateAttributionService.ts's own header comment
   * for the full last-click, 30-day attribution model.
   */
  affiliateRefCode: string | null;
  /**
   * Affiliate Programme 2.0 (Revenue Attribution) — the first-touch
   * `document.referrer` captured by js/components/analytics.js
   * alongside the UTM values above, forwarded the same way. Raw
   * evidence only (sanitized by utils/validation.ts's
   * sanitizeUtmValue() before reaching here); classifyAcquisitionSource()
   * below is the only place it's turned into a classification. `null`
   * covers both "no referrer" (a genuine direct-visit signal) and
   * "not yet captured this session" — see analytics.js.
   */
  referrer: string | null;
}

export interface CreateCheckoutSessionResult {
  purchaseReference: string;
  checkoutUrl: string;
}

export type AttributionConfidence = 'utm' | 'meta_click' | 'direct' | 'unknown';

/**
 * P0-C (Attribution Continuity) — server-computed only; routes/
 * checkout.ts never accepts a confidence value from the client, only
 * raw UTM values, so this is the one place attribution_confidence is
 * decided.
 *
 * Deliberately conservative: at the time this was written, the
 * checkout request carried UTM values and fbc but no referrer, so
 * there was no evidence anywhere in this codebase that could
 * positively confirm "direct" traffic (a visitor who typed the URL or
 * used a bookmark) versus simply "untracked" (arrived via a channel
 * this project doesn't instrument) — so this function returned
 * 'unknown' whenever neither UTM nor fbc was present, rather than
 * inventing a distinction the data couldn't support. See the P0-C
 * investigation report's Section F/N for that original reasoning.
 *
 * Affiliate Programme 2.0 (Revenue Attribution) has since added real
 * referrer capture (see classifyAcquisitionSource() below, which now
 * makes a genuine 'direct' determination) — but this narrower
 * attribution_confidence signal is left as-is deliberately, since
 * nothing in that work depends on changing it and the task's own
 * instruction was to preserve existing attribution behavior absent a
 * compelling reason to change it.
 */
function computeAttributionConfidence(hasUtm: boolean, fbc: string | null): AttributionConfidence {
  if (hasUtm) return 'utm';
  if (fbc) return 'meta_click';
  return 'unknown';
}

// ============================================================
// Affiliate Programme 2.0 (Revenue Attribution) — the unified 5-way
// acquisition-source classification (organic/paid/affiliate/direct/
// unknown), distinct from attribution_confidence above (a narrower
// "how sure are we" signal that predates this and is left untouched).
// Computed once, here, at the exact same point attribution_confidence
// already is, and locked onto purchase_sessions.acquisition_source —
// same "snapshot at checkout, never re-derived later" discipline as
// every other attribution field on this table.
//
// Documented model — last-eligible-touch, in this precedence order:
//   1. affiliate  — an explicit, currently-approved rwl_ref referral
//      (already re-validated by resolveAffiliateForCheckout() before
//      this function ever sees it as a resolved affiliateId, not a
//      raw code). Wins outright per the task's own stated model
//      ("Explicit affiliate referral takes precedence").
//   2. paid       — utm_medium matches a known paid-media value.
//   3. organic    — utm_medium='organic'.
//   4. paid       — Meta/Facebook Attribution Fix: the _fbc cookie is
//      present (a genuine ad-click proof, set by fbevents.js only when
//      the visit carried a real fbclid), even though no recognized
//      utm_medium survived to checkout. Checked before the referrer
//      guess below so a paid click that lost its UTM tag in transit
//      (an in-app browser, a non-tagged first-touch page) is never
//      indistinguishable from a genuinely organic facebook.com/
//      instagram.com referral.
//   5. organic    — the captured first-touch referrer's host matches a
//      known search engine or social platform with no paid tagging or
//      fbc evidence present.
//   6. direct     — no UTM at all AND an empty referrer: the visitor's
//      first page view of this session had no referring page (typed
//      URL, bookmark, app link) — a genuine, observable fact once
//      referrer is actually captured (see analytics.js's getUtm()),
//      not the "never returned" placeholder attribution_confidence
//      was stuck with before referrer capture existed.
//   7. unknown    — anything else: a referrer or utm_medium exists but
//      doesn't match a recognized pattern. Deliberately never guessed
//      into organic/paid/direct — "do not fabricate attribution" per
//      this feature's own design brief.
// ============================================================

export type AcquisitionSource = 'organic' | 'paid' | 'affiliate' | 'direct' | 'unknown';

const PAID_UTM_MEDIUMS = new Set(['cpc', 'ppc', 'paid', 'paid_social', 'paidsocial', 'display', 'cpm']);
const ORGANIC_REFERRER_HOSTS = [
  'google.', 'bing.', 'yahoo.', 'duckduckgo.', 'baidu.', 'yandex.', // search engines
  'facebook.com', 'instagram.com', 'tiktok.com', 'youtube.com', 'twitter.com', 'x.com', 'linkedin.com', 'pinterest.com', // social, when not explicitly paid-tagged
];

function classifyReferrerHost(referrer: string | null): 'organic' | 'unknown' | 'none' {
  if (!referrer) return 'none';
  let host: string;
  try {
    host = new URL(referrer).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return 'unknown'; // not a parseable absolute URL - real evidence exists, just not usable evidence
  }
  return ORGANIC_REFERRER_HOSTS.some((known) => host === known || host.endsWith(`.${known}`) || host.startsWith(known)) ? 'organic' : 'unknown';
}

export function classifyAcquisitionSource(input: { affiliateId: number | null; utmMedium: string | null; referrer: string | null; fbc: string | null }): AcquisitionSource {
  if (input.affiliateId !== null) return 'affiliate';

  const medium = input.utmMedium?.toLowerCase().trim() ?? null;
  if (medium && PAID_UTM_MEDIUMS.has(medium)) return 'paid';
  if (medium === 'organic') return 'organic';

  // Meta/Facebook Attribution Fix — a genuine Meta ad-click signal
  // (the _fbc cookie, set by fbevents.js only when the visit carried a
  // real fbclid) outranks the referrer-host guess below. Without this,
  // a paid click that reaches checkout with no recognized utm_medium
  // (UTM lost in transit — an in-app browser, a non-UTM-tagged
  // first-touch page) falls through to classifyReferrerHost() and is
  // indistinguishable from a genuinely organic facebook.com/
  // instagram.com referral. Checked after both UTM branches (an
  // explicit paid or organic UTM is always stronger evidence than a
  // cookie's mere presence) and before the referrer fallback (a real
  // ad-click proof always outranks a generic host guess).
  if (input.fbc) return 'paid';

  const referrerClass = classifyReferrerHost(input.referrer);
  if (referrerClass === 'organic') return 'organic';
  if (referrerClass === 'none' && !medium) return 'direct';
  return 'unknown';
}

export async function createCheckoutSession(
  env: Env,
  logger: Logger,
  input: CreateCheckoutSessionInput
): Promise<CreateCheckoutSessionResult> {
  const product = await fetchCatalogProduct(env, input.productSlug);
  if (!product) {
    throw new CommerceError('PRODUCT_NOT_FOUND', 'This product could not be found.');
  }
  if (!isPurchasable(product)) {
    // One generic message regardless of *why* it's unpurchasable
    // (draft/archived/coming-soon/free) — never reveals internal
    // product state through an error message. See
    // docs/commerce-foundation.md's "Security" section.
    throw new CommerceError('PRODUCT_NOT_ACTIVE', "This product isn't available for purchase right now.");
  }

  // Server-side re-validation — never trust the client's own gating of
  // the Buy button (js/components/buy-button.js already blocks the
  // click client-side, but that is a UX convenience, never the actual
  // enforcement). Strict `=== true`: anything else (missing, a string,
  // a falsy value) is treated as not accepted.
  if (input.termsAccepted !== true || input.licenseAccepted !== true) {
    throw new CommerceError('CONSENT_REQUIRED', 'Please accept the Terms of Service and License Agreement to continue.');
  }
  const marketingOptIn = input.marketingOptIn === true;

  // Version 3.4.3 Milestone M6.3 — a real email is now required before
  // a payment provider is ever contacted (see CreateCheckoutSessionInput's
  // own doc comment for why). Same "never trust the client's own
  // gating" discipline as termsAccepted/licenseAccepted above: routes/
  // checkout.ts already checks this shape, but the actual enforcement
  // lives here.
  if (!isValidEmail(input.customerEmail)) {
    throw new CommerceError('VALIDATION_ERROR', 'A valid email address is required to continue.');
  }
  const customerEmail = (input.customerEmail as string).trim().toLowerCase();

  // product.effectivePrice is a plain display number (e.g. 39 for
  // GH₵39) — converted to the smallest currency unit only here, at the
  // one point that actually calls a payment provider. See
  // docs/paystack-integration.md's "Currency: subunits, not display
  // prices" for why this conversion is isolated to one place.
  //
  // Version 3.4.2 Milestone M6.2 (Dynamic Pricing) - reads
  // effectivePrice, not price: productCatalogService.ts's own
  // fetchCatalogProduct() already computes whether a sale is active
  // right now and returns whichever price actually applies, so this is
  // the one and only place that decision needs to be honored for
  // checkout to charge the sale price during a sale.
  const originalAmountPesewas = Math.round((product.effectivePrice as number) * 100);
  const currency = product.currency as string;

  // Version 3.2 Milestone M4 (Commerce & Trust Foundations) — the
  // discount, if any, is computed and validated here, BEFORE any
  // amount is locked or sent to the payment provider. couponId/
  // discountPesewas are then locked onto the purchase_sessions row
  // alongside the already-discounted amountPesewas, so the existing
  // webhook amount-verification check (unchanged) automatically
  // compares against the correct, discounted value. See
  // docs/v3.2-m4c-amendment-2-coupon-security-review.md.
  let couponId: number | null = null;
  let discountPesewas = 0;
  if (input.couponCode) {
    const couponResult = await validateCoupon(env, input.couponCode, product.slug, originalAmountPesewas);
    if (!couponResult.valid) {
      throw new CommerceError('COUPON_INVALID', 'This coupon is invalid or could not be applied.');
    }
    couponId = couponResult.couponId;
    discountPesewas = couponResult.discountPesewas;
  }
  const amountPesewas = originalAmountPesewas - discountPesewas;

  // P0-C (Attribution Continuity) — see computeAttributionConfidence()'s
  // own doc comment for why 'direct' is never returned by this call.
  const hasUtm = input.utmSource !== null || input.utmMedium !== null || input.utmCampaign !== null;
  const attributionConfidence = computeAttributionConfidence(hasUtm, input.fbc);

  // Affiliate Programme: resolved and locked onto the session now,
  // same "never re-derived later" discipline as coupon_id/
  // discountPesewas above. A commission is only ever actually WRITTEN
  // at payment verification (completeVerifiedPurchase() below), never
  // here; see affiliateCommissionService.ts's recordCommission() for
  // why (a checkout session can be abandoned and never paid).
  let affiliateId: number | null = null;
  let affiliateCommissionPercent: number | null = null;
  if (input.affiliateRefCode) {
    // resolveAffiliateForCheckout() needs the numeric products.id (the
    // affiliate_commissions/affiliate_product_rates FK target), distinct
    // from CatalogProduct.id above, which is the string product_id
    // (e.g. "prod-xxx") locked into Paystack metadata.
    const productRow = await env.DB.prepare(`SELECT id FROM products WHERE slug = ?`).bind(product.slug).first<{ id: number }>();
    if (productRow) {
      const affiliateResolution = await resolveAffiliateForCheckout(env, input.affiliateRefCode, productRow.id, customerEmail);
      if (affiliateResolution.attributed) {
        affiliateId = affiliateResolution.affiliateId;
        affiliateCommissionPercent = affiliateResolution.commissionPercent;
      }
    }
  }

  // Affiliate Programme 2.0 (Revenue Attribution) — computed from the
  // SAME resolved affiliateId locked above (never the raw, unvalidated
  // affiliateRefCode), so a self-referral or a stale/unapproved code
  // that failed resolveAffiliateForCheckout() never gets 'affiliate'
  // credit here either. See classifyAcquisitionSource()'s own doc
  // comment for the full precedence model.
  const acquisitionSource = classifyAcquisitionSource({
    affiliateId,
    utmMedium: input.utmMedium,
    referrer: input.referrer,
    fbc: input.fbc,
  });

  const session = await insertPurchaseSession(env, {
    productSlug: product.slug,
    productId: product.id,
    productVersion: product.version,
    productTitle: product.title,
    amountPesewas,
    currency,
    marketingOptIn,
    couponId,
    discountPesewas,
    customerEmail,
    clientIpAddress: input.clientIpAddress,
    clientUserAgent: input.clientUserAgent,
    clientCountry: input.clientCountry ?? null,
    clientRegion: input.clientRegion ?? null,
    clientCity: input.clientCity ?? null,
    fbc: input.fbc,
    fbp: input.fbp,
    utmSource: input.utmSource,
    utmMedium: input.utmMedium,
    utmCampaign: input.utmCampaign,
    utmContent: input.utmContent,
    attributionConfidence,
    acquisitionSource,
    affiliateId,
    affiliateCommissionPercent,
  });

  // Free Redemption (100% coupon) — GREEN-rated, narrowly-scoped
  // implementation (see the read-only risk assessment this followed).
  // Triggers ONLY when the server's own math above
  // (originalAmountPesewas - discountPesewas — never a client-supplied
  // value) lands on EXACTLY zero, never `<= 0`. A 99%-discount coupon,
  // or any other amount, falls straight through to the unmodified
  // Paystack flow below.
  //
  // Paystack is never contacted for a transaction with nothing to
  // charge. Instead this reuses, byte-for-byte unmodified,
  // completeVerifiedPurchase() — the exact same function
  // handlePaymentWebhook() and adminReprocessPurchase() already call —
  // via the same atomic verifySessionAtomic() transition every other
  // completion path already uses. Every downstream effect (customer
  // provisioning, coupon redemption, order/license/receipt creation,
  // Library entitlement via fulfilPurchase()) is therefore identical to
  // a real paid purchase, because it IS the same code, not a
  // reimplementation of it.
  //
  // provider_status is recorded as 'zero_value', never 'success'
  // (Paystack's own vocabulary) — this purchase was never confirmed BY
  // Paystack, and this column must never claim otherwise. Affiliate
  // commission (if session.affiliateId is set) and the Meta Purchase
  // dispatch inside completeVerifiedPurchase() are deliberately left
  // completely untouched by this block — whether a GH₵0 sale should
  // credit either is an explicit, separate policy decision, not
  // something this change decides implicitly.
  if (amountPesewas === 0) {
    const verified = await verifySessionAtomic(env, session.id, customerEmail, 'zero_value');
    if (!verified) {
      // Should be unreachable: this exact session was inserted as
      // 'pending' by insertPurchaseSession() a moment ago, in this same
      // request, with no other writer able to touch it in between.
      // Treated as a hard failure rather than silently returning a
      // checkoutUrl for a purchase that never actually completed.
      logger.error('checkout.zero_value_verify_failed', { purchaseReference: session.purchaseReference });
      await markPurchaseSessionFailed(env, session.id);
      throw new CommerceError('PAYSTACK_API_ERROR', 'We could not complete your free order right now. Please try again shortly.');
    }

    const verifiedSession = await getPurchaseSessionByReference(env, session.purchaseReference);
    if (!verifiedSession) {
      logger.error('checkout.zero_value_session_missing', { purchaseReference: session.purchaseReference });
      throw new CommerceError('PAYSTACK_API_ERROR', 'We could not complete your free order right now. Please try again shortly.');
    }

    await completeVerifiedPurchase(env, logger, verifiedSession, { customerEmail }, product, session.purchaseReference);

    // The same page a real Paystack payment redirects back to — this
    // page already handles being loaded directly (it only ever reads
    // ?ref= and polls fulfilment status), so no frontend change is
    // needed for this to work. js/components/buy-button.js redirects to
    // whatever checkoutUrl the API returns without caring whether it's
    // Paystack's or this site's own.
    const callbackUrl = buildFulfilmentUrl(env.SITE_BASE_URL, session.purchaseReference, session.accessToken);
    await attachCheckoutResult(env, session.id, { checkoutUrl: callbackUrl, providerReference: null });

    logger.info('checkout.zero_value_completed', {
      purchaseReference: session.purchaseReference,
      productSlug: product.slug,
      couponId,
      acquisitionSource,
    });

    return { purchaseReference: session.purchaseReference, checkoutUrl: callbackUrl };
  }

  const provider = getPaymentProvider(env);

  let checkout;
  try {
    checkout = await provider.createCheckoutSession(
      {
        purchaseReference: session.purchaseReference,
        amountPesewas,
        currency,
        customerEmail,
        productTitle: product.title,
        productId: product.id,
        productSlug: product.slug,
        productVersion: product.version,
        // Sprint 2.4 builds the page this points to.
        callbackUrl: buildFulfilmentUrl(env.SITE_BASE_URL, session.purchaseReference, session.accessToken),
      },
      env
    );
  } catch (err) {
    logger.error('checkout.provider_error', {
      purchaseReference: session.purchaseReference,
      error: err instanceof Error ? err.message : String(err),
    });
    await markPurchaseSessionFailed(env, session.id);
    throw new CommerceError('PAYSTACK_API_ERROR', 'We could not start checkout right now. Please try again shortly.');
  }

  await attachCheckoutResult(env, session.id, checkout);

  logger.info('checkout.session_created', { purchaseReference: session.purchaseReference, productSlug: product.slug, amountPesewas, couponId, discountPesewas, attributionConfidence, acquisitionSource });

  return { purchaseReference: session.purchaseReference, checkoutUrl: checkout.checkoutUrl };
}

interface InsertPurchaseSessionInput {
  productSlug: string;
  productId: string;
  productVersion: string | null;
  productTitle: string;
  amountPesewas: number;
  currency: string;
  marketingOptIn: boolean;
  /** Version 3.2 Milestone M4 — both purely additive/nullable-or-defaulted; see migration 0020's own header comment. */
  couponId: number | null;
  discountPesewas: number;
  /**
   * Version 3.4.3 Milestone M6.3 — stored immediately at checkout
   * creation, before payment, so a pending/abandoned session and any
   * support lookup have a real email from the very start. Still
   * overwritten by the provider-confirmed email at verification time
   * whenever the provider actually offers one (see
   * verifySessionAtomic()'s own comment) — this is the floor, not the
   * final answer.
   */
  customerEmail: string;
  /** Version 5.0 (Customer Acquisition Phase 1, Event Match Quality) — see CreateCheckoutSessionInput's own doc comment. */
  clientIpAddress: string | null;
  clientUserAgent: string | null;
  clientCountry: string | null;
  clientRegion: string | null;
  clientCity: string | null;
  fbc: string | null;
  fbp: string | null;
  /** P0-C (Attribution Continuity) — see CreateCheckoutSessionInput's own doc comment and computeAttributionConfidence(). */
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  /** Reliable Sales Funnel Measurement pass (migration 0046) — see CreateCheckoutSessionInput's own doc comment. */
  utmContent: string | null;
  attributionConfidence: AttributionConfidence;
  /** Affiliate Programme 2.0 (Revenue Attribution) — see classifyAcquisitionSource()'s own doc comment. Migration 0060 defaults the column to 'unknown', but this is always passed explicitly, computed fresh at the same point attributionConfidence is. */
  acquisitionSource: AcquisitionSource;
  /** Affiliate Programme: both null together, or both set together; see createCheckoutSession()'s own affiliateResolution block above. */
  affiliateId: number | null;
  affiliateCommissionPercent: number | null;
}

/**
 * Two-step insert: the row is created first (with a NULL
 * purchase_reference) to obtain its own D1 AUTOINCREMENT id, then
 * updated with the formatted reference computed from that id — see
 * backend/utils/purchaseReference.ts. NULL (rather than a placeholder
 * string like '') is what makes this race-free: SQLite's UNIQUE
 * constraint never treats two NULLs as duplicates, so two purchase
 * sessions being created in the same instant can never collide during
 * the brief window before each gets its real reference.
 *
 * Terms/License consent is stamped here too — `termsAccepted`/
 * `licenseAccepted` were already validated `=== true` by the caller,
 * so acceptance is unconditional at this point; only the *version*
 * being agreed to (CURRENT_TERMS_VERSION/CURRENT_LICENSE_VERSION) and
 * the timestamp are recorded, same snapshot-at-checkout-time discipline
 * this table already applies to price/title/version.
 */
async function insertPurchaseSession(env: Env, input: InsertPurchaseSessionInput): Promise<{ id: number; purchaseReference: string; accessToken: string }> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + PURCHASE_SESSION_TTL_MINUTES * 60_000);
  // Security remediation (Critical Finding C1) — minted once, here,
  // for every new purchase; see migration 0061's own header comment
  // and entitlementService.ts's verifyGuestAccessToken(). Same
  // generator already trusted for download_tokens.token (256 bits via
  // Web Crypto), reused rather than inventing a second mechanism.
  const accessToken = generateDownloadToken();

  const inserted = await env.DB.prepare(
    `INSERT INTO purchase_sessions
       (purchase_reference, product_slug, product_id, product_version, product_title, amount_pesewas, currency, status, provider, expires_at,
        terms_accepted_at, terms_version, license_accepted_at, license_version, marketing_opt_in, coupon_id, discount_pesewas, customer_email,
        client_ip_address, client_user_agent, fbc, fbp, utm_source, utm_medium, utm_campaign, utm_content, attribution_confidence,
        acquisition_source, affiliate_id, affiliate_commission_percent, data_classification, access_token,
        client_country, client_region, client_city)
     VALUES (NULL, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, datetime('now'), ?, datetime('now'), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      input.productSlug,
      input.productId,
      input.productVersion,
      input.productTitle,
      input.amountPesewas,
      input.currency,
      env.PAYMENT_PROVIDER,
      expiresAt.toISOString(),
      CURRENT_TERMS_VERSION,
      CURRENT_LICENSE_VERSION,
      input.marketingOptIn ? 1 : 0,
      input.couponId,
      input.discountPesewas,
      input.customerEmail,
      input.clientIpAddress,
      input.clientUserAgent,
      input.fbc,
      input.fbp,
      input.utmSource,
      input.utmMedium,
      input.utmCampaign,
      input.utmContent,
      input.attributionConfidence,
      input.acquisitionSource,
      input.affiliateId,
      input.affiliateCommissionPercent,
      // Forensic-audit fix (2026-08-28) — see utils/paystackEnvironment.ts.
      // Classified from the configured Paystack key mode at insert time,
      // instead of defaulting to migration 0028's 'UNKNOWN' forever.
      paystackKeyToDataClassification(env.PAYSTACK_SECRET_KEY),
      accessToken,
      input.clientCountry,
      input.clientRegion,
      input.clientCity
    )
    .run();

  const id = Number(inserted.meta.last_row_id);
  const purchaseReference = formatPurchaseReference(id, now);

  await env.DB.prepare(`UPDATE purchase_sessions SET purchase_reference = ?, updated_at = datetime('now') WHERE id = ?`)
    .bind(purchaseReference, id)
    .run();

  return { id, purchaseReference, accessToken };
}

async function attachCheckoutResult(env: Env, id: number, checkout: { checkoutUrl: string; providerReference: string | null }): Promise<void> {
  await env.DB.prepare(
    `UPDATE purchase_sessions SET checkout_url = ?, provider_reference = ?, updated_at = datetime('now') WHERE id = ?`
  )
    .bind(checkout.checkoutUrl, checkout.providerReference, id)
    .run();
}

async function markPurchaseSessionFailed(env: Env, id: number): Promise<void> {
  await env.DB.prepare(`UPDATE purchase_sessions SET status = 'failed', updated_at = datetime('now') WHERE id = ?`)
    .bind(id)
    .run();
}

// ============================================================
// Webhook verification — Version 1.2 Sprint 2.4 (Payment Verification)
// ============================================================

export interface HandlePaymentWebhookInput {
  /** Paystack's own event name, e.g. "charge.success" / "charge.failed". Anything else is acknowledged and ignored. */
  event: string;
  /** Paystack's transaction reference — should equal this project's own purchase_reference (Standard/Redirect passes our reference straight through). */
  providerReference: string;
  /** As reported in the webhook payload itself — used only to record payment_transactions (an unverified, raw audit record); never used to decide whether a payment succeeded. See "Trust boundaries" below. */
  amountPesewas: number;
  currency: string;
  /** The exact raw request body, stored verbatim in payment_transactions.gateway_response for support/audit. */
  rawPayload: string;
}

interface PurchaseSessionRow {
  id: number;
  productSlug: string;
  productId: string;
  productVersion: string | null;
  amountPesewas: number;
  currency: string;
  status: string;
  expiresAt: string;
  /** Milestone M1 — the marketing-consent checkbox state locked at checkout time, seeded into the new customer_profiles row at provisioning. */
  marketingOptIn: boolean;
  /** Milestone M1 — the License Agreement version accepted at checkout time. Milestone M2 copies this onto the licenses row it creates, rather than capturing a fresh value. */
  licenseVersion: string | null;
  /** Version 3.2 Milestone M4 — both locked at checkout-session creation time; amountPesewas above already reflects the discount. */
  couponId: number | null;
  discountPesewas: number;
  /** Version 5.0 (Customer Acquisition Phase 1, Event Match Quality) — locked at checkout-session creation time (the one point with a real customer request); see CreateCheckoutSessionInput's own doc comment. */
  clientIpAddress: string | null;
  clientUserAgent: string | null;
  fbc: string | null;
  fbp: string | null;
  /** Affiliate Programme: both locked at checkout-session creation time; see CreateCheckoutSessionInput's own doc comment. */
  affiliateId: number | null;
  affiliateCommissionPercent: number | null;
  /** Security remediation (Critical Finding C1) — the high-entropy value minted at checkout time; null only for a purchase that predates migration 0061. See entitlementService.ts's verifyGuestAccessToken(). */
  accessToken: string | null;
}

/**
 * Orchestrates webhook-driven payment verification end to end. Never
 * throws for an expected, business-level outcome (duplicate, not
 * found, expired, verification failure) — each is logged and handled
 * internally; routes/webhooks.ts always acknowledges the webhook with
 * 200 once the request itself was well-formed and signed, regardless
 * of what this function decided. See docs/payment-verification.md's
 * "Trust boundaries" for why: the webhook payload's own `data` fields
 * (amount/currency/status/metadata) are NEVER used to decide whether a
 * payment succeeded — only `provider.verifyPayment()`, a fresh,
 * authenticated call to Paystack's own verify endpoint, is trusted for
 * that decision. The webhook is a signed *trigger*, not itself the
 * source of truth.
 */
export async function handlePaymentWebhook(env: Env, logger: Logger, input: HandlePaymentWebhookInput): Promise<void> {
  const { event, providerReference, amountPesewas, currency, rawPayload } = input;

  const session = await getPurchaseSessionByReference(env, providerReference);

  // Idempotency layer 1: paystack_reference is UNIQUE — a duplicate
  // webhook delivery for a transaction we've already recorded fails to
  // insert (INSERT OR IGNORE), atomically, with no read-then-write
  // race window. See docs/payment-verification.md's "Idempotency."
  const isNewTransaction = await recordPaymentTransaction(env, {
    purchaseSessionId: session?.id ?? null,
    paystackReference: providerReference,
    eventType: event,
    amountPesewas,
    currency,
    rawPayload,
  });
  if (!isNewTransaction) {
    logger.info('webhook.duplicate', { reference: providerReference, event });
    return;
  }

  if (!session) {
    logger.warn('verification.failed', { reference: providerReference, event, reason: 'purchase_session_not_found' });
    await markTransactionOutcome(env, providerReference, 'failed');
    return;
  }

  if (session.status !== 'pending') {
    logger.info('webhook.already_processed', { reference: providerReference, event, status: session.status });
    await markTransactionOutcome(env, providerReference, 'failed');
    return;
  }

  if (Date.now() > new Date(session.expiresAt).getTime()) {
    const transitioned = await transitionSessionAtomic(env, session.id, 'expired');
    if (transitioned && event === 'charge.success') {
      // Money genuinely moved for a session we're declining to honor
      // (its checkout TTL passed before verification could complete)
      // — this is a legitimate anomaly needing manual reconciliation,
      // never silently dropped. See docs/payment-verification.md's
      // "Failure handling."
      logger.error('verification.expired_but_paid_needs_review', { reference: providerReference });
    } else {
      logger.warn('verification.expired', { reference: providerReference, event });
    }
    await markTransactionOutcome(env, providerReference, 'failed');
    return;
  }

  if (event === 'charge.failed') {
    await transitionSessionAtomic(env, session.id, 'failed');
    logger.info('verification.failed', { reference: providerReference, reason: 'provider_reported_charge_failed' });
    await markTransactionOutcome(env, providerReference, 'failed');
    return;
  }

  if (event !== 'charge.success') {
    // A validly-signed webhook for an event type this Worker doesn't
    // act on (Paystack sends many event types to the same endpoint) —
    // acknowledged, never an error.
    logger.info('webhook.unhandled_event', { reference: providerReference, event });
    return;
  }

  logger.info('verification.started', { reference: providerReference });

  const provider = getPaymentProvider(env);
  let verifyResult;
  try {
    verifyResult = await provider.verifyPayment(providerReference, env);
  } catch (err) {
    // A transient failure to even reach Paystack's verify endpoint —
    // deliberately does NOT fail the session. Paystack's own webhook
    // retry (or a later manual check) gets another chance; a genuine
    // purchase should never be permanently rejected because of a
    // network blip talking to the provider's own API. See
    // docs/payment-verification.md's "Failure handling."
    logger.error('verification.provider_error', {
      reference: providerReference,
      error: err instanceof Error ? err.message : String(err),
    });
    await markTransactionOutcome(env, providerReference, 'failed');
    return;
  }

  if (verifyResult.status !== 'success') {
    await transitionSessionAtomic(env, session.id, 'failed');
    logger.warn('verification.failed', {
      reference: providerReference,
      reason: 'provider_status_not_success',
      providerStatus: verifyResult.status,
    });
    await markTransactionOutcome(env, providerReference, 'failed');
    return;
  }

  if (verifyResult.amountPesewas !== session.amountPesewas || verifyResult.currency !== session.currency) {
    await transitionSessionAtomic(env, session.id, 'failed');
    // High-severity: an amount/currency mismatch between what we
    // locked at checkout and what the provider's own verify call
    // reports is the classic payment-tampering signal, never ignored
    // or silently reconciled.
    logger.error('verification.failed', {
      reference: providerReference,
      reason: 'amount_or_currency_mismatch',
      expectedAmountPesewas: session.amountPesewas,
      actualAmountPesewas: verifyResult.amountPesewas,
      expectedCurrency: session.currency,
      actualCurrency: verifyResult.currency,
    });
    await markTransactionOutcome(env, providerReference, 'failed');
    return;
  }

  if (!metadataMatches(verifyResult.metadata, session, providerReference)) {
    await transitionSessionAtomic(env, session.id, 'failed');
    logger.error('verification.failed', { reference: providerReference, reason: 'metadata_mismatch' });
    await markTransactionOutcome(env, providerReference, 'failed');
    return;
  }

  // Re-fetch the product to confirm it's still purchasable — even
  // though the amount was already validated against the LOCKED
  // checkout-time value (a legitimate price change mid-checkout is
  // tolerated), a product pulled from sale entirely (archived/
  // discontinued) between checkout and payment should not silently
  // proceed to a "verified" state. See docs/payment-verification.md's
  // "Verification rules."
  const product = await fetchCatalogProduct(env, session.productSlug);
  if (!product || !isPurchasable(product)) {
    await transitionSessionAtomic(env, session.id, 'failed');
    logger.warn('verification.failed', { reference: providerReference, reason: 'product_no_longer_valid' });
    await markTransactionOutcome(env, providerReference, 'failed');
    return;
  }

  // Idempotency layer 2: status-gated conditional UPDATE — even though
  // layer 1 (payment_transactions' UNIQUE constraint) already prevents
  // reprocessing the same webhook delivery, this closes a narrower
  // race: two DIFFERENT payment_transactions rows (e.g. a retried
  // charge with a new Paystack-side attempt) somehow both resolving to
  // this same purchase_sessions row concurrently. WHERE status =
  // 'pending' means only the first one to reach this UPDATE wins.
  const verified = await verifySessionAtomic(env, session.id, verifyResult.customerEmail, verifyResult.status);
  if (!verified) {
    logger.info('webhook.duplicate', { reference: providerReference, event, reason: 'concurrent_resolution' });
    await markTransactionOutcome(env, providerReference, 'success', verifyResult.feePesewas);
    return;
  }

  await markTransactionOutcome(env, providerReference, 'success', verifyResult.feePesewas);
  logger.info('verification.passed', { reference: providerReference, productSlug: session.productSlug });

  await completeVerifiedPurchase(env, logger, session, verifyResult, product, providerReference);
}

/**
 * Everything that happens AFTER a purchase session has already,
 * atomically, become 'verified' — customer provisioning, coupon
 * redemption, order/receipt artifacts, and fulfilment (download
 * token + email). Factored out of `handlePaymentWebhook()` so
 * `adminReprocessPurchase()` (below) can drive the exact same
 * real completion logic for a purchase that was wrongly marked
 * `failed`/`expired` by a bug already fixed, instead of
 * duplicating ~60 lines of "never block or undo a real payment"
 * logic a second time. Never throws — every step here already
 * follows that same discipline individually; this wrapper doesn't
 * add a new failure mode on top.
 */
async function completeVerifiedPurchase(
  env: Env,
  logger: Logger,
  session: PurchaseSessionRow,
  verifyResult: { customerEmail: string | null; customerPhone?: string | null },
  product: { title: string; taxBehavior: string },
  providerReference: string
): Promise<void> {
  // Milestone M1 (Customer Identity & Guest Checkout) — "inside the
  // same verification transaction," per the ratified
  // docs/v3.0.2-commerce-architecture-blueprint.md's Checkout
  // Architecture step 5. Runs immediately after verification succeeds
  // and before fulfilment, so fulfilPurchase() can send the
  // conditional welcome/password-setup email (only for a newly-created
  // customer) alongside the existing receipt/download emails in one
  // pass. Never blocks or fails the verification outcome already
  // recorded above — mirrors fulfilPurchase()'s own "log, don't throw"
  // discipline exactly, for the same reason: a provisioning hiccup must
  // never undo an already-successful payment.
  let customerId: number | null = null;
  let isNewCustomer = false;
  if (verifyResult.customerEmail) {
    try {
      const provisioned = await findOrCreateCustomer(env, verifyResult.customerEmail, session.marketingOptIn);
      customerId = provisioned.customerId;
      isNewCustomer = provisioned.isNewCustomer;
      await env.DB.prepare(`UPDATE purchase_sessions SET customer_id = ?, updated_at = datetime('now') WHERE id = ?`)
        .bind(customerId, session.id)
        .run();
      logger.info('customer.provisioned', { purchaseReference: providerReference, customerId, isNewCustomer });
    } catch (err) {
      // Same "should not happen, but never let a provisioning failure
      // undo a real payment" reasoning fulfilmentService.ts already
      // applies to a missing customer email — logged at error severity,
      // fulfilment still proceeds (download entitlement/receipt do not
      // depend on customerId existing).
      logger.error('customer.provisioning_failed', {
        purchaseReference: providerReference,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  } else {
    logger.error('customer.provisioning_skipped_no_email', { purchaseReference: providerReference });
  }

  // Version 3.2 Milestone M4 (Commerce & Trust Foundations) — coupon
  // redemption happens here, only now that a real payment has been
  // confirmed (verifySessionAtomic() already succeeded above) - never
  // at checkout-session creation, where a customer could abandon the
  // checkout and never pay. Same "never block or undo a real payment"
  // discipline as customer provisioning above: redeemCoupon() never
  // throws and never reverses this already-successful verification.
  // See docs/v3.2-m4c-amendment-2-coupon-security-review.md.
  if (session.couponId) {
    await redeemCoupon(env, logger, session.couponId, session.id, verifyResult.customerEmail ?? '', session.discountPesewas);
    if (customerId) {
      await checkFirstPurchaseOnlyViolation(env, logger, session.couponId, customerId, session.id);
    }
  }

  // Affiliate Programme: commission is written here, only now that a
  // real payment has been confirmed, mirroring coupon redemption
  // immediately above exactly (never at checkout-session creation,
  // where a visitor could abandon the checkout and never pay).
  // recordCommission() never throws, same "never block or undo a
  // real payment" discipline as every other step in this function; a
  // commission-tracking failure must never affect fulfilment or the
  // verification outcome already recorded above. See
  // affiliateCommissionService.ts's own header comment for the full
  // idempotency/self-referral reasoning.
  if (session.affiliateId && session.affiliateCommissionPercent !== null) {
    const productRow = await env.DB.prepare(`SELECT id FROM products WHERE slug = ?`).bind(session.productSlug).first<{ id: number }>();
    if (productRow) {
      await recordCommission(env, logger, {
        purchaseSessionId: session.id,
        affiliateId: session.affiliateId,
        commissionPercent: session.affiliateCommissionPercent,
        grossPesewas: session.amountPesewas,
        productId: productRow.id,
        purchasingCustomerId: customerId,
      });
    } else {
      logger.error('affiliate.commission_skipped_product_missing', { purchaseReference: providerReference, productSlug: session.productSlug });
    }
  }

  // Milestone M2 (Orders, Receipts & Customer Library) — order_items /
  // licenses / receipts creation, immediately after customer
  // provisioning and before fulfilment, per the ratified Blueprint's
  // Deliverable 4 step 6. Same "never block or undo a real payment"
  // discipline as the provisioning block above — createOrderArtifacts()
  // itself never throws (see services/orders/orderService.ts).
  const orderArtifacts = await createOrderArtifacts(env, logger, {
    purchaseSessionId: session.id,
    productId: session.productId,
    productTitle: product.title,
    amountPesewas: session.amountPesewas,
    currency: session.currency,
    taxBehavior: product.taxBehavior,
    licenseTermsVersion: session.licenseVersion,
    customerId,
    // Version 3.2 Milestone M4 — the discount applied at checkout time
    // (0 if no coupon), so the receipt can show the original subtotal
    // and the discount as separate line items rather than only the
    // already-discounted total. See services/orders/orderService.ts.
    discountPesewas: session.discountPesewas,
  });
  if (!orderArtifacts) {
    logger.error('order.artifacts_missing', { purchaseReference: providerReference });
  }

  // Fulfilment (Version 1.2 Sprint 2.5, Digital Fulfilment Platform)
  // happens only after verification has fully and atomically
  // succeeded — never any earlier. fulfilPurchase() never throws (see
  // its own doc comment); a fulfilment failure must never affect the
  // verification outcome already recorded above. See
  // docs/digital-fulfilment.md's "Fulfilment flow."
  await fulfilPurchase(env, logger, {
    purchaseSessionId: session.id,
    purchaseReference: providerReference,
    productSlug: session.productSlug,
    customerEmail: verifyResult.customerEmail,
    amountPesewas: session.amountPesewas,
    currency: session.currency,
    customerId,
    isNewCustomer,
    accessToken: session.accessToken,
  });

  // Version 5.0 (Customer Acquisition Phase 1, Phase 7 Conversions
  // API) — the one server-side conversion event this phase fires,
  // from the one place a purchase is known to have genuinely
  // succeeded, alongside fulfilment above. dispatchPurchase() never
  // throws (see conversionDispatchService.ts's own header comment) —
  // a conversion-tracking failure must never affect fulfilment or the
  // verification outcome already recorded. eventSourceUrl matches
  // sendFulfilmentEmails()'s own fulfilmentUrl exactly, since that is
  // the real page a customer's browser fires the client-side Purchase
  // pixel from (js/components/fulfilment-status.js) — using the same
  // URL here isn't required for dedup (event_id alone does that) but
  // keeps Meta's own event_source_url honest.
  let couponCode: string | null = null;
  if (session.couponId) {
    const couponRow = await env.DB.prepare(`SELECT code FROM coupons WHERE id = ?`).bind(session.couponId).first<{ code: string }>();
    couponCode = couponRow?.code ?? null;
  }
  await dispatchPurchase(env, logger, {
    purchaseSessionId: session.id,
    purchaseReference: providerReference,
    eventSourceUrl: `${env.SITE_BASE_URL}/checkout/callback/?ref=${encodeURIComponent(providerReference)}`,
    customerEmail: verifyResult.customerEmail,
    customerPhone: verifyResult.customerPhone ?? null,
    amountPesewas: session.amountPesewas,
    currency: session.currency,
    productTitle: product.title,
    productId: session.productId,
    productSlug: session.productSlug,
    couponCode,
    // Event Match Quality — customerId is already in scope from
    // provisioning above; the other three were captured at
    // checkout-session creation, the one point with a real customer
    // request (see CreateCheckoutSessionInput's own doc comment).
    customerId,
    clientIpAddress: session.clientIpAddress,
    clientUserAgent: session.clientUserAgent,
    fbc: session.fbc,
    fbp: session.fbp,
  });
}

export type AdminReprocessResult =
  | { ok: true }
  | { ok: false; reason: 'not_found' | 'not_reprocessable' | 'provider_error' | 'provider_status_not_success' | 'amount_or_currency_mismatch' | 'metadata_mismatch' | 'product_no_longer_valid' | 'concurrent_resolution' };

/**
 * Admin-triggered remediation for a purchase session stuck `failed` or
 * `expired` that a bug — since fixed — should never have rejected in the
 * first place. Deliberately NOT a general "force-verify anything" tool:
 * every one of the nine verification rules `handlePaymentWebhook()` itself
 * enforces still runs here, against a FRESH `provider.verifyPayment()`
 * call (never the old cached webhook data), so this can only ever move a
 * session to `verified` if Paystack, right now, genuinely confirms the
 * payment. The one intentional difference from the normal webhook path:
 * the atomic transition guard is `WHERE status IN ('failed','expired')`
 * instead of `WHERE status = 'pending'` — this is the one case docs/
 * payment-verification.md anticipated needing "a manual, out-of-band
 * action... until an admin dashboard exists." This *is* that dashboard
 * feature, scoped as narrowly as the anticipated need.
 */
export async function adminReprocessPurchase(env: Env, logger: Logger, adminId: number, purchaseReference: string): Promise<AdminReprocessResult> {
  const session = await getPurchaseSessionByReference(env, purchaseReference);
  if (!session) return { ok: false, reason: 'not_found' };
  if (session.status !== 'failed' && session.status !== 'expired') return { ok: false, reason: 'not_reprocessable' };

  const provider = getPaymentProvider(env);
  let verifyResult;
  try {
    verifyResult = await provider.verifyPayment(purchaseReference, env);
  } catch (err) {
    logger.error('admin.reprocess_provider_error', {
      purchaseReference,
      adminId,
      error: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, reason: 'provider_error' };
  }

  if (verifyResult.status !== 'success') {
    logger.warn('admin.reprocess_failed', { purchaseReference, adminId, reason: 'provider_status_not_success', providerStatus: verifyResult.status });
    return { ok: false, reason: 'provider_status_not_success' };
  }
  if (verifyResult.amountPesewas !== session.amountPesewas || verifyResult.currency !== session.currency) {
    logger.error('admin.reprocess_failed', { purchaseReference, adminId, reason: 'amount_or_currency_mismatch' });
    return { ok: false, reason: 'amount_or_currency_mismatch' };
  }
  if (!metadataMatches(verifyResult.metadata, session, purchaseReference)) {
    logger.error('admin.reprocess_failed', { purchaseReference, adminId, reason: 'metadata_mismatch' });
    return { ok: false, reason: 'metadata_mismatch' };
  }
  const product = await fetchCatalogProduct(env, session.productSlug);
  if (!product || !isPurchasable(product)) {
    logger.warn('admin.reprocess_failed', { purchaseReference, adminId, reason: 'product_no_longer_valid' });
    return { ok: false, reason: 'product_no_longer_valid' };
  }

  const result = await env.DB.prepare(
    `UPDATE purchase_sessions
     SET status = 'verified', customer_email = COALESCE(?, customer_email), provider_status = ?, verified_at = datetime('now'), updated_at = datetime('now')
     WHERE id = ? AND status IN ('failed', 'expired')`
  )
    .bind(verifyResult.customerEmail, verifyResult.status, session.id)
    .run();
  if (result.meta.changes !== 1) {
    // Another request (e.g. a concurrent admin click, or the session
    // genuinely resolving through some other path in the meantime)
    // already moved this session — never double-process.
    logger.info('admin.reprocess_concurrent', { purchaseReference, adminId });
    return { ok: false, reason: 'concurrent_resolution' };
  }

  logger.warn('admin.purchase_reprocessed', { purchaseReference, adminId, productSlug: session.productSlug });

  await completeVerifiedPurchase(env, logger, session, verifyResult, product, purchaseReference);
  return { ok: true };
}

/**
 * Verifies every metadata field the sprint brief requires: purchase
 * reference, product ID, product slug, product version. Compared
 * against the values LOCKED on the purchase_sessions row at checkout
 * time (never re-derived), so a legitimate content edit mid-checkout
 * (e.g. a product's version bumped) is caught as a genuine
 * inconsistency rather than silently tolerated — see
 * docs/payment-verification.md's "Metadata verification."
 */
function metadataMatches(
  metadata: Record<string, unknown> | null,
  session: PurchaseSessionRow,
  expectedPurchaseReference: string
): boolean {
  if (!metadata) return false;
  return (
    metadata.purchaseReference === expectedPurchaseReference &&
    metadata.productId === session.productId &&
    metadata.productSlug === session.productSlug &&
    normalizeVersionField(metadata.productVersion) === session.productVersion
  );
}

/**
 * A product with no version set is locked onto purchase_sessions as a real
 * SQL `NULL` — but a live Paystack account round-trips a `null` metadata
 * field back through its webhook as an empty string `""`, not `null` (
 * confirmed against a real production webhook payload: `productVersion`
 * was sent as `null` in the `initialize` call's metadata and came back as
 * `""` in the verify/webhook response). The original implementation only
 * distinguished "is this a string" from "is this anything else," so `""`
 * and `null` compared unequal and every real purchase of a version-unset
 * product failed metadata verification — a payment-verification.md
 * "Known limitations" risk that only surfaced once a live account existed.
 * Treating an empty string as `null` here closes that gap without weakening
 * the check for any product that actually has a version string set.
 */
function normalizeVersionField(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return value === '' ? null : value;
}

async function getPurchaseSessionByReference(env: Env, reference: string): Promise<PurchaseSessionRow | null> {
  const row = await env.DB.prepare(
    `SELECT id, product_slug AS productSlug, product_id AS productId, product_version AS productVersion,
            amount_pesewas AS amountPesewas, currency, status, expires_at AS expiresAt, marketing_opt_in AS marketingOptIn,
            license_version AS licenseVersion, coupon_id AS couponId, discount_pesewas AS discountPesewas,
            client_ip_address AS clientIpAddress, client_user_agent AS clientUserAgent, fbc, fbp,
            affiliate_id AS affiliateId, affiliate_commission_percent AS affiliateCommissionPercent,
            access_token AS accessToken
     FROM purchase_sessions WHERE purchase_reference = ?`
  )
    .bind(reference)
    .first<Omit<PurchaseSessionRow, 'marketingOptIn'> & { marketingOptIn: number }>();
  return row ? { ...row, marketingOptIn: row.marketingOptIn === 1 } : null;
}

interface RecordPaymentTransactionInput {
  purchaseSessionId: number | null;
  paystackReference: string;
  eventType: string;
  amountPesewas: number;
  currency: string;
  rawPayload: string;
}

/**
 * Returns `true` only if this call genuinely inserted a new row (the
 * first time this exact paystack_reference has been seen) — `false`
 * means a row with this reference already existed, i.e. a duplicate
 * webhook delivery. `INSERT OR IGNORE` relies on `paystack_reference
 * UNIQUE` to make this atomic at the database layer — no read-then-
 * write race window between two near-simultaneous deliveries of the
 * same webhook.
 */
async function recordPaymentTransaction(env: Env, input: RecordPaymentTransactionInput): Promise<boolean> {
  const result = await env.DB.prepare(
    `INSERT OR IGNORE INTO payment_transactions
       (purchase_session_id, paystack_reference, event_type, amount_pesewas, currency, status, gateway_response, webhook_received_at, data_classification)
     VALUES (?, ?, ?, ?, ?, 'pending', ?, datetime('now'), (SELECT data_classification FROM purchase_sessions WHERE id = ?))`
  )
    .bind(
      input.purchaseSessionId,
      input.paystackReference,
      input.eventType,
      input.amountPesewas,
      input.currency,
      input.rawPayload,
      // Forensic-audit fix (2026-08-28) — inherits the parent
      // purchase_session's own classification (set at checkout-session
      // creation time, see insertPurchaseSession() above) rather than
      // re-deriving it, so the same transaction is never PRODUCTION in
      // one table and UNKNOWN in another.
      input.purchaseSessionId
    )
    .run();
  return result.meta.changes === 1;
}

/**
 * Marks the payment_transactions row's final outcome. `verified_at` is
 * set only on success, matching schema.sql's own documented meaning
 * for that column. `feePesewas` (P0-A, payment-verification.md's
 * "canonical financial transaction record") is only ever written on
 * success, from provider.verifyPayment()'s own confirmed response —
 * never estimated. Defaults to null so every pre-existing 'failed'
 * call site (which never had a fee to report anyway) needs no change.
 */
async function markTransactionOutcome(env: Env, paystackReference: string, status: 'success' | 'failed', feePesewas: number | null = null): Promise<void> {
  if (status === 'success') {
    await env.DB.prepare(
      `UPDATE payment_transactions SET status = ?, fee_pesewas = ?, verified_at = datetime('now'), updated_at = datetime('now') WHERE paystack_reference = ?`
    )
      .bind(status, feePesewas, paystackReference)
      .run();
  } else {
    await env.DB.prepare(`UPDATE payment_transactions SET status = ?, updated_at = datetime('now') WHERE paystack_reference = ?`)
      .bind(status, paystackReference)
      .run();
  }
}

/**
 * Atomically transitions a purchase session to a terminal
 * non-verified state — `WHERE status = 'pending'` means this is a
 * no-op (returns `false`) if the session was already resolved by a
 * concurrent request, never overwriting an existing outcome.
 */
async function transitionSessionAtomic(env: Env, id: number, newStatus: 'failed' | 'expired' | 'cancelled'): Promise<boolean> {
  const result = await env.DB.prepare(
    `UPDATE purchase_sessions SET status = ?, updated_at = datetime('now') WHERE id = ? AND status = 'pending'`
  )
    .bind(newStatus, id)
    .run();
  return result.meta.changes === 1;
}

/**
 * Atomically transitions a purchase session to 'verified' — the one
 * state transition Sprint 2.5 (delivery) will gate on. `WHERE status =
 * 'pending'` is idempotency layer 2 (see handlePaymentWebhook's own
 * comment) — returns `false` if a concurrent request already resolved
 * this session first, in which case the caller treats it as a
 * duplicate rather than double-verifying.
 */
async function verifySessionAtomic(
  env: Env,
  id: number,
  customerEmail: string | null,
  providerStatus: string
): Promise<boolean> {
  // Version 3.4.3 Milestone M6.3 — COALESCE, not a blind overwrite: a
  // real customer email is already stored on this row from checkout
  // creation time (see insertPurchaseSession()). The provider-confirmed
  // email is still preferred whenever the provider actually offers one
  // (e.g. a card payment where the buyer edited it on Paystack's own
  // page), but a channel that echoes back nothing (or the same value
  // unchanged) must never wipe out the real email already on file.
  const result = await env.DB.prepare(
    `UPDATE purchase_sessions
     SET status = 'verified', customer_email = COALESCE(?, customer_email), provider_status = ?, verified_at = datetime('now'), updated_at = datetime('now')
     WHERE id = ? AND status = 'pending'`
  )
    .bind(customerEmail, providerStatus, id)
    .run();
  return result.meta.changes === 1;
}

export interface PurchaseVerificationStatus {
  verified: boolean;
  status: string;
  productSlug: string;
  customerEmail: string | null;
}

/**
 * The single question Sprint 2.5 (Secure Ebook Delivery) needs to ask:
 * "has this purchase been verified?" Exposed here, not in Sprint 2.5,
 * because answering it correctly is entirely this sprint's
 * responsibility — Sprint 2.5 should never need its own logic to
 * interpret purchase_sessions.status. Read-only; grants nothing.
 */
export async function getPurchaseVerificationStatus(env: Env, purchaseReference: string): Promise<PurchaseVerificationStatus | null> {
  const row = await env.DB.prepare(
    `SELECT status, product_slug AS productSlug, customer_email AS customerEmail
     FROM purchase_sessions WHERE purchase_reference = ?`
  )
    .bind(purchaseReference)
    .first<{ status: string; productSlug: string; customerEmail: string | null }>();
  if (!row) return null;
  return {
    verified: row.status === 'verified',
    status: row.status,
    productSlug: row.productSlug,
    customerEmail: row.customerEmail,
  };
}
