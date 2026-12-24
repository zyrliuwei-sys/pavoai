import { createFileRoute } from '@tanstack/react-router';
import { isChinaBuyer, resolveCharge } from '@/server/payment/charge';
import { paymentReason } from '@/server/payment/diagnostics';
import { checkoutItemName } from '@/server/payment/item-name';

import { getAuth } from '@/core/auth';
import { getPricingProduct } from '@/config/pricing';
import { getAllConfigs } from '@/modules/config/service';
import { recordEvent } from '@/modules/events/service';
import { linkCheckout, OPS_COOKIE } from '@/modules/operations/service';
import { createCheckout } from '@/modules/payment/service';
import { checkoutCustomer } from '@/lib/checkout-customer';
import { getCookieFromHeader } from '@/lib/cookie';
import { localizedPath } from '@/lib/locale-path';
import { enforceMinIntervalRateLimit } from '@/lib/rate-limit';
import { respData, respJson } from '@/lib/resp';

function rateLimited(response: Response) {
  return respJson(
    -1,
    'Please retry later',
    { reason: 'rate_limit' },
    { status: response.status, headers: response.headers }
  );
}

function safeSameOriginPath(
  input: string | undefined | null,
  fallbackPath: string,
  baseUrl: string
): string {
  if (!input) return fallbackPath;
  try {
    const appUrl = new URL(baseUrl);
    const candidate = new URL(input, appUrl);
    if (candidate.origin !== appUrl.origin) return fallbackPath;
    return candidate.pathname + candidate.search + candidate.hash;
  } catch {
    return fallbackPath;
  }
}

async function POST({ request }: { request: Request }) {
  const limited = enforceMinIntervalRateLimit(request, {
    intervalMs: 1000,
    keyPrefix: 'checkout',
  });
  if (limited) return rateLimited(limited);

  let attempt: { userId: string; plan: string; provider: string } | undefined;
  try {
    const auth = getAuth();
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session?.user) {
      return respJson(-1, 'Unauthorized', { reason: 'session_required' });
    }

    // Per account too: one user can't sidestep the IP bucket by switching networks.
    const userLimited = enforceMinIntervalRateLimit(request, {
      intervalMs: 1000,
      keyPrefix: 'checkout',
      extraKey: session.user.id,
    });
    if (userLimited) return rateLimited(userLimited);

    const body = await request.json().catch(() => ({}));
    const {
      product_id,
      payment_provider,
      redirect,
      locale,
      ops_assignment_id,
    } = body;

    if (!product_id || typeof product_id !== 'string') {
      return respJson(-1, 'Missing product_id', { reason: 'missing_product' });
    }
    if (
      payment_provider != null &&
      (typeof payment_provider !== 'string' ||
        !['stripe', 'paypal', 'creem', 'alipay', 'wechat'].includes(
          payment_provider
        ))
    ) {
      return respJson(-1, 'Unknown payment provider', {
        reason: 'unknown_provider',
      });
    }

    // Look up product in the authoritative server-side catalog.
    // We DO NOT trust price / credits / plan from the request body.
    const product = getPricingProduct(product_id);
    // Guest post packages are bought against an approved submission only.
    if (!product || product.kind === 'guest_post') {
      return respJson(-1, 'Unknown product', { reason: 'unknown_product' });
    }

    // Catalog price for the chosen provider (CNY providers, admin test
    // amounts): see resolveCharge.
    const configs = await getAllConfigs();
    const chinaBuyer = isChinaBuyer(request, session.user.country);
    const charge = await resolveCharge({
      product,
      paymentProvider: payment_provider,
      userId: session.user.id,
      configs,
      chinaBuyer,
    });
    if ('error' in charge)
      return respJson(-1, charge.error, { reason: 'currency_not_supported' });
    const chargeAmount = charge.amount;
    const currency = charge.currency;
    attempt = {
      userId: session.user.id,
      plan: product.productId,
      provider: charge.providerKey || 'default',
    };

    // Build success/cancel URLs — only accept same-origin redirects.
    const baseUrl = configs.app_url || 'http://localhost:3000';
    const safeRedirectPath = safeSameOriginPath(
      redirect,
      '/settings/payments',
      baseUrl
    );
    // Straight to the destination: safeSameOriginPath has already reduced it
    // to a path on this site. The old detour through /auth-callback exists to
    // hand a session token to a desktop client — a browser coming back from
    // checkout is already signed in, and that page isn't part of this app.
    // Back in the buyer's language (the API URL has no locale prefix).
    const finalRedirect = `${baseUrl}${localizedPath(safeRedirectPath, locale)}`;
    const successUrl = `${baseUrl}/api/payment/callback?redirect=${encodeURIComponent(finalRedirect)}`;
    // Backing out returns to where the purchase started: the generator keeps
    // the visitor's prompt, anything else shows the plans again.
    const fromGenerator = /^\/(?:[?#]|$)/.test(safeRedirectPath);
    const cancelUrl = `${baseUrl}${localizedPath(fromGenerator ? '/' : '/pricing', locale)}?checkout=canceled`;

    const customer = checkoutCustomer(session.user);
    const checkout = await createCheckout({
      userId: session.user.id,
      userEmail: customer?.email,
      productName: product.productName,
      planName: product.planName,
      credits: product.credits,
      creditsValidDays: product.creditsValidDays,
      paymentOrder: {
        productId: product.productId,
        taxCode: product.taxCode,
        bypassManagedPayments: charge.bypassManagedPayments,
        price: { amount: chargeAmount, currency },
        type: product.type,
        description: checkoutItemName(product, {
          locale,
          chinaBuyer,
        }),
        successUrl,
        cancelUrl,
        customer,
        plan: product.plan
          ? {
              name: product.plan.name,
              interval: product.plan.interval,
              intervalCount: product.plan.intervalCount,
            }
          : undefined,
      },
      provider: payment_provider,
    });

    try {
      await linkCheckout(
        getCookieFromHeader(request.headers.get('cookie'), OPS_COOKIE),
        String(checkout.metadata?.orderNo ?? ''),
        session.user.id,
        typeof ops_assignment_id === 'string' ? ops_assignment_id : undefined
      );
    } catch {
      /* Optional analytics must never fail a checkout. */
    }
    return respData({ checkout_url: checkout.checkoutInfo.checkoutUrl });
  } catch (error) {
    const reason = paymentReason(error, 'checkout_failed');
    console.error('[payment] checkout failed', reason);
    if (attempt) {
      const { userId, plan, provider } = attempt;
      await recordEvent({
        userId,
        kind: 'payment_issue',
        detail: {
          stage: 'checkout',
          provider,
          plan,
          reason,
        },
      });
    }
    return respJson(-1, 'Checkout failed', { reason });
  }
}

export const Route = createFileRoute('/api/payment/checkout')({
  server: {
    handlers: { POST },
  },
});
