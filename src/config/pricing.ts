/**
 * Authoritative pricing catalog.
 *
 * The checkout API uses this as the SOURCE OF TRUTH for price/credits/duration.
 * Any price, credits, or plan info sent by the client is IGNORED — only the
 * product_id is honored, and everything else is looked up here.
 *
 * To change pricing, edit this file and redeploy. Admin UI cannot alter prices.
 */

import { PaymentInterval, PaymentType } from '@/core/payment/types';
import { defaultVideoOffer, purchasedCredits } from '@/config/ai-pricing';

export type PricingPlanInfo = {
  name: string;
  interval: PaymentInterval;
  intervalCount: number;
};

export type PricingProduct = {
  productId: string;
  productName: string;
  planName: string;
  description: string;
  type: PaymentType;
  priceInCents: number;
  currency: string;
  /** Stripe's classification of the service; never supplied by the buyer. */
  taxCode?: string;
  /**
   * Price in fen when `currency` isn't CNY: charged by the CNY-only providers
   * (Alipay, WeChat Pay) and by Stripe for buyers in China once WeChat Pay is
   * on. Without it those providers refuse the product — the amount is never
   * reused across currencies.
   */
  cnyPriceInCents?: number;
  credits: number;
  /** Zero means purchased credits never expire. */
  creditsValidDays?: number;
  plan?: PricingPlanInfo;
  /**
   * 'guest_post': a guest post package. Sold only through
   * /api/guest-posts/$id/checkout (tied to an approved submission); the
   * generic checkout refuses it.
   */
  kind?: 'guest_post';
  /** Guest post packages: most external links the article may contain. */
  maxLinks?: number;
};

/**
 * One-time packs are the only packages on sale; the larger ones add bonus
 * credits. Every model charges 8x its cost, so a pack's credits / 8,000 is the
 * most it can cost us in USD. Monthly and yearly plans stay here, off the page,
 * at 1,000 credits per dollar.
 * CNY prices are the USD prices at about 6.85 (the rate was 6.69 on
 * 2026-12-14, plus conversion cost). Review them when the rate moves.
 * Keys MUST match what the pricing UI sends as product_id.
 */
export const pricingCatalog: Record<string, PricingProduct> = {
  starter_monthly: {
    productId: 'starter_monthly',
    productName: 'Starter',
    planName: 'Starter',
    description: 'Starter Monthly',
    taxCode: 'txcd_10105001', // Cloud AI service, personal use
    type: PaymentType.SUBSCRIPTION,
    priceInCents: 1990,
    currency: 'usd',
    credits: purchasedCredits(1990),
    plan: {
      name: 'Starter',
      interval: PaymentInterval.MONTH,
      intervalCount: 1,
    },
  },
  pro_monthly: {
    productId: 'pro_monthly',
    productName: 'Pro',
    planName: 'Pro',
    description: 'Pro Monthly',
    taxCode: 'txcd_10105002', // Cloud AI service, business use
    type: PaymentType.SUBSCRIPTION,
    priceInCents: 5990,
    currency: 'usd',
    credits: purchasedCredits(5990),
    plan: { name: 'Pro', interval: PaymentInterval.MONTH, intervalCount: 1 },
  },
  enterprise_monthly: {
    productId: 'enterprise_monthly',
    productName: 'Enterprise',
    planName: 'Enterprise',
    description: 'Enterprise Monthly',
    taxCode: 'txcd_10105002',
    type: PaymentType.SUBSCRIPTION,
    priceInCents: 9990,
    currency: 'usd',
    credits: purchasedCredits(9990),
    plan: {
      name: 'Enterprise',
      interval: PaymentInterval.MONTH,
      intervalCount: 1,
    },
  },
  starter_yearly: {
    productId: 'starter_yearly',
    productName: 'Starter',
    planName: 'Starter',
    description: 'Starter Yearly',
    taxCode: 'txcd_10105001',
    type: PaymentType.SUBSCRIPTION,
    priceInCents: 1990 * 12,
    currency: 'usd',
    credits: purchasedCredits(1990 * 12),
    plan: { name: 'Starter', interval: PaymentInterval.YEAR, intervalCount: 1 },
  },
  pro_yearly: {
    productId: 'pro_yearly',
    productName: 'Pro',
    planName: 'Pro',
    description: 'Pro Yearly',
    taxCode: 'txcd_10105002',
    type: PaymentType.SUBSCRIPTION,
    priceInCents: 4990 * 12,
    currency: 'usd',
    credits: purchasedCredits(4990 * 12),
    plan: { name: 'Pro', interval: PaymentInterval.YEAR, intervalCount: 1 },
  },
  enterprise_yearly: {
    productId: 'enterprise_yearly',
    productName: 'Enterprise',
    planName: 'Enterprise',
    description: 'Enterprise Yearly',
    taxCode: 'txcd_10105002',
    type: PaymentType.SUBSCRIPTION,
    priceInCents: 7990 * 12,
    currency: 'usd',
    credits: purchasedCredits(7990 * 12),
    plan: {
      name: 'Enterprise',
      interval: PaymentInterval.YEAR,
      intervalCount: 1,
    },
  },
  // Keep the legacy product IDs so existing orders and provider mappings work.
  starter_lifetime: {
    productId: 'starter_lifetime',
    productName: 'Starter Credit Pack',
    planName: 'Starter Credit Pack',
    description: 'Starter Credit Pack',
    taxCode: 'txcd_10105001',
    type: PaymentType.ONE_TIME,
    priceInCents: 990,
    currency: 'usd',
    cnyPriceInCents: 6800,
    credits: 13_000,
    creditsValidDays: 0,
  },
  plus_lifetime: {
    productId: 'plus_lifetime',
    productName: 'Plus Credit Pack',
    planName: 'Plus Credit Pack',
    description: 'Plus Credit Pack',
    taxCode: 'txcd_10105001',
    type: PaymentType.ONE_TIME,
    priceInCents: 1990,
    currency: 'usd',
    cnyPriceInCents: 13600,
    credits: 38_500,
    creditsValidDays: 0,
  },
  pro_lifetime: {
    productId: 'pro_lifetime',
    productName: 'Pro Credit Pack',
    planName: 'Pro Credit Pack',
    description: 'Pro Credit Pack',
    taxCode: 'txcd_10105002',
    type: PaymentType.ONE_TIME,
    priceInCents: 2990,
    currency: 'usd',
    cnyPriceInCents: 20400,
    credits: 64_000,
    creditsValidDays: 0,
  },
  enterprise_lifetime: {
    productId: 'enterprise_lifetime',
    productName: 'Enterprise Credit Pack',
    planName: 'Enterprise Credit Pack',
    description: 'Enterprise Credit Pack',
    taxCode: 'txcd_10105002',
    type: PaymentType.ONE_TIME,
    priceInCents: 7990,
    currency: 'usd',
    cnyPriceInCents: 54500,
    credits: 192_000,
    creditsValidDays: 0,
  },

  // Guest posts (see src/modules/guest-posts). Published permanently, every
  // external link rendered rel="sponsored nofollow".
  guest_post_standard: {
    productId: 'guest_post_standard',
    productName: 'Guest Post',
    planName: 'Standard',
    description: 'Guest post (1 link)',
    type: PaymentType.ONE_TIME,
    priceInCents: 9900,
    currency: 'usd',
    cnyPriceInCents: 69900,
    credits: 0,
    kind: 'guest_post',
    maxLinks: 1,
  },
  guest_post_premium: {
    productId: 'guest_post_premium',
    productName: 'Guest Post',
    planName: 'Premium',
    description: 'Guest post (3 links)',
    type: PaymentType.ONE_TIME,
    priceInCents: 19900,
    currency: 'usd',
    cnyPriceInCents: 139900,
    credits: 0,
    kind: 'guest_post',
    maxLinks: 3,
  },
};

export function getPricingProduct(productId: string): PricingProduct | null {
  if (!productId) return null;
  return pricingCatalog[productId] ?? null;
}

/** The one-time packs, cheapest first. */
export const CREDIT_PACK_TIERS = ['starter', 'plus', 'pro', 'enterprise'];

/** Clips the credits pay for at the default settings. */
export function advertisedVideos(
  product: PricingProduct,
  modelId?: string
): number {
  return Math.floor(product.credits / defaultVideoOffer(modelId).credits);
}

export function listPricingProducts(): PricingProduct[] {
  return Object.values(pricingCatalog);
}

export function listGuestPostPackages(): PricingProduct[] {
  return listPricingProducts().filter((p) => p.kind === 'guest_post');
}
