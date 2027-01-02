/**
 * Robayer WealthLab: shared ownership-state helpers (Version 3.5.4:
 * Customer Ownership Experience & Product Page Refinement).
 *
 * Version 3.5.3 built the "does this purchase's download still work"
 * message into js/components/book-purchase-state.js only. Version
 * 3.5.4 needed the exact same message on the Customer Library
 * (js/components/library-list.js) and found the date-formatting logic
 * had also been quietly duplicated between the two files with
 * slightly different normalization handling. Both are pulled out here
 * - not a new ownership check, not a new data model, just the one
 * existing rule (services/entitlementService.ts's real, admin-
 * configurable per-purchase download limit, unchanged this milestone)
 * described once instead of twice.
 */
(function () {
  /** Normalizes both `datetime('now')` (SQL, space-separated, no timezone) and `new Date().toISOString()` (already T/Z) - the same fix js/components/admin/admin-account.js's own header comment documents. */
  function formatOwnedDate(isoString) {
    if (!isoString) return '-';
    try {
      const normalized = isoString.includes('T') ? isoString : isoString.replace(' ', 'T') + 'Z';
      return new Date(normalized).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    } catch {
      return isoString;
    }
  }

  /**
   * The one place this codebase describes "can this asset still be
   * downloaded, and if not, why" in customer-facing language - reads
   * the same downloadsUsed/maxDownloads fields
   * services/fulfilmentService.ts's resolveAssetsWithDeliveryInfo()
   * already returns on every purchase's assets array, never a second
   * entitlement check. The wording matches this milestone's own
   * explicit spec: a clear, specific reason instead of a generic
   * failure, with an honest way to escalate ("contact support")
   * instead of a dead end.
   *
   * Digital Library Phase 7A: `revoked` and `downloadLimitReached` are
   * now exposed separately, not just folded into `limitReached`
   * (kept, unchanged, as `revoked || downloadLimitReached`, so
   * js/components/book-purchase-state.js - which only ever checked
   * `.limitReached` and gates a single combined Read/Download action -
   * keeps behaving exactly as it did before this split). The Library's
   * own library-list.js is the one consumer that now needs the split:
   * per the Phase 7 product model, reading a resource never draws from
   * the download count, so Read must stay available (`revoked` only)
   * even once `downloadLimitReached` is true - Download is the only
   * action that limit actually affects.
   */
  /* A counted download can be repeated for an hour, in case it broke off. The
     server decides (services/entitlementService.ts); this only describes it. */
  const RETRY_MINUTES = 60;

  function retryOpen(asset) {
    return Boolean(asset && asset.downloadRetryUntil && new Date(asset.downloadRetryUntil).getTime() > Date.now());
  }

  function retryMessage(asset) {
    const until = new Date(asset.downloadRetryUntil).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit' });
    return `If your download does not finish, try again before ${until}. It will not count.`;
  }

  /** Call after the server has handed over a download link, so the page matches what the server just recorded. */
  function recordDownload(asset) {
    if (retryOpen(asset)) return;
    asset.downloadsUsed += 1;
    if (asset.maxDownloads !== null) asset.downloadsRemaining = Math.max(0, asset.maxDownloads - asset.downloadsUsed);
    asset.downloadRetryUntil = new Date(Date.now() + RETRY_MINUTES * 60000).toISOString();
  }

  function describeDownloadState(asset) {
    if (!asset || asset.revoked) {
      return {
        limitReached: true,
        revoked: true,
        downloadLimitReached: false,
        message: "This purchase's files are no longer available. If you believe this is an error, please contact support.",
      };
    }
    // The download window can end; reading online never does.
    if (asset.downloadExpired) {
      return {
        limitReached: true,
        revoked: false,
        downloadLimitReached: true,
        message: 'The download period for this purchase has ended. You can still read the book here any time. If you need the file again, please contact support.',
      };
    }
    const downloadLimitReached = asset.maxDownloads !== null && asset.downloadsUsed >= asset.maxDownloads && !retryOpen(asset);
    if (!downloadLimitReached) return { limitReached: false, revoked: false, downloadLimitReached: false, message: null };
    return {
      limitReached: true,
      revoked: false,
      downloadLimitReached: true,
      message: `${asset.maxDownloads === 1 ? 'You have downloaded this file.' : `You have used all ${asset.maxDownloads} downloads of this file.`} You can still read the book here any time. If you need the file again, please contact support.`,
    };
  }

  window.RobayerOwnership = { formatOwnedDate, describeDownloadState, retryOpen, retryMessage, recordDownload };
})();
