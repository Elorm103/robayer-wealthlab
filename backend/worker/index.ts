/**
 * Robayer WealthLab — Cloudflare Worker entry point (Version 1.2 Sprint 3,
 * extended Sprint 2.3 with checkout session creation, extended Sprint 2.4
 * with Paystack webhook verification, extended Sprint 2.5 with digital
 * fulfilment).
 *
 * Routes every incoming request via the Workers-native `URLPattern`
 * API (no router dependency — worker/README.md's stated preference),
 * generates one requestId per request (threaded through the logger
 * passed to every route/service, per docs/monitoring-and-alerting.md),
 * and guarantees every response — success, a known error, an unmatched
 * route, or an unhandled exception — comes back through the same
 * standardized envelope (backend/types/api-contracts.ts), never a raw
 * stack trace. The one exception is `GET /api/download/:token`'s
 * success case, which returns the file itself — see routes/downloads.ts.
 *
 * Updated Version 1.2 Sprint 2.5: dispatch now uses `URLPattern.exec()`
 * instead of `.test()`, so routes with dynamic segments (`:reference`,
 * `:token`) can extract them. `RouteHandler` gained a fourth `params`
 * argument; every pre-existing handler (newsletter/contact/consultation/
 * checkout/webhooks) still satisfies the type without any change to
 * those files — TypeScript allows assigning a function with fewer
 * parameters to a type expecting more, since JavaScript itself ignores
 * extra arguments a function doesn't declare.
 *
 * Updated — Version 1.0 Launch Readiness pass: every response now also
 * passes through `withSecurityHeaders()` — see
 * middleware/securityHeaders.ts and docs/launch-readiness.md for the
 * full per-header reasoning.
 *
 * Updated — Version 2.0 Same-Origin Migration: CORS handling (the
 * former middleware/cors.ts) removed entirely. The frontend and this
 * Worker are now served from the same origin (robayerwealthlab.com,
 * via the Cloudflare Workers Route in wrangler.jsonc's `routes`) —
 * same-origin fetch() requests never trigger CORS in the browser at
 * all, confirmed live (zero preflight OPTIONS requests observed — see
 * docs/v2-same-origin-migration-audit.md). The one caller that was
 * ever genuinely cross-origin (Paystack's webhook POST) is a
 * server-to-server request, never subject to browser CORS enforcement
 * in the first place — its access control has always been signature
 * verification (utils/webhookSignature.ts), unrelated to this.
 */

import type { Env } from './env';
import { generateRequestId } from '../utils/requestId';
import { createLogger, type Logger } from '../utils/logger';
import { jsonError } from '../utils/responses';
import { withSecurityHeaders } from '../middleware/securityHeaders';
import { withErrorHandling } from '../middleware/errorHandler';
import { checkMaintenanceMode } from '../middleware/maintenanceMode';
import { handleNewsletter } from '../routes/newsletter';
import { handleAnalyticsEvent, handleAnalyticsHeartbeat } from '../routes/analytics';
import { handleContact } from '../routes/contact';
import { handleConsultation } from '../routes/consultation';
import { handleCreateCheckoutSession } from '../routes/checkout';
import { handlePaystackWebhook } from '../routes/webhooks';
import { handleGetPurchaseStatus, handleRequestDownload, handleRequestReadAccess, handleRequestReceiptDownload } from '../routes/purchases';
import { handleDownload, handleDownloadReceipt } from '../routes/downloads';
import { handleUnsubscribeStatus, handleUnsubscribeConfirm } from '../routes/unsubscribe';
import {
  handleAdminLogin,
  handleAdminLogout,
  handleAdminSession,
  handleChangePassword,
  handleUpdateAnalyticsMode,
  handleForgotPassword,
  handleResetPassword,
  handleListSessions,
  handleRevokeSession,
  handleLoginHistory,
} from '../routes/admin/auth';
import {
  handleListAdmins,
  handleGetAdmin,
  handleInviteAdmin,
  handleResendInvite,
  handleCancelInvite,
  handleEditAdmin,
  handleDisableAdmin,
  handleReactivateAdmin,
  handleDeleteAdmin,
  handleRestoreAdmin,
  handleForcePasswordReset,
  handleForcePasswordChange,
  handleForceLogout,
  handleUnlockAdmin,
  handleValidateInvite,
  handleAcceptInvite,
} from '../routes/admin/users';
import { handleGetSettings, handleUpdateSettings, handleSettingsStatus, handleAiGatewayTest } from '../routes/admin/settings';
import { handleListAiUsage, handleGetAiUsageDetail, handleExportAiUsageCsv, handleGetAiUsageAnalytics } from '../routes/admin/aiUsage';
import {
  handleGetStatus as handleKnowledgeBaseStatus,
  handleListDocuments as handleKnowledgeBaseDocuments,
  handleGetRuns as handleKnowledgeBaseRuns,
  handleReindex as handleKnowledgeBaseReindex,
  handleRebuild as handleKnowledgeBaseRebuild,
  handleSearchTest as handleKnowledgeBaseSearchTest,
  handleGetSearchAnalytics as handleKnowledgeBaseSearchAnalytics,
  handleGetEmbeddingVersions as handleKnowledgeBaseEmbeddingVersions,
  handleListDeadLetters as handleKnowledgeBaseDeadLetters,
  handleRetryDeadLetter as handleKnowledgeBaseRetryDeadLetter,
} from '../routes/admin/knowledgeBase';
import { handleAskCustomerAi, handleCustomerAiFeedback } from '../routes/customer/aiAssistant';
import { handleAskLibraryAi } from '../routes/customer/libraryAi';
import { handleListLearningItems as handleListCustomerLearningItems, handleSubmitLearningResponse, handleGetLearningStats } from '../routes/customer/libraryLearning';
import {
  handleListLearningItems as handleAdminListLearningItems,
  handleCreateLearningItem,
  handleUpdateLearningItem,
  handleDeleteLearningItem,
  handleArchiveLearningItem,
  handleRestoreLearningItem,
} from '../routes/admin/libraryLearning';
import { handleGetCustomerAiAnalytics } from '../routes/admin/customerAi';
import { processIndexingQueueBatch, recordDeadLetters, INDEXING_QUEUE_MAX_RETRIES } from '../services/knowledge/indexingService';
import type { KnowledgeIndexQueueMessage } from '../services/knowledge/queueTypes';
import {
  handleListCampaigns,
  handleGetCampaign,
  handleSubscribedCount,
  handleCreateCampaign,
  handleUpdateCampaign,
  handleDeleteCampaign,
  handleTestCampaign,
  handleSendCampaign,
  handleResumeCampaign,
} from '../routes/admin/newsletterCampaigns';
import { handleAdminDashboardSummary } from '../routes/admin/dashboard';
import {
  handleDashboardHealth,
  handleDashboardExecutiveSummary,
  handleDashboardCharts,
  handleDashboardCustomerInsights,
  handleDashboardOperational,
  handleDashboardAlerts,
  handleDashboardTraffic,
  handleDashboardEmailLifecycle,
  handleDashboardAcquisitionSources,
} from '../routes/admin/executiveDashboard';
import { handleArchiveSummary, handleArchiveEntityRecords, handleArchiveRecordDetail, handleArchivePromoteRecord } from '../routes/admin/archive';
import { handleListProductionBaselines, handleCaptureProductionBaseline } from '../routes/admin/productionBaseline';
import { handleHealth } from '../routes/health';
import {
  handleMediaUpload,
  handleMediaList,
  handleMediaGet,
  handleMediaUpdate,
  handleMediaReplace,
  handleMediaDelete,
  handleMediaRestore,
} from '../routes/admin/media';
import { handleMediaFile } from '../routes/media';
import { handleGetBranding, handleUpdateBranding } from '../routes/admin/branding';
import { handleGetPublicBranding } from '../routes/branding';
import { handleGetPublicHero } from '../routes/hero';
import { handleGetPublicAnnouncement } from '../routes/announcement';
import {
  handleProductsMeta,
  handleProductsList,
  handleProductGet,
  handleProductCreate,
  handleProductUpdate,
  handleProductStatusTransition,
  handleProductDuplicate,
  handleProductDelete,
  handleProductRestore,
  handleProductFilesUpdate,
  handleProductGalleryUpdate,
  handleProductRelationsUpdate,
  handleProductBundleItemsUpdate,
  handleProductsBulkAction,
  handleProductBackfillEntitlements,
} from '../routes/admin/products';
import { handlePublicProductsList, handlePublicProductGet } from '../routes/products';
import { handleBooksIndex, handleBookDetail, handleBookRedirect } from '../routes/books';
import { handleHomepage } from '../routes/home';
import {
  handleConsultationsMeta,
  handleConsultationsList,
  handleConsultationGet,
  handleConsultationUpdate,
  handleConsultationAddNote,
} from '../routes/admin/consultations';
import {
  handleContactsMeta,
  handleContactsList,
  handleContactGet,
  handleContactUpdate,
  handleContactAddNote,
} from '../routes/admin/contacts';
import {
  handleOrdersMeta,
  handleOrdersList,
  handleOrdersExport,
  handleOrderGet,
  handleOrderResendReceipt,
  handleOrderResendDownload,
  handleOrderRefund,
  handleOrderReprocess,
} from '../routes/admin/orders';
import {
  handleAnalyticsSummary,
  handleAnalyticsTimeseries,
  handleAnalyticsTopProducts,
  handleAnalyticsActivationSummary,
  handleAnalyticsConversionDispatch,
  handleAnalyticsGrowth,
  handleAnalyticsOnlineNow,
  handleAnalyticsProductsFunnel,
  handleAnalyticsLibraryEngagement,
  handleAnalyticsDevices,
  handleAnalyticsGeography,
  handleAnalyticsSourceBreakdown,
  handleAnalyticsCampaignFunnel,
  handleAnalyticsSalesFunnel,
} from '../routes/admin/analytics';
import {
  handleResourcesMeta,
  handleResourcesList,
  handleResourceGet,
  handleResourceCreate,
  handleResourceUpdate,
  handleResourceStatusTransition,
  handleResourceDuplicate,
  handleResourceDelete,
  handleResourceRestore,
  handleResourcesBulkAction,
} from '../routes/admin/resources';
import { handleResourcesIndex, handleResourceDownloadRoute, handleGetFeaturedResource } from '../routes/resources';
import { handleFreeGuideIndex } from '../routes/free-guide';
import {
  handleBlogMeta,
  handleBlogList,
  handleBlogGet,
  handleBlogCreate,
  handleBlogUpdate,
  handleBlogStatusTransition,
  handleBlogDuplicate,
  handleBlogDelete,
  handleBlogRestore,
  handleBlogBulkAction,
} from '../routes/admin/blog';
import { handleBlogIndex, handleBlogDetail, handleBlogRedirect } from '../routes/blog';
// Added Version 3.0.2 Milestone M1 (Customer Identity & Guest Checkout)
// — see docs/v3.0.2-commerce-architecture-blueprint.md. ADR-006's
// "purchase-triggered provisioning only" governed every route here
// until Affiliate Programme 2.0 added handleCustomerRegister/
// handleVerifyEmail as a deliberate, additive exception — see
// services/customer/authService.ts's registerCustomer() header comment
// for the full reasoning; the purchase-triggered path itself is
// unchanged.
import {
  handleCustomerLogin,
  handleCustomerLogout,
  handleCustomerSession,
  handleCustomerForgotPassword,
  handleCustomerSetPassword,
  handleCustomerChangePassword,
  handleCustomerRegister,
  handleVerifyEmail,
} from '../routes/customer/auth';
// Version 3.0.2 Milestone M2 (Orders, Receipts & Customer Library) —
// the Customer Library's data layer. See
// docs/v3.0.2-m2-api-planning-report.md.
import {
  handleListCustomerPurchases,
  handleGetCustomerPurchase,
  handleListCustomerReceipts,
  handleDownloadCustomerReceipt,
  handleListCustomerLicenses,
  handleGetLibraryRecommendations,
  handleUpsertLibraryProgress,
  handleGetLibraryProgress,
  handleListLibraryProgress,
  handleCreateBookmark,
  handleListBookmarksForAsset,
  handleListAllBookmarks,
  handleDeleteBookmark,
  handleRequestReaderSession,
} from '../routes/customer/purchases';
// Controlled Library Reader, Phase 2 - the controlled reader's content
// delivery endpoints. See routes/reader.ts's own header comment.
import { handleGetReaderPage, handleGetReaderChapter } from '../routes/reader';
// Version 3.1 Milestone M3 (Checkout Auto-Provisioning & Dashboard
// MVP) — Account Security's own-sessions list/revoke. See
// docs/v3.1-m3-api-gap-analysis.md's Gap 3.
import { handleListCustomerSessions, handleRevokeCustomerSession } from '../routes/customer/sessions';
// Version 3.2 Milestone M4 (Commerce & Trust Foundations) — Product
// Reviews. See docs/v3.2-m4-scope-recommendation.md.
import { handleListPublicReviews } from '../routes/reviews';
import { handleListCustomerOwnReviews, handleSubmitReview, handleDeleteOwnReview } from '../routes/customer/reviews';
import { handleAdminReviewsList, handleAdminReviewModerate } from '../routes/admin/reviews';
// Version 3.2 Milestone M4 — Coupon Engine, schema corrected per the
// M4B Required Amendment 1 (docs/v3.2-m4c-amendment-1-resolution.md).
import { handleValidateCoupon } from '../routes/coupons';
import { handleAdminCouponsList, handleAdminCouponCreate, handleAdminCouponUpdate } from '../routes/admin/coupons';

// Affiliate Programme
import { handleAffiliateClick } from '../routes/affiliates';
import {
  handleGetMyAffiliateProfile,
  handleApplyForAffiliate,
  handleGetAcademyStatus,
  handleStartAcademy,
  handleCompleteAcademy,
  handleGetAffiliateOverview,
  handleGetAffiliateProductPerformance,
  handleListMyCommissions,
  handleListMyPayouts,
  handleSetPayoutDetails,
  handleRequestPayout,
  handleListAffiliateResources,
} from '../routes/customer/affiliates';
import {
  handleAdminAffiliatesList,
  handleAdminAffiliateDetail,
  handleAdminAffiliateModerate,
  handleAdminAffiliateSuspend,
  handleAdminAffiliateReactivate,
  handleAdminAffiliateSetDefaultRate,
  handleAdminAffiliateSetProductRate,
  handleAdminCommissionsList,
  handleAdminCommissionApprove,
  handleAdminCommissionMarkPayable,
  handleAdminCommissionAdjust,
  handleAdminPayoutsList,
  handleAdminPayoutApprove,
  handleAdminPayoutProcess,
  handleAdminPayoutFail,
  handleAdminPayoutCancel,
  handleAdminResourcesList,
  handleAdminResourceCreate,
  handleAdminResourceUpdateStatus,
} from '../routes/admin/affiliates';
// P0-B (Business Intelligence backbone, first component) — advertising
// spend ledger. Read-only for now: no attribution, no CPA/ROAS. See
// routes/admin/adSpend.ts's own header comment.
import { handleAdminAdSpendList, handleAdminAdSpendCreate, handleAdminAdSpendUpdate, handleAdminAdSpendDelete } from '../routes/admin/adSpend';
// P0-D (Business Intelligence backbone) — read-only profitability and
// campaign-performance reporting, built on P0-A (fees) + P0-B (ad
// spend) + P0-C (attribution). See routes/admin/profitability.ts's own
// header comment.
import { handleProfitabilitySummary, handleProfitabilityCampaigns } from '../routes/admin/profitability';
import { handleBusinessReport, handleBusinessReportExport, handleSetExchangeRate, handleSyncAdSpend, handleImportAdSpend } from '../routes/admin/reports';
import { syncRecentMetaAdSpend, isMetaAdsConnected } from '../services/admin/adPlatformSpendService';
// Version 3.3 Milestone M5C (Activation, Analytics and Customer
// Reconciliation) — historical guest-purchase account claiming. See
// docs/v3.3-m5c-customer-reconciliation-architecture.md. A second,
// still-ADR-006-compliant call site alongside the auth.ts import
// above — see routes/customer/reconciliation.ts's own header comment.
import { handleCustomerReconcilePurchases } from '../routes/customer/reconciliation';
// Version 3.3 Milestone M5C Phase 5 (Review Lifecycle) — the
// email-linked opt-out action. See routes/customer/reviewReminders.ts.
import { handleReviewReminderOptOut } from '../routes/customer/reviewReminders';
import { sendDueReviewReminders } from '../services/customer/reviewReminderService';
// Version 4.0 Milestone C1 (Core Email Lifecycle) — same shape as the
// review-reminder pair immediately above; runs on the same Cron
// Trigger, not a new one.
import { handlePurchaseFollowupOptOut } from '../routes/customer/purchaseFollowup';
import { sendDuePurchaseFollowups } from '../services/customer/purchaseFollowupService';
import { handlePendingOrderFollowupOptOut } from '../routes/customer/pendingOrderFollowup';
import { sendDuePendingOrderFollowups } from '../services/customer/pendingOrderFollowupService';
import { handleSitemap } from '../routes/sitemap';
import { sendDueCourseLessons } from '../services/emailCourseService';
import { sendDueScheduledCampaigns } from '../services/campaignService';
import { handleGseCourseIndex, handleGseCourseRedirect } from '../routes/gse-course';
import { runScheduledCleanup as runAiGatewayRetentionCleanup } from '../services/ai/retentionCleanupService';
import { runAnalyticsRetentionSweep } from '../services/admin/analyticsRetentionService';
import { retryFailedConversions } from '../services/analytics/conversionDispatchService';
import { record as recordAuditEvent } from '../services/admin/auditService';

export type { Env };

export type RouteParams = Record<string, string | undefined>;

/** Must match the second entry of wrangler.jsonc's triggers.crons exactly. */
const UNPAID_CHECKOUT_CRON = '0 9,13,17,20 * * *';
/** Must match the third entry of wrangler.jsonc's triggers.crons exactly. */
const CAMPAIGN_ONLY_CRON = '0 7 * * *';

/** Sends due scheduled newsletter campaigns and records a cron heartbeat. */
function runScheduledCampaigns(env: Env, logger: Logger, ctx: ExecutionContext): void {
  ctx.waitUntil(
    sendDueScheduledCampaigns(env, logger, ctx)
      .then((result) =>
        recordAuditEvent(env, logger, {
          actorType: 'system',
          actorId: null,
          action: 'cron.heartbeat',
          entityType: 'scheduled_campaigns',
          entityId: null,
          metadata: { ok: true, ...result },
        })
      )
      .catch((err) => {
        const message = err instanceof Error ? err.message : String(err);
        logger.error('scheduled_campaigns.run_failed', { error: message });
        return recordAuditEvent(env, logger, {
          actorType: 'system',
          actorId: null,
          action: 'cron.heartbeat',
          entityType: 'scheduled_campaigns',
          entityId: null,
          metadata: { ok: false, error: message },
        });
      })
  );
}

// `ctx` (5th param) added in Version 2.1 Phase 6 (Newsletter
// Campaigns) — the campaign send/resume handlers need
// `ctx.waitUntil()` to run their recipient loop past the point the
// HTTP response is returned (see docs/v2.1-phase6-design.md's §4).
// Every pre-existing handler, declared with 4 params, still satisfies
// this wider type unchanged — the same "fewer params than the type
// expects" allowance already used when `params` itself was added.
type RouteHandler = (request: Request, env: Env, logger: Logger, params: RouteParams, ctx: ExecutionContext) => Promise<Response>;

interface Route {
  pattern: URLPattern;
  method: string;
  handler: RouteHandler;
}

const ROUTES: Route[] = [
  { pattern: new URLPattern({ pathname: '/api/newsletter' }), method: 'POST', handler: handleNewsletter },
  { pattern: new URLPattern({ pathname: '/api/analytics/event' }), method: 'POST', handler: handleAnalyticsEvent },
  { pattern: new URLPattern({ pathname: '/api/analytics/heartbeat' }), method: 'POST', handler: handleAnalyticsHeartbeat },
  { pattern: new URLPattern({ pathname: '/api/contact' }), method: 'POST', handler: handleContact },
  { pattern: new URLPattern({ pathname: '/api/consultation' }), method: 'POST', handler: handleConsultation },
  { pattern: new URLPattern({ pathname: '/api/checkout/sessions' }), method: 'POST', handler: handleCreateCheckoutSession },
  // Deliberately NOT rate-limited like the form/checkout endpoints —
  // signature verification (routes/webhooks.ts) is this endpoint's
  // access control; Paystack's own delivery can legitimately be
  // bursty (many events in quick succession during a sale), and a
  // per-IP rate limit would risk dropping genuine webhook deliveries.
  // See docs/payment-verification.md's "Webhook security."
  { pattern: new URLPattern({ pathname: '/api/webhooks/paystack' }), method: 'POST', handler: handlePaystackWebhook },
  // Added Version 1.2 Sprint 2.5 (Digital Fulfilment Platform) — see
  // docs/digital-fulfilment.md.
  { pattern: new URLPattern({ pathname: '/api/purchases/:reference' }), method: 'GET', handler: handleGetPurchaseStatus },
  { pattern: new URLPattern({ pathname: '/api/purchases/:reference/downloads' }), method: 'POST', handler: handleRequestDownload },
  // Digital Library Phase 7A (Personal Learning Library, Reader
  // Foundation) — mints a non-consuming 'view' token; redeemed through
  // the exact same GET /api/download/:token handler below, not a
  // second download mechanism. See routes/purchases.ts's own header
  // comment on handleRequestReadAccess.
  { pattern: new URLPattern({ pathname: '/api/purchases/:reference/read-access' }), method: 'POST', handler: handleRequestReadAccess },
  { pattern: new URLPattern({ pathname: '/api/download/:token' }), method: 'GET', handler: handleDownload },
  // Milestone M2 (Orders, Receipts & Customer Library) — guest,
  // reference-scoped receipt download (ADR-013 tier 2).
  { pattern: new URLPattern({ pathname: '/api/purchases/:reference/receipt-download' }), method: 'POST', handler: handleRequestReceiptDownload },
  { pattern: new URLPattern({ pathname: '/api/download-receipt/:token' }), method: 'GET', handler: handleDownloadReceipt },
  // Added for newsletter compliance — docs/newsletter-unsubscribe-design.md.
  // GET is a safe, non-mutating status check; POST is the actual
  // confirm action (also what Resend's List-Unsubscribe-Post header
  // points mail clients' native one-click button at).
  { pattern: new URLPattern({ pathname: '/api/newsletter/unsubscribe/:token' }), method: 'GET', handler: handleUnsubscribeStatus },
  { pattern: new URLPattern({ pathname: '/api/newsletter/unsubscribe/:token' }), method: 'POST', handler: handleUnsubscribeConfirm },
  // Added Version 2.0 Phase 0.1 (Authentication Foundation) — see
  // docs/v2-authentication-design.md. The only /api/admin/* routes that
  // exist so far; every other admin module remains out of scope until
  // its own phase.
  { pattern: new URLPattern({ pathname: '/api/admin/auth/login' }), method: 'POST', handler: handleAdminLogin },
  { pattern: new URLPattern({ pathname: '/api/admin/auth/logout' }), method: 'POST', handler: handleAdminLogout },
  { pattern: new URLPattern({ pathname: '/api/admin/auth/session' }), method: 'GET', handler: handleAdminSession },
  // Added Version 2.1 Phase 3 (Identity & Security) — see
  // docs/v2.1-architecture-plan.md Section 6 and
  // docs/v2.1-phase3-implementation.md.
  { pattern: new URLPattern({ pathname: '/api/admin/auth/change-password' }), method: 'POST', handler: handleChangePassword },
  { pattern: new URLPattern({ pathname: '/api/admin/auth/analytics-mode' }), method: 'PUT', handler: handleUpdateAnalyticsMode },
  { pattern: new URLPattern({ pathname: '/api/admin/auth/forgot-password' }), method: 'POST', handler: handleForgotPassword },
  { pattern: new URLPattern({ pathname: '/api/admin/auth/reset-password' }), method: 'POST', handler: handleResetPassword },
  { pattern: new URLPattern({ pathname: '/api/admin/auth/sessions' }), method: 'GET', handler: handleListSessions },
  { pattern: new URLPattern({ pathname: '/api/admin/auth/sessions/:id/revoke' }), method: 'POST', handler: handleRevokeSession },
  { pattern: new URLPattern({ pathname: '/api/admin/auth/login-history' }), method: 'GET', handler: handleLoginHistory },
  // Public, unauthenticated — Version 2.1 Phase 4 (User Management).
  // Grouped with the other public admin-auth flows (forgot/reset-
  // password) since an invitee has no session yet; handlers live in
  // routes/admin/users.ts to keep every user-management concern in one
  // file. See docs/v2.1-phase4-design.md.
  { pattern: new URLPattern({ pathname: '/api/admin/auth/accept-invite' }), method: 'GET', handler: handleValidateInvite },
  { pattern: new URLPattern({ pathname: '/api/admin/auth/accept-invite' }), method: 'POST', handler: handleAcceptInvite },
  // Added Version 2.0 Phase 0.2 (Admin Shell) — see
  // docs/v2-admin-shell-architecture.md. The dashboard's only real data
  // source; every other admin module route remains out of scope until
  // its own phase.
  { pattern: new URLPattern({ pathname: '/api/admin/dashboard/summary' }), method: 'GET', handler: handleAdminDashboardSummary },
  // Version 3.5 (Executive Dashboard & Business Intelligence).
  { pattern: new URLPattern({ pathname: '/api/admin/dashboard/health' }), method: 'GET', handler: handleDashboardHealth },
  { pattern: new URLPattern({ pathname: '/api/admin/dashboard/executive-summary' }), method: 'GET', handler: handleDashboardExecutiveSummary },
  { pattern: new URLPattern({ pathname: '/api/admin/dashboard/charts' }), method: 'GET', handler: handleDashboardCharts },
  { pattern: new URLPattern({ pathname: '/api/admin/dashboard/customer-insights' }), method: 'GET', handler: handleDashboardCustomerInsights },
  { pattern: new URLPattern({ pathname: '/api/admin/dashboard/operational' }), method: 'GET', handler: handleDashboardOperational },
  { pattern: new URLPattern({ pathname: '/api/admin/dashboard/alerts' }), method: 'GET', handler: handleDashboardAlerts },
  { pattern: new URLPattern({ pathname: '/api/admin/dashboard/traffic' }), method: 'GET', handler: handleDashboardTraffic },
  { pattern: new URLPattern({ pathname: '/api/admin/dashboard/email-lifecycle' }), method: 'GET', handler: handleDashboardEmailLifecycle },
  { pattern: new URLPattern({ pathname: '/api/admin/dashboard/acquisition-sources' }), method: 'GET', handler: handleDashboardAcquisitionSources },
  { pattern: new URLPattern({ pathname: '/api/admin/archive/summary' }), method: 'GET', handler: handleArchiveSummary },
  { pattern: new URLPattern({ pathname: '/api/admin/archive/:entity' }), method: 'GET', handler: handleArchiveEntityRecords },
  { pattern: new URLPattern({ pathname: '/api/admin/archive/:entity/:id' }), method: 'GET', handler: handleArchiveRecordDetail },
  { pattern: new URLPattern({ pathname: '/api/admin/archive/:entity/:id/classification' }), method: 'PUT', handler: handleArchivePromoteRecord },
  { pattern: new URLPattern({ pathname: '/api/admin/production-baseline' }), method: 'GET', handler: handleListProductionBaselines },
  { pattern: new URLPattern({ pathname: '/api/admin/production-baseline' }), method: 'POST', handler: handleCaptureProductionBaseline },
  // Same-Origin Routing Proof of Concept (docs/v2-same-origin-routing-poc.md)
  // — the first thing verified through the new robayerwealthlab.com/api/*
  // Workers Route, before anything that touches real state.
  { pattern: new URLPattern({ pathname: '/api/health' }), method: 'GET', handler: handleHealth },
  // Added Version 2.0 Phase 1 (Media Library) — see
  // docs/v2-media-library-spec.md. Ordered before the public file
  // route below so a future collision between an admin sub-path and a
  // storage key can never happen (they're disjoint prefixes anyway,
  // but explicit order removes any doubt).
  { pattern: new URLPattern({ pathname: '/api/admin/media' }), method: 'POST', handler: handleMediaUpload },
  { pattern: new URLPattern({ pathname: '/api/admin/media' }), method: 'GET', handler: handleMediaList },
  { pattern: new URLPattern({ pathname: '/api/admin/media/:id' }), method: 'GET', handler: handleMediaGet },
  { pattern: new URLPattern({ pathname: '/api/admin/media/:id' }), method: 'PATCH', handler: handleMediaUpdate },
  { pattern: new URLPattern({ pathname: '/api/admin/media/:id/replace' }), method: 'POST', handler: handleMediaReplace },
  { pattern: new URLPattern({ pathname: '/api/admin/media/:id' }), method: 'DELETE', handler: handleMediaDelete },
  { pattern: new URLPattern({ pathname: '/api/admin/media/:id/restore' }), method: 'POST', handler: handleMediaRestore },
  // Public — no auth, matching assets/covers/*.png's existing trust
  // model. `:key(.*)` captures the full remaining path including
  // slashes, since a real storage key is itself a path
  // (media/images/books/<uuid>.jpg) — see routes/media.ts.
  { pattern: new URLPattern({ pathname: '/api/media/file/:key(.*)' }), method: 'GET', handler: handleMediaFile },
  // Added Homepage Modernization Part 4 (CMS Logo Management) — see
  // services/admin/brandingService.ts. Public GET has no auth, matching
  // /api/media/file's trust model (a resolved logo URL is exactly as
  // public as the underlying Media Library asset it points to).
  { pattern: new URLPattern({ pathname: '/api/admin/branding' }), method: 'GET', handler: handleGetBranding },
  { pattern: new URLPattern({ pathname: '/api/admin/branding' }), method: 'PATCH', handler: handleUpdateBranding },
  { pattern: new URLPattern({ pathname: '/api/branding' }), method: 'GET', handler: handleGetPublicBranding },
  { pattern: new URLPattern({ pathname: '/api/hero' }), method: 'GET', handler: handleGetPublicHero },
  { pattern: new URLPattern({ pathname: '/api/announcement' }), method: 'GET', handler: handleGetPublicAnnouncement },
  // Version 3.5.1 (Homepage CMS Completion) - see routes/resources.ts's own header comment on this endpoint.
  { pattern: new URLPattern({ pathname: '/api/resources/featured' }), method: 'GET', handler: handleGetFeaturedResource },
  // Added Version 2.0 Phase 2 (Products Module) — see
  // docs/products-module-implementation.md. `/api/admin/products/meta` and
  // `/api/admin/products/bulk` are ordered before `/api/admin/products/:id`
  // so their literal path never gets swallowed as an `:id` value by the
  // dynamic route below (first-match-wins array order).
  { pattern: new URLPattern({ pathname: '/api/admin/products/meta' }), method: 'GET', handler: handleProductsMeta },
  { pattern: new URLPattern({ pathname: '/api/admin/products/bulk' }), method: 'POST', handler: handleProductsBulkAction },
  { pattern: new URLPattern({ pathname: '/api/admin/products' }), method: 'GET', handler: handleProductsList },
  { pattern: new URLPattern({ pathname: '/api/admin/products' }), method: 'POST', handler: handleProductCreate },
  { pattern: new URLPattern({ pathname: '/api/admin/products/:id' }), method: 'GET', handler: handleProductGet },
  { pattern: new URLPattern({ pathname: '/api/admin/products/:id' }), method: 'PATCH', handler: handleProductUpdate },
  { pattern: new URLPattern({ pathname: '/api/admin/products/:id' }), method: 'DELETE', handler: handleProductDelete },
  { pattern: new URLPattern({ pathname: '/api/admin/products/:id/restore' }), method: 'POST', handler: handleProductRestore },
  { pattern: new URLPattern({ pathname: '/api/admin/products/:id/duplicate' }), method: 'POST', handler: handleProductDuplicate },
  { pattern: new URLPattern({ pathname: '/api/admin/products/:id/status' }), method: 'POST', handler: handleProductStatusTransition },
  { pattern: new URLPattern({ pathname: '/api/admin/products/:id/files' }), method: 'PUT', handler: handleProductFilesUpdate },
  { pattern: new URLPattern({ pathname: '/api/admin/products/:id/backfill-entitlements' }), method: 'POST', handler: handleProductBackfillEntitlements },
  { pattern: new URLPattern({ pathname: '/api/admin/products/:id/gallery' }), method: 'PUT', handler: handleProductGalleryUpdate },
  { pattern: new URLPattern({ pathname: '/api/admin/products/:id/relations' }), method: 'PUT', handler: handleProductRelationsUpdate },
  { pattern: new URLPattern({ pathname: '/api/admin/products/:id/bundle-items' }), method: 'PUT', handler: handleProductBundleItemsUpdate },
  // Public — no auth, only publicly-listed statuses. Ordered after the
  // admin routes above for readability; no collision risk since the
  // path prefixes are disjoint (`/api/admin/products` vs `/api/products`).
  { pattern: new URLPattern({ pathname: '/api/products' }), method: 'GET', handler: handlePublicProductsList },
  { pattern: new URLPattern({ pathname: '/api/products/:slug' }), method: 'GET', handler: handlePublicProductGet },
  // Added Version 2.0 Phase 3 (Operational Visibility — Consultation
  // Manager) — see docs/v2.0-phase3-architecture-plan.md. Every route
  // here is open to all three authenticated roles (including `support`)
  // for both reads and writes — see routes/admin/consultations.ts's
  // header comment for why this deliberately differs from Products'
  // editor-only-writes convention.
  // /meta ordered before /:id so the literal path never gets swallowed
  // as an :id value by the dynamic route below (first-match-wins array
  // order) — same discipline as Products' own /meta and /bulk routes.
  { pattern: new URLPattern({ pathname: '/api/admin/consultations/meta' }), method: 'GET', handler: handleConsultationsMeta },
  { pattern: new URLPattern({ pathname: '/api/admin/consultations' }), method: 'GET', handler: handleConsultationsList },
  { pattern: new URLPattern({ pathname: '/api/admin/consultations/:id' }), method: 'GET', handler: handleConsultationGet },
  { pattern: new URLPattern({ pathname: '/api/admin/consultations/:id' }), method: 'PATCH', handler: handleConsultationUpdate },
  { pattern: new URLPattern({ pathname: '/api/admin/consultations/:id/notes' }), method: 'POST', handler: handleConsultationAddNote },

  { pattern: new URLPattern({ pathname: '/api/admin/contacts/meta' }), method: 'GET', handler: handleContactsMeta },
  { pattern: new URLPattern({ pathname: '/api/admin/contacts' }), method: 'GET', handler: handleContactsList },
  { pattern: new URLPattern({ pathname: '/api/admin/contacts/:id' }), method: 'GET', handler: handleContactGet },
  { pattern: new URLPattern({ pathname: '/api/admin/contacts/:id' }), method: 'PATCH', handler: handleContactUpdate },
  { pattern: new URLPattern({ pathname: '/api/admin/contacts/:id/notes' }), method: 'POST', handler: handleContactAddNote },
  // Orders (Phase 3 Stage 3) — `/meta` ordered before `/:reference`,
  // same reasoning as consultations/contacts above.
  { pattern: new URLPattern({ pathname: '/api/admin/orders/meta' }), method: 'GET', handler: handleOrdersMeta },
  { pattern: new URLPattern({ pathname: '/api/admin/orders' }), method: 'GET', handler: handleOrdersList },
  { pattern: new URLPattern({ pathname: '/api/admin/orders/export' }), method: 'GET', handler: handleOrdersExport },
  { pattern: new URLPattern({ pathname: '/api/admin/orders/:reference' }), method: 'GET', handler: handleOrderGet },
  { pattern: new URLPattern({ pathname: '/api/admin/orders/:reference/resend-receipt' }), method: 'POST', handler: handleOrderResendReceipt },
  { pattern: new URLPattern({ pathname: '/api/admin/orders/:reference/resend-download' }), method: 'POST', handler: handleOrderResendDownload },
  // Milestone M2 (Orders, Receipts & Customer Library) — internal,
  // admin-triggered refund/revocation action (ADR-003).
  { pattern: new URLPattern({ pathname: '/api/admin/orders/:reference/refund' }), method: 'POST', handler: handleOrderRefund },
  // Remediation for a purchase wrongly marked failed/expired by a bug —
  // see commerceService.adminReprocessPurchase()'s own doc comment.
  { pattern: new URLPattern({ pathname: '/api/admin/orders/:reference/reprocess' }), method: 'POST', handler: handleOrderReprocess },
  // Analytics (Phase 3 Stage 4) — read-only, no role gate beyond auth.
  { pattern: new URLPattern({ pathname: '/api/admin/analytics/summary' }), method: 'GET', handler: handleAnalyticsSummary },
  { pattern: new URLPattern({ pathname: '/api/admin/analytics/timeseries' }), method: 'GET', handler: handleAnalyticsTimeseries },
  { pattern: new URLPattern({ pathname: '/api/admin/analytics/top-products' }), method: 'GET', handler: handleAnalyticsTopProducts },
  // Version 3.3 Milestone M5C — activation/reconciliation/conversion-funnel metrics for the Business Dashboard extension.
  { pattern: new URLPattern({ pathname: '/api/admin/analytics/activation-summary' }), method: 'GET', handler: handleAnalyticsActivationSummary },
  { pattern: new URLPattern({ pathname: '/api/admin/analytics/conversion-dispatch' }), method: 'GET', handler: handleAnalyticsConversionDispatch },
  // Analytics & User-Activity Baseline — registered users/unique visitors, Online Now, per-book funnel, device/country breakdown.
  { pattern: new URLPattern({ pathname: '/api/admin/analytics/growth' }), method: 'GET', handler: handleAnalyticsGrowth },
  { pattern: new URLPattern({ pathname: '/api/admin/analytics/online-now' }), method: 'GET', handler: handleAnalyticsOnlineNow },
  { pattern: new URLPattern({ pathname: '/api/admin/analytics/products/funnel' }), method: 'GET', handler: handleAnalyticsProductsFunnel },
  // Phase 8 (Digital Library Observability) — per-book reader opens/AI questions/citation clicks/resume shown-accepted-restarted, plus site-wide AI-mode breakdown.
  { pattern: new URLPattern({ pathname: '/api/admin/analytics/library-engagement' }), method: 'GET', handler: handleAnalyticsLibraryEngagement },
  { pattern: new URLPattern({ pathname: '/api/admin/analytics/devices' }), method: 'GET', handler: handleAnalyticsDevices },
  { pattern: new URLPattern({ pathname: '/api/admin/analytics/geography' }), method: 'GET', handler: handleAnalyticsGeography },
  // Reliable Sales Funnel Measurement pass — source-level and campaign-level funnels.
  { pattern: new URLPattern({ pathname: '/api/admin/analytics/sources' }), method: 'GET', handler: handleAnalyticsSourceBreakdown },
  { pattern: new URLPattern({ pathname: '/api/admin/analytics/campaigns/:campaignId/funnel' }), method: 'GET', handler: handleAnalyticsCampaignFunnel },
  { pattern: new URLPattern({ pathname: '/api/admin/analytics/funnel' }), method: 'GET', handler: handleAnalyticsSalesFunnel },
  // Added Version 2.1 Phase 1 (Resources CMS) — see
  // docs/v2.1-architecture-plan.md Section 3. Mirrors Products' exact
  // admin route shape (editor/super_admin writes, every role reads);
  // `/meta` and `/bulk` ordered before `/:id`, same discipline as
  // Products/Orders/Consultations above.
  { pattern: new URLPattern({ pathname: '/api/admin/resources/meta' }), method: 'GET', handler: handleResourcesMeta },
  { pattern: new URLPattern({ pathname: '/api/admin/resources/bulk' }), method: 'POST', handler: handleResourcesBulkAction },
  { pattern: new URLPattern({ pathname: '/api/admin/resources' }), method: 'GET', handler: handleResourcesList },
  { pattern: new URLPattern({ pathname: '/api/admin/resources' }), method: 'POST', handler: handleResourceCreate },
  { pattern: new URLPattern({ pathname: '/api/admin/resources/:id' }), method: 'GET', handler: handleResourceGet },
  { pattern: new URLPattern({ pathname: '/api/admin/resources/:id' }), method: 'PATCH', handler: handleResourceUpdate },
  { pattern: new URLPattern({ pathname: '/api/admin/resources/:id' }), method: 'DELETE', handler: handleResourceDelete },
  { pattern: new URLPattern({ pathname: '/api/admin/resources/:id/restore' }), method: 'POST', handler: handleResourceRestore },
  { pattern: new URLPattern({ pathname: '/api/admin/resources/:id/duplicate' }), method: 'POST', handler: handleResourceDuplicate },
  { pattern: new URLPattern({ pathname: '/api/admin/resources/:id/status' }), method: 'POST', handler: handleResourceStatusTransition },
  // Added Version 2.1 Phase 2 (Blog CMS) — see
  // docs/v2.1-architecture-plan.md Section 4. Same admin route shape
  // as Resources; `/meta` and `/bulk` ordered before `/:id`.
  { pattern: new URLPattern({ pathname: '/api/admin/blog/meta' }), method: 'GET', handler: handleBlogMeta },
  { pattern: new URLPattern({ pathname: '/api/admin/blog/bulk' }), method: 'POST', handler: handleBlogBulkAction },
  { pattern: new URLPattern({ pathname: '/api/admin/blog' }), method: 'GET', handler: handleBlogList },
  { pattern: new URLPattern({ pathname: '/api/admin/blog' }), method: 'POST', handler: handleBlogCreate },
  { pattern: new URLPattern({ pathname: '/api/admin/blog/:id' }), method: 'GET', handler: handleBlogGet },
  { pattern: new URLPattern({ pathname: '/api/admin/blog/:id' }), method: 'PATCH', handler: handleBlogUpdate },
  { pattern: new URLPattern({ pathname: '/api/admin/blog/:id' }), method: 'DELETE', handler: handleBlogDelete },
  { pattern: new URLPattern({ pathname: '/api/admin/blog/:id/restore' }), method: 'POST', handler: handleBlogRestore },
  { pattern: new URLPattern({ pathname: '/api/admin/blog/:id/duplicate' }), method: 'POST', handler: handleBlogDuplicate },
  { pattern: new URLPattern({ pathname: '/api/admin/blog/:id/status' }), method: 'POST', handler: handleBlogStatusTransition },
  // Added Version 2.1 Phase 4 (User Management) — see
  // docs/v2.1-phase4-design.md. super_admin-only (enforced inside each
  // handler, not by this table). Static paths (`/invite`,
  // `/invites/:id/...`) ordered before the `/:id` wildcard so `invite`
  // and `invites` are never mistaken for an admin id.
  { pattern: new URLPattern({ pathname: '/api/admin/users' }), method: 'GET', handler: handleListAdmins },
  { pattern: new URLPattern({ pathname: '/api/admin/users/invite' }), method: 'POST', handler: handleInviteAdmin },
  { pattern: new URLPattern({ pathname: '/api/admin/users/invites/:id/resend' }), method: 'POST', handler: handleResendInvite },
  { pattern: new URLPattern({ pathname: '/api/admin/users/invites/:id' }), method: 'DELETE', handler: handleCancelInvite },
  { pattern: new URLPattern({ pathname: '/api/admin/users/:id' }), method: 'GET', handler: handleGetAdmin },
  { pattern: new URLPattern({ pathname: '/api/admin/users/:id' }), method: 'PATCH', handler: handleEditAdmin },
  { pattern: new URLPattern({ pathname: '/api/admin/users/:id' }), method: 'DELETE', handler: handleDeleteAdmin },
  { pattern: new URLPattern({ pathname: '/api/admin/users/:id/restore' }), method: 'POST', handler: handleRestoreAdmin },
  { pattern: new URLPattern({ pathname: '/api/admin/users/:id/disable' }), method: 'POST', handler: handleDisableAdmin },
  { pattern: new URLPattern({ pathname: '/api/admin/users/:id/reactivate' }), method: 'POST', handler: handleReactivateAdmin },
  { pattern: new URLPattern({ pathname: '/api/admin/users/:id/force-password-reset' }), method: 'POST', handler: handleForcePasswordReset },
  { pattern: new URLPattern({ pathname: '/api/admin/users/:id/force-password-change' }), method: 'POST', handler: handleForcePasswordChange },
  { pattern: new URLPattern({ pathname: '/api/admin/users/:id/force-logout' }), method: 'POST', handler: handleForceLogout },
  { pattern: new URLPattern({ pathname: '/api/admin/users/:id/unlock' }), method: 'POST', handler: handleUnlockAdmin },
  // Added Version 2.1 Phase 5 (Settings) — see
  // docs/v2.1-phase5-design.md. super_admin-only for reads and writes
  // alike (enforced inside each handler, not by this table).
  { pattern: new URLPattern({ pathname: '/api/admin/settings' }), method: 'GET', handler: handleGetSettings },
  { pattern: new URLPattern({ pathname: '/api/admin/settings' }), method: 'PATCH', handler: handleUpdateSettings },
  { pattern: new URLPattern({ pathname: '/api/admin/settings/status' }), method: 'GET', handler: handleSettingsStatus },
  { pattern: new URLPattern({ pathname: '/api/admin/settings/ai-gateway/test' }), method: 'POST', handler: handleAiGatewayTest },
  // Static suffixes registered before the /:id pattern below — same
  // ordering precedent as /api/admin/orders/meta vs /api/admin/orders/:reference.
  { pattern: new URLPattern({ pathname: '/api/admin/ai-usage/export' }), method: 'GET', handler: handleExportAiUsageCsv },
  { pattern: new URLPattern({ pathname: '/api/admin/ai-usage/analytics' }), method: 'GET', handler: handleGetAiUsageAnalytics },
  { pattern: new URLPattern({ pathname: '/api/admin/ai-usage' }), method: 'GET', handler: handleListAiUsage },
  { pattern: new URLPattern({ pathname: '/api/admin/ai-usage/:id' }), method: 'GET', handler: handleGetAiUsageDetail },
  // Version 5.0 Milestone 2 (Knowledge Base).
  { pattern: new URLPattern({ pathname: '/api/admin/knowledge-base/status' }), method: 'GET', handler: handleKnowledgeBaseStatus },
  { pattern: new URLPattern({ pathname: '/api/admin/knowledge-base/documents' }), method: 'GET', handler: handleKnowledgeBaseDocuments },
  { pattern: new URLPattern({ pathname: '/api/admin/knowledge-base/runs' }), method: 'GET', handler: handleKnowledgeBaseRuns },
  { pattern: new URLPattern({ pathname: '/api/admin/knowledge-base/reindex' }), method: 'POST', handler: handleKnowledgeBaseReindex },
  { pattern: new URLPattern({ pathname: '/api/admin/knowledge-base/rebuild' }), method: 'POST', handler: handleKnowledgeBaseRebuild },
  { pattern: new URLPattern({ pathname: '/api/admin/knowledge-base/search-test' }), method: 'POST', handler: handleKnowledgeBaseSearchTest },
  { pattern: new URLPattern({ pathname: '/api/admin/knowledge-base/search-analytics' }), method: 'GET', handler: handleKnowledgeBaseSearchAnalytics },
  { pattern: new URLPattern({ pathname: '/api/admin/knowledge-base/embedding-versions' }), method: 'GET', handler: handleKnowledgeBaseEmbeddingVersions },
  { pattern: new URLPattern({ pathname: '/api/admin/knowledge-base/dead-letters' }), method: 'GET', handler: handleKnowledgeBaseDeadLetters },
  { pattern: new URLPattern({ pathname: '/api/admin/knowledge-base/dead-letters/:id/retry' }), method: 'POST', handler: handleKnowledgeBaseRetryDeadLetter },
  // Added Version 2.1 Phase 6 (Newsletter Campaigns) — see
  // docs/v2.1-phase6-design.md. `subscribed-count` is a static path
  // and must be ordered before the `:id` wildcard patterns below, the
  // same lesson already learned in Phase 4's invite routes. Draft/edit/
  // delete/test are editor+super_admin; send/resume are super_admin
  // only (enforced inside each handler, not by this table).
  { pattern: new URLPattern({ pathname: '/api/admin/newsletter/campaigns' }), method: 'GET', handler: handleListCampaigns },
  { pattern: new URLPattern({ pathname: '/api/admin/newsletter/campaigns' }), method: 'POST', handler: handleCreateCampaign },
  { pattern: new URLPattern({ pathname: '/api/admin/newsletter/campaigns/subscribed-count' }), method: 'GET', handler: handleSubscribedCount },
  { pattern: new URLPattern({ pathname: '/api/admin/newsletter/campaigns/:id' }), method: 'GET', handler: handleGetCampaign },
  { pattern: new URLPattern({ pathname: '/api/admin/newsletter/campaigns/:id' }), method: 'PATCH', handler: handleUpdateCampaign },
  { pattern: new URLPattern({ pathname: '/api/admin/newsletter/campaigns/:id' }), method: 'DELETE', handler: handleDeleteCampaign },
  { pattern: new URLPattern({ pathname: '/api/admin/newsletter/campaigns/:id/test' }), method: 'POST', handler: handleTestCampaign },
  { pattern: new URLPattern({ pathname: '/api/admin/newsletter/campaigns/:id/send' }), method: 'POST', handler: handleSendCampaign },
  { pattern: new URLPattern({ pathname: '/api/admin/newsletter/campaigns/:id/resume' }), method: 'POST', handler: handleResumeCampaign },
  // Added Version 2.0 Phase 2 (Products Module) — public site
  // integration. This Worker fully owns `/books/*` via a new Workers
  // Route (wrangler.jsonc) — see routes/books.ts's header comment for
  // why it never falls through to GitHub Pages for any case (index,
  // known slug, unknown slug all render/404 from D1 directly). Ordered
  // last since `/books/*` is the broadest pattern on this table.
  { pattern: new URLPattern({ pathname: '/' }), method: 'GET', handler: handleHomepage },
  { pattern: new URLPattern({ pathname: '/sitemap.xml' }), method: 'GET', handler: handleSitemap },
  { pattern: new URLPattern({ pathname: '/books/' }), method: 'GET', handler: handleBooksIndex },
  { pattern: new URLPattern({ pathname: '/books/:slug/' }), method: 'GET', handler: handleBookDetail },
  { pattern: new URLPattern({ pathname: '/books/:slug' }), method: 'GET', handler: handleBookRedirect },
  // Added Version 2.1 Phase 1 (Resources CMS) — public site
  // integration, identical `/books/*` Workers Route pattern. `/download`
  // ordered before the (nonexistent) detail pattern since Resources has
  // no per-resource detail page — only the index and a real download
  // action, matching this content type's simpler, single-file shape.
  { pattern: new URLPattern({ pathname: '/resources/' }), method: 'GET', handler: handleResourcesIndex },
  { pattern: new URLPattern({ pathname: '/resources/:slug/download' }), method: 'GET', handler: handleResourceDownloadRoute },
  // Added Phase 11 (Free Guide modernization) — identical pattern, own
  // Workers Route. See routes/free-guide.ts's header comment.
  { pattern: new URLPattern({ pathname: '/free-guide/' }), method: 'GET', handler: handleFreeGuideIndex },
  // Free email course signup page; same Workers Route arrangement as /free-guide/.
  { pattern: new URLPattern({ pathname: '/gse-course/' }), method: 'GET', handler: handleGseCourseIndex },
  { pattern: new URLPattern({ pathname: '/gse-course' }), method: 'GET', handler: handleGseCourseRedirect },
  // Added Version 2.1 Phase 2 (Blog CMS) — public site integration,
  // identical `/books/*`/`/resources/*` Workers Route pattern. Has a
  // real per-post detail page (unlike Resources) — mirrors `/books/*`'s
  // shape exactly.
  { pattern: new URLPattern({ pathname: '/blog/' }), method: 'GET', handler: handleBlogIndex },
  { pattern: new URLPattern({ pathname: '/blog/:slug/' }), method: 'GET', handler: handleBlogDetail },
  { pattern: new URLPattern({ pathname: '/blog/:slug' }), method: 'GET', handler: handleBlogRedirect },
  // Added Version 3.0.2 Milestone M1 (Customer Identity & Guest
  // Checkout) — see docs/v3.0.2-commerce-architecture-blueprint.md.
  // Every /api/customer/auth/* route below is either
  // unauthenticated-by-design (login, forgot-password, set-password,
  // register, verify-email — mirroring admin auth's equivalent public
  // flows) or requires an existing session (logout, session,
  // change-password).
  { pattern: new URLPattern({ pathname: '/api/customer/auth/login' }), method: 'POST', handler: handleCustomerLogin },
  // Affiliate Programme 2.0 — see routes/customer/auth.ts's own header
  // comment on this being a deliberate, additive exception to ADR-006.
  { pattern: new URLPattern({ pathname: '/api/customer/auth/register' }), method: 'POST', handler: handleCustomerRegister },
  { pattern: new URLPattern({ pathname: '/api/customer/auth/verify-email' }), method: 'GET', handler: handleVerifyEmail },
  { pattern: new URLPattern({ pathname: '/api/customer/auth/logout' }), method: 'POST', handler: handleCustomerLogout },
  { pattern: new URLPattern({ pathname: '/api/customer/auth/session' }), method: 'GET', handler: handleCustomerSession },
  { pattern: new URLPattern({ pathname: '/api/customer/auth/forgot-password' }), method: 'POST', handler: handleCustomerForgotPassword },
  { pattern: new URLPattern({ pathname: '/api/customer/auth/set-password' }), method: 'POST', handler: handleCustomerSetPassword },
  // Version 3.1 Milestone M3 — the Account Security page's own
  // change-password action (already-logged-in, distinct from
  // set-password's emailed-token flow above).
  { pattern: new URLPattern({ pathname: '/api/customer/auth/change-password' }), method: 'POST', handler: handleCustomerChangePassword },
  // Version 3.3 Milestone M5C — historical guest-purchase account
  // claiming. Unauthenticated-by-design, same reasoning as
  // forgot-password above: there is no session yet at the point this
  // is called.
  { pattern: new URLPattern({ pathname: '/api/customer/reconcile-purchases' }), method: 'POST', handler: handleCustomerReconcilePurchases },
  // Version 3.3 Milestone M5C Phase 5 — the review-reminder email's one-click opt-out link.
  { pattern: new URLPattern({ pathname: '/api/customer/review-reminders/opt-out' }), method: 'GET', handler: handleReviewReminderOptOut },
  // Version 4.0 Milestone C1 (Core Email Lifecycle) — the purchase-followup email's one-click opt-out link.
  { pattern: new URLPattern({ pathname: '/api/customer/purchase-followup/opt-out' }), method: 'GET', handler: handlePurchaseFollowupOptOut },
  // GET for the link in the email, POST for the one-click button mail apps show (List-Unsubscribe-Post).
  { pattern: new URLPattern({ pathname: '/api/customer/pending-order-followup/opt-out' }), method: 'GET', handler: handlePendingOrderFollowupOptOut },
  { pattern: new URLPattern({ pathname: '/api/customer/pending-order-followup/opt-out' }), method: 'POST', handler: handlePendingOrderFollowupOptOut },
  // Milestone M2 (Orders, Receipts & Customer Library) — `/receipts`
  // ordered before `/receipts/:receiptNumber/download`'s more specific
  // pattern is irrelevant here since URLPattern matches by exact
  // pathname shape, not by list order, but grouped together for
  // readability, same convention as the admin orders block above.
  { pattern: new URLPattern({ pathname: '/api/customer/purchases' }), method: 'GET', handler: handleListCustomerPurchases },
  { pattern: new URLPattern({ pathname: '/api/customer/purchases/:reference' }), method: 'GET', handler: handleGetCustomerPurchase },
  { pattern: new URLPattern({ pathname: '/api/customer/receipts' }), method: 'GET', handler: handleListCustomerReceipts },
  { pattern: new URLPattern({ pathname: '/api/customer/receipts/:receiptNumber/download' }), method: 'GET', handler: handleDownloadCustomerReceipt },
  { pattern: new URLPattern({ pathname: '/api/customer/licenses' }), method: 'GET', handler: handleListCustomerLicenses },
  { pattern: new URLPattern({ pathname: '/api/customer/library/recommendations' }), method: 'GET', handler: handleGetLibraryRecommendations },
  // Digital Library Phase 7B (Personal Reading Experience) — real,
  // persisted reading position. See routes/customer/purchases.ts's own
  // header comment on why these require requireCustomerAuth, unlike
  // the reference-scoped Download/Read endpoints above.
  { pattern: new URLPattern({ pathname: '/api/customer/library/progress' }), method: 'GET', handler: handleListLibraryProgress },
  { pattern: new URLPattern({ pathname: '/api/customer/purchases/:reference/progress' }), method: 'GET', handler: handleGetLibraryProgress },
  { pattern: new URLPattern({ pathname: '/api/customer/purchases/:reference/progress' }), method: 'POST', handler: handleUpsertLibraryProgress },
  { pattern: new URLPattern({ pathname: '/api/customer/bookmarks' }), method: 'GET', handler: handleListAllBookmarks },
  { pattern: new URLPattern({ pathname: '/api/customer/bookmarks/:id' }), method: 'DELETE', handler: handleDeleteBookmark },
  { pattern: new URLPattern({ pathname: '/api/customer/purchases/:reference/bookmarks' }), method: 'GET', handler: handleListBookmarksForAsset },
  { pattern: new URLPattern({ pathname: '/api/customer/purchases/:reference/bookmarks' }), method: 'POST', handler: handleCreateBookmark },

  // Controlled Library Reader, Phase 2 - reader session mint
  // (customer-auth-gated) and the token-scoped page/chapter content
  // endpoints (matching the existing GET /api/download/:token
  // bearer-token-in-URL pattern).
  { pattern: new URLPattern({ pathname: '/api/customer/purchases/:reference/reader-session' }), method: 'POST', handler: handleRequestReaderSession },
  { pattern: new URLPattern({ pathname: '/api/reader/:sessionToken/page/:pageNumber' }), method: 'GET', handler: handleGetReaderPage },
  { pattern: new URLPattern({ pathname: '/api/reader/:sessionToken/chapter/:chapterReference' }), method: 'GET', handler: handleGetReaderChapter },
  // Version 3.1 Milestone M3 — Account Security's own-sessions list/revoke.
  { pattern: new URLPattern({ pathname: '/api/customer/sessions' }), method: 'GET', handler: handleListCustomerSessions },
  { pattern: new URLPattern({ pathname: '/api/customer/sessions/:sessionId/revoke' }), method: 'POST', handler: handleRevokeCustomerSession },

  // Version 3.2 Milestone M4 (Commerce & Trust Foundations) — Product
  // Reviews. See docs/v3.2-m4-scope-recommendation.md.
  { pattern: new URLPattern({ pathname: '/api/products/:slug/reviews' }), method: 'GET', handler: handleListPublicReviews },
  { pattern: new URLPattern({ pathname: '/api/customer/reviews' }), method: 'GET', handler: handleListCustomerOwnReviews },
  { pattern: new URLPattern({ pathname: '/api/customer/reviews' }), method: 'POST', handler: handleSubmitReview },
  { pattern: new URLPattern({ pathname: '/api/customer/reviews/:id' }), method: 'DELETE', handler: handleDeleteOwnReview },
  { pattern: new URLPattern({ pathname: '/api/admin/reviews' }), method: 'GET', handler: handleAdminReviewsList },
  { pattern: new URLPattern({ pathname: '/api/admin/reviews/:id/moderate' }), method: 'POST', handler: handleAdminReviewModerate },

  // Version 5.0 Milestone 3 (Customer AI) — public, unauthenticated
  // (see routes/customer/aiAssistant.ts's own header comment for why).
  { pattern: new URLPattern({ pathname: '/api/customer/ai-assistant/ask' }), method: 'POST', handler: handleAskCustomerAi },
  // Digital Library Phase 7C (AI Reading Assistant) — authenticated,
  // entitlement-gated, structurally separate from the public assistant
  // above. See routes/customer/libraryAi.ts's own header comment.
  { pattern: new URLPattern({ pathname: '/api/customer/library/ai/ask' }), method: 'POST', handler: handleAskLibraryAi },
  { pattern: new URLPattern({ pathname: '/api/customer/ai-assistant/feedback' }), method: 'POST', handler: handleCustomerAiFeedback },
  { pattern: new URLPattern({ pathname: '/api/admin/customer-ai/analytics' }), method: 'GET', handler: handleGetCustomerAiAnalytics },

  // Digital Library 2.0 Phase H (Interactive Learning Experience) —
  // Quick Checks / Action boxes. See routes/customer/libraryLearning.ts
  // and routes/admin/libraryLearning.ts's own header comments.
  { pattern: new URLPattern({ pathname: '/api/customer/purchases/:reference/learning-items' }), method: 'GET', handler: handleListCustomerLearningItems },
  { pattern: new URLPattern({ pathname: '/api/customer/purchases/:reference/learning-items/:itemId/response' }), method: 'POST', handler: handleSubmitLearningResponse },
  // Digital Library 2.0 Phase I (Learning Studio + Personal Mastery).
  { pattern: new URLPattern({ pathname: '/api/customer/library/learning-stats' }), method: 'GET', handler: handleGetLearningStats },
  { pattern: new URLPattern({ pathname: '/api/admin/library-learning-items' }), method: 'GET', handler: handleAdminListLearningItems },
  { pattern: new URLPattern({ pathname: '/api/admin/library-learning-items' }), method: 'POST', handler: handleCreateLearningItem },
  { pattern: new URLPattern({ pathname: '/api/admin/library-learning-items/:id' }), method: 'PUT', handler: handleUpdateLearningItem },
  { pattern: new URLPattern({ pathname: '/api/admin/library-learning-items/:id' }), method: 'DELETE', handler: handleDeleteLearningItem },
  { pattern: new URLPattern({ pathname: '/api/admin/library-learning-items/:id/archive' }), method: 'POST', handler: handleArchiveLearningItem },
  { pattern: new URLPattern({ pathname: '/api/admin/library-learning-items/:id/restore' }), method: 'POST', handler: handleRestoreLearningItem },

  // Version 3.2 Milestone M4 — Coupon Engine, schema corrected per the
  // M4B Required Amendment 1.
  { pattern: new URLPattern({ pathname: '/api/coupons/validate' }), method: 'POST', handler: handleValidateCoupon },
  { pattern: new URLPattern({ pathname: '/api/admin/coupons' }), method: 'GET', handler: handleAdminCouponsList },
  { pattern: new URLPattern({ pathname: '/api/admin/coupons' }), method: 'POST', handler: handleAdminCouponCreate },
  { pattern: new URLPattern({ pathname: '/api/admin/coupons/:id' }), method: 'PATCH', handler: handleAdminCouponUpdate },

  // P0-B — Advertising spend ledger (Business Intelligence backbone,
  // first component). No attribution, no CPA/ROAS here yet.
  { pattern: new URLPattern({ pathname: '/api/admin/ad-spend' }), method: 'GET', handler: handleAdminAdSpendList },
  { pattern: new URLPattern({ pathname: '/api/admin/ad-spend' }), method: 'POST', handler: handleAdminAdSpendCreate },
  { pattern: new URLPattern({ pathname: '/api/admin/ad-spend/:id' }), method: 'PATCH', handler: handleAdminAdSpendUpdate },
  { pattern: new URLPattern({ pathname: '/api/admin/ad-spend/:id' }), method: 'DELETE', handler: handleAdminAdSpendDelete },
  // P0-D — read-only, open to all authenticated admin roles (see routes/admin/profitability.ts's own header comment).
  { pattern: new URLPattern({ pathname: '/api/admin/profitability/summary' }), method: 'GET', handler: handleProfitabilitySummary },
  { pattern: new URLPattern({ pathname: '/api/admin/profitability/campaigns' }), method: 'GET', handler: handleProfitabilityCampaigns },
  { pattern: new URLPattern({ pathname: '/api/admin/reports/business' }), method: 'GET', handler: handleBusinessReport },
  { pattern: new URLPattern({ pathname: '/api/admin/reports/business/export' }), method: 'GET', handler: handleBusinessReportExport },
  { pattern: new URLPattern({ pathname: '/api/admin/reports/exchange-rate' }), method: 'PUT', handler: handleSetExchangeRate },
  { pattern: new URLPattern({ pathname: '/api/admin/reports/ad-spend/sync' }), method: 'POST', handler: handleSyncAdSpend },
  { pattern: new URLPattern({ pathname: '/api/admin/reports/ad-spend/import' }), method: 'POST', handler: handleImportAdSpend },

  // Affiliate Programme: public click-tracking (unauthenticated).
  { pattern: new URLPattern({ pathname: '/api/affiliates/click' }), method: 'POST', handler: handleAffiliateClick },

  // Affiliate Programme: customer-facing (requireCustomerAuth/requireApprovedAffiliate inside each handler).
  { pattern: new URLPattern({ pathname: '/api/customer/affiliates/me' }), method: 'GET', handler: handleGetMyAffiliateProfile },
  { pattern: new URLPattern({ pathname: '/api/customer/affiliates/apply' }), method: 'POST', handler: handleApplyForAffiliate },
  { pattern: new URLPattern({ pathname: '/api/customer/affiliates/academy' }), method: 'GET', handler: handleGetAcademyStatus },
  { pattern: new URLPattern({ pathname: '/api/customer/affiliates/academy/start' }), method: 'POST', handler: handleStartAcademy },
  { pattern: new URLPattern({ pathname: '/api/customer/affiliates/academy/complete' }), method: 'POST', handler: handleCompleteAcademy },
  { pattern: new URLPattern({ pathname: '/api/customer/affiliates/overview' }), method: 'GET', handler: handleGetAffiliateOverview },
  { pattern: new URLPattern({ pathname: '/api/customer/affiliates/overview/by-product' }), method: 'GET', handler: handleGetAffiliateProductPerformance },
  { pattern: new URLPattern({ pathname: '/api/customer/affiliates/commissions' }), method: 'GET', handler: handleListMyCommissions },
  { pattern: new URLPattern({ pathname: '/api/customer/affiliates/payouts' }), method: 'GET', handler: handleListMyPayouts },
  { pattern: new URLPattern({ pathname: '/api/customer/affiliates/payouts/request' }), method: 'POST', handler: handleRequestPayout },
  { pattern: new URLPattern({ pathname: '/api/customer/affiliates/payout-details' }), method: 'POST', handler: handleSetPayoutDetails },
  { pattern: new URLPattern({ pathname: '/api/customer/affiliates/resources' }), method: 'GET', handler: handleListAffiliateResources },

  // Affiliate Programme: admin (requireAuth + requireRole inside each handler). Static sub-paths registered before the :id-wildcard entries for the same prefix, matching this file's own established ordering discipline.
  { pattern: new URLPattern({ pathname: '/api/admin/affiliates' }), method: 'GET', handler: handleAdminAffiliatesList },
  { pattern: new URLPattern({ pathname: '/api/admin/affiliates/:id' }), method: 'GET', handler: handleAdminAffiliateDetail },
  { pattern: new URLPattern({ pathname: '/api/admin/affiliates/:id/moderate' }), method: 'POST', handler: handleAdminAffiliateModerate },
  { pattern: new URLPattern({ pathname: '/api/admin/affiliates/:id/suspend' }), method: 'POST', handler: handleAdminAffiliateSuspend },
  { pattern: new URLPattern({ pathname: '/api/admin/affiliates/:id/reactivate' }), method: 'POST', handler: handleAdminAffiliateReactivate },
  { pattern: new URLPattern({ pathname: '/api/admin/affiliates/:id/default-rate' }), method: 'POST', handler: handleAdminAffiliateSetDefaultRate },
  { pattern: new URLPattern({ pathname: '/api/admin/affiliates/:id/product-rate' }), method: 'POST', handler: handleAdminAffiliateSetProductRate },

  { pattern: new URLPattern({ pathname: '/api/admin/affiliate-commissions' }), method: 'GET', handler: handleAdminCommissionsList },
  { pattern: new URLPattern({ pathname: '/api/admin/affiliate-commissions/:id/approve' }), method: 'POST', handler: handleAdminCommissionApprove },
  { pattern: new URLPattern({ pathname: '/api/admin/affiliate-commissions/:id/payable' }), method: 'POST', handler: handleAdminCommissionMarkPayable },
  { pattern: new URLPattern({ pathname: '/api/admin/affiliate-commissions/:id/adjust' }), method: 'POST', handler: handleAdminCommissionAdjust },

  { pattern: new URLPattern({ pathname: '/api/admin/affiliate-payouts' }), method: 'GET', handler: handleAdminPayoutsList },
  { pattern: new URLPattern({ pathname: '/api/admin/affiliate-payouts/:id/approve' }), method: 'POST', handler: handleAdminPayoutApprove },
  { pattern: new URLPattern({ pathname: '/api/admin/affiliate-payouts/:id/process' }), method: 'POST', handler: handleAdminPayoutProcess },
  { pattern: new URLPattern({ pathname: '/api/admin/affiliate-payouts/:id/fail' }), method: 'POST', handler: handleAdminPayoutFail },
  { pattern: new URLPattern({ pathname: '/api/admin/affiliate-payouts/:id/cancel' }), method: 'POST', handler: handleAdminPayoutCancel },

  { pattern: new URLPattern({ pathname: '/api/admin/affiliate-resources' }), method: 'GET', handler: handleAdminResourcesList },
  { pattern: new URLPattern({ pathname: '/api/admin/affiliate-resources' }), method: 'POST', handler: handleAdminResourceCreate },
  { pattern: new URLPattern({ pathname: '/api/admin/affiliate-resources/:id/status' }), method: 'POST', handler: handleAdminResourceUpdateStatus },
];

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const requestId = generateRequestId();
    const url = new URL(request.url);

    // Checked before route matching — see middleware/maintenanceMode.ts's
    // header comment for exactly which paths this gates and why
    // /api/admin/*, /api/webhooks/*, and /api/health are exempt.
    const maintenanceResponse = await checkMaintenanceMode(request, env);
    if (maintenanceResponse) return withSecurityHeaders(maintenanceResponse, env);

    let matchedRoute: Route | undefined;
    let params: RouteParams = {};
    for (const candidate of ROUTES) {
      if (candidate.method !== request.method) continue;
      const match = candidate.pattern.exec(request.url);
      if (match) {
        matchedRoute = candidate;
        params = match.pathname.groups;
        break;
      }
    }

    const logger = createLogger(requestId, `${request.method} ${url.pathname}`);

    const response = matchedRoute
      ? await withErrorHandling(() => matchedRoute.handler(request, env, logger, params, ctx), logger, requestId)
      : jsonError('NOT_FOUND', 'Not found.');

    return withSecurityHeaders(response, env);
  },

  /**
   * Version 3.3 Milestone M5C Phase 5 — this project's first-ever Cron
   * Trigger (see wrangler.jsonc's `triggers.crons`, previously empty).
   * Runs services/customer/reviewReminderService.ts's
   * sendDueReviewReminders().
   *
   * Corrected in Milestone M5D.1 (Acceptance Remediation): an earlier
   * version of this comment claimed the eligibility query alone made
   * this "idempotent by construction... with no separate lock or
   * dedupe needed" against Cloudflare's documented at-least-once
   * Cron Trigger delivery. Sprint M5D's independent acceptance review
   * (docs/v3.3-m5d-review-reminder-validation-report.md) reproduced
   * that this was false: a single failed send permanently suppressed
   * all future reminders for that purchase, and genuinely concurrent
   * invocations sent duplicate emails. The actual safety now comes from
   * `sendDueReviewReminders()`'s own atomic per-purchase claim
   * (`review_reminder_attempts`, migration 0022) — see that service's
   * own header comment and docs/v3.3-m5d1-retry-idempotency-strategy.md
   * for the corrected design.
   *
   * Version 4.0 Milestone C1 (Core Email Lifecycle) adds a second,
   * independent `ctx.waitUntil()` below for
   * `sendDuePurchaseFollowups()` — the same Cron Trigger, not a new
   * one, since both jobs are cheap, idempotent, and unrelated to each
   * other. Each has its own try/catch and its own `cron.heartbeat`
   * entity_type ('review_reminders' vs. 'purchase_followups') so one
   * job failing is visible on the dashboard without ever masking or
   * being masked by the other's outcome.
   */
  async scheduled(event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    // Unpaid-checkout reminders run on their own daytime schedule (see
    // wrangler.jsonc) so they arrive the same day. Every other job below
    // stays on the once-a-day 06:00 trigger, so this returns early.
    if (event.cron === UNPAID_CHECKOUT_CRON) {
      const reminderLogger = createLogger(generateRequestId(), 'scheduled unpaid-checkout-reminders');
      ctx.waitUntil(
        sendDuePendingOrderFollowups(env, reminderLogger, env.SITE_BASE_URL)
          .then((result) =>
            recordAuditEvent(env, reminderLogger, {
              actorType: 'system',
              actorId: null,
              action: 'cron.heartbeat',
              entityType: 'pending_order_followups',
              entityId: null,
              metadata: { ok: true, ...result },
            })
          )
          .catch((err) => {
            const message = err instanceof Error ? err.message : String(err);
            reminderLogger.error('pending_order_followups.run_failed', { error: message });
            return recordAuditEvent(env, reminderLogger, {
              actorType: 'system',
              actorId: null,
              action: 'cron.heartbeat',
              entityType: 'pending_order_followups',
              entityId: null,
              metadata: { ok: false, error: message },
            });
          })
      );
      return;
    }

    // 07:00 run: only scheduled newsletter campaigns, so a campaign can
    // go out at 07:00 as well as with the 06:00 daily jobs.
    if (event.cron === CAMPAIGN_ONLY_CRON) {
      runScheduledCampaigns(env, createLogger(generateRequestId(), 'scheduled campaigns'), ctx);
      return;
    }

    const logger = createLogger(generateRequestId(), 'scheduled review-reminders');
    // Version 3.5 Milestone (Executive Dashboard) - a real, queryable
    // "did the Cron actually run today" signal for the dashboard's
    // Business Health panel. Unconditional: written whether the run
    // found zero due reminders (still a real, successful execution) or
    // threw (still worth knowing the Cron fired, even if the job
    // itself failed) - the alternative (only logging on a non-empty
    // result) would make an ordinary quiet day indistinguishable from
    // the Cron trigger never firing at all, which is exactly the
    // failure mode this signal exists to catch.
    ctx.waitUntil(
      sendDueReviewReminders(env, logger, env.SITE_BASE_URL)
        .then((result) =>
          recordAuditEvent(env, logger, {
            actorType: 'system',
            actorId: null,
            action: 'cron.heartbeat',
            entityType: 'review_reminders',
            entityId: null,
            metadata: { ok: true, eligible: result.eligible, claimed: result.claimed, sent: result.sent },
          })
        )
        .catch((err) => {
          const message = err instanceof Error ? err.message : String(err);
          logger.error('review_reminders.run_failed', { error: message });
          return recordAuditEvent(env, logger, {
            actorType: 'system',
            actorId: null,
            action: 'cron.heartbeat',
            entityType: 'review_reminders',
            entityId: null,
            metadata: { ok: false, error: message },
          });
        })
    );

    ctx.waitUntil(
      sendDuePurchaseFollowups(env, logger, env.SITE_BASE_URL)
        .then((result) =>
          recordAuditEvent(env, logger, {
            actorType: 'system',
            actorId: null,
            action: 'cron.heartbeat',
            entityType: 'purchase_followups',
            entityId: null,
            metadata: { ok: true, eligible: result.eligible, claimed: result.claimed, sent: result.sent },
          })
        )
        .catch((err) => {
          const message = err instanceof Error ? err.message : String(err);
          logger.error('purchase_followups.run_failed', { error: message });
          return recordAuditEvent(env, logger, {
            actorType: 'system',
            actorId: null,
            action: 'cron.heartbeat',
            entityType: 'purchase_followups',
            entityId: null,
            metadata: { ok: false, error: message },
          });
        })
    );

    // Yesterday's ad spend for the business report. Records its own
    // success or failure, and does nothing until Meta is connected.
    if (isMetaAdsConnected(env)) ctx.waitUntil(syncRecentMetaAdSpend(env, logger));

    // Newsletter campaigns scheduled for a set time (migration 0065).
    runScheduledCampaigns(env, logger, ctx);

    // Free "Buy Your First GSE Share" email course — one lesson each
    // morning (services/emailCourseService.ts). Same heartbeat pattern.
    ctx.waitUntil(
      sendDueCourseLessons(env, logger, env.SITE_BASE_URL)
        .then((result) =>
          recordAuditEvent(env, logger, {
            actorType: 'system',
            actorId: null,
            action: 'cron.heartbeat',
            entityType: 'email_course_lessons',
            entityId: null,
            metadata: { ok: true, ...result },
          })
        )
        .catch((err) => {
          const message = err instanceof Error ? err.message : String(err);
          logger.error('email_course_lessons.run_failed', { error: message });
          return recordAuditEvent(env, logger, {
            actorType: 'system',
            actorId: null,
            action: 'cron.heartbeat',
            entityType: 'email_course_lessons',
            entityId: null,
            metadata: { ok: false, error: message },
          });
        })
    );

    // Version 5.0 Milestone 1.2 (AI Governance & Safety) — same Cron
    // Trigger, same heartbeat-audit pattern as the two jobs above.
    // Nulls out prompt_text/response_text for ai_usage_log rows whose
    // configured retention window has passed — see
    // services/ai/retentionCleanupService.ts's own header comment for
    // why this never deletes the row itself.
    ctx.waitUntil(
      runAiGatewayRetentionCleanup(env, logger)
        .then((result) =>
          recordAuditEvent(env, logger, {
            actorType: 'system',
            actorId: null,
            action: 'cron.heartbeat',
            entityType: 'ai_gateway_retention_cleanup',
            entityId: null,
            metadata: { ok: true, eligible: result.eligible, purged: result.purged },
          })
        )
        .catch((err) => {
          const message = err instanceof Error ? err.message : String(err);
          logger.error('ai_gateway_retention_cleanup.run_failed', { error: message });
          return recordAuditEvent(env, logger, {
            actorType: 'system',
            actorId: null,
            action: 'cron.heartbeat',
            entityType: 'ai_gateway_retention_cleanup',
            entityId: null,
            metadata: { ok: false, error: message },
          });
        })
    );

    // Analytics & User-Activity Baseline (migration 0045) — same Cron
    // Trigger, same heartbeat-audit pattern as the jobs above. Nulls
    // out referrer/country/device_type for analytics_events rows past
    // their retention window — see analyticsRetentionService.ts's own
    // header comment for why this never deletes the row itself.
    ctx.waitUntil(
      runAnalyticsRetentionSweep(env, logger)
        .then((result) =>
          recordAuditEvent(env, logger, {
            actorType: 'system',
            actorId: null,
            action: 'cron.heartbeat',
            entityType: 'analytics_retention_sweep',
            entityId: null,
            metadata: { ok: true, eligible: result.eligible, purged: result.purged },
          })
        )
        .catch((err) => {
          const message = err instanceof Error ? err.message : String(err);
          logger.error('analytics_retention_sweep.run_failed', { error: message });
          return recordAuditEvent(env, logger, {
            actorType: 'system',
            actorId: null,
            action: 'cron.heartbeat',
            entityType: 'analytics_retention_sweep',
            entityId: null,
            metadata: { ok: false, error: message },
          });
        })
    );

    // Version 5.0 (Customer Acquisition Phase 1) — same Cron Trigger,
    // same heartbeat-audit pattern as the three jobs above. Gives a
    // conversion event that exhausted dispatchServerEvent()'s own
    // inline retry budget one more daily chance before it's given up
    // on — see conversionDispatchService.ts's retryFailedConversions()
    // header comment for why this reuses the existing Cron rather than
    // a new Queue.
    ctx.waitUntil(
      retryFailedConversions(env, logger)
        .then((result) =>
          recordAuditEvent(env, logger, {
            actorType: 'system',
            actorId: null,
            action: 'cron.heartbeat',
            entityType: 'analytics_conversion_retry',
            entityId: null,
            metadata: { ok: true, eligible: result.eligible, retried: result.retried, nowSent: result.nowSent },
          })
        )
        .catch((err) => {
          const message = err instanceof Error ? err.message : String(err);
          logger.error('analytics_conversion_retry.run_failed', { error: message });
          return recordAuditEvent(env, logger, {
            actorType: 'system',
            actorId: null,
            action: 'cron.heartbeat',
            entityType: 'analytics_conversion_retry',
            entityId: null,
            metadata: { ok: false, error: message },
          });
        })
    );
  },

  /**
   * Version 5.0 Milestone 2.1 (Knowledge Base indexing scale fix) —
   * this project's first Queue consumer. Each invocation of this
   * handler is a SEPARATE Worker invocation from whatever produced the
   * batch, with its own fresh subrequest budget — see
   * services/knowledge/indexingService.ts's header comment for why that
   * is the entire point of this redesign, not an implementation detail.
   *
   * A document-level failure is already caught and recorded inside
   * processIndexingQueueBatch() (so it never throws for a bad
   * document) — only a genuine infrastructure error (e.g. the
   * run-counter UPDATE itself failing) can reach the catch block below.
   *
   * Version 5.0 Milestone 2.2, Task 7 — that catch block is this
   * project's dead-letter handling, reusing the EXISTING indexing queue
   * rather than provisioning a second Cloudflare Queue purely to catch
   * a rare case (see wrangler.jsonc's own comment on why). If every
   * message in the batch has already reached max_retries — checked via
   * each message's own `attempts` field, not a second binding — this
   * records them as dead letters (services/knowledge/indexingService.ts's
   * recordDeadLetters()) instead of losing them once Cloudflare gives
   * up redelivering; otherwise it re-throws so Cloudflare's own retry
   * mechanism redelivers the batch normally.
   */
  async queue(batch: MessageBatch<KnowledgeIndexQueueMessage>, env: Env, _ctx: ExecutionContext): Promise<void> {
    const logger = createLogger(generateRequestId(), `queue ${batch.queue}`);
    const messages = batch.messages.map((m) => m.body);
    try {
      await processIndexingQueueBatch(env, logger, messages);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const exhausted = batch.messages.every((m) => m.attempts >= INDEXING_QUEUE_MAX_RETRIES);
      if (!exhausted) throw err;
      logger.error('knowledge.queue_batch_exhausted_retries', { error: message, batchSize: messages.length });
      await recordDeadLetters(env, logger, messages, message);
    }
  },
};
