/**
 * GET /api/customer/pending-order-followup/opt-out — Order Follow-up &
 * Customer Review Email Automation, Journey 1. See
 * services/customer/pendingOrderFollowupService.ts's optOutOfPendingOrderFollowups().
 *
 * Deliberate near-exact copy of routes/customer/purchaseFollowup.ts —
 * same single-GET-action shape, same reasoning (a low-stakes
 * preference, not a compliance-grade unsubscribe; a reused/forwarded
 * link can at worst opt someone out of this one email again).
 */

import type { Env } from '../../worker/env';
import type { Logger } from '../../utils/logger';
import { isRateLimited } from '../../middleware/rateLimit';
import { optOutOfPendingOrderFollowups } from '../../services/customer/pendingOrderFollowupService';

const RATE_LIMIT = { endpoint: 'customer-pending-order-followup-opt-out', limit: 20, windowSeconds: 60 };

function htmlResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

const PAGE = (message: string) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Order follow-ups | Robayer WealthLab</title>
<meta name="robots" content="noindex, nofollow">
</head>
<body style="font-family: sans-serif; max-width: 480px; margin: 80px auto; padding: 0 20px; text-align: center; color: #16233D;">
<p>${message}</p>
<p><a href="/">Return to Robayer WealthLab</a></p>
</body>
</html>`;

export async function handlePendingOrderFollowupOptOut(request: Request, env: Env, logger: Logger): Promise<Response> {
  if (await isRateLimited(request, env, RATE_LIMIT)) {
    return htmlResponse(PAGE('Too many requests. Please try again in a minute.'), 429);
  }

  const token = new URL(request.url).searchParams.get('token');
  await optOutOfPendingOrderFollowups(env, logger, token);

  return htmlResponse(PAGE("You won't receive any more order reminder emails from us."));
}
