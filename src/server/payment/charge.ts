import { PaymentType } from '@/core/payment/types';
import type { PricingProduct } from '@/config/pricing';
import { hasPermission } from '@/modules/rbac/service';
import { paymentProviderSupportsCurrency } from '@/lib/payment-currency';

const CNY_ONLY_PROVIDERS = new Set(['alipay', 'wechat']);

/**
 * Whether the buyer is in mainland China: where they are now, or where the
 * account was created (so a VPN doesn't change how they can pay).
 */
export function isChinaBuyer(request: Request, accountCountry?: string | null) {
  return [request.headers.get('cf-ipcountry'), accountCountry].some(
    (country) => country?.toUpperCase() === 'CN'
  );
}

/** Wallets switched on for Stripe buyers in China; any of them means CNY. */
export function chinaStripeMethods(configs: Record<string, string>) {
  if (configs.stripe_enabled !== 'true') return [];
  return (['wechat_pay', 'alipay'] as const).filter(
    (method) => configs[`stripe_${method}_enabled`] === 'true'
  );
}

/**
 * What to charge for `product` through the chosen provider. Amounts come only
 * from the catalog: Alipay/WeChat Pay charge the CNY price (never the USD
 * number reread as yuan), and an admin-configured test amount applies to
 * admins only — the buyer picks the provider, so a leftover test amount would
 * otherwise sell everything for a cent.
 *
 * Stripe Managed Payments refuses customers in China, so their orders bypass
 * it. They pay in USD until WeChat Pay or Alipay is switched on; then one-time
 * packs charge the catalog's CNY price (WeChat Pay can't take USD here).
 */
export async function resolveCharge(params: {
  product: PricingProduct;
  paymentProvider?: string;
  userId: string;
  configs: Record<string, string>;
  chinaBuyer?: boolean;
}): Promise<
  | {
      amount: number;
      currency: string;
      providerKey: string;
      bypassManagedPayments?: true;
    }
  | { error: string }
> {
  const { product, configs } = params;
  const providerKey =
    params.paymentProvider || configs.default_payment_provider || '';
  const testAmountRaw = providerKey
    ? configs[`${providerKey}_test_amount`]
    : undefined;
  const testAmount =
    testAmountRaw && (await hasPermission(params.userId, 'admin.access'))
      ? parseInt(testAmountRaw)
      : 0;

  let basePrice = product.priceInCents;
  let currency = product.currency;
  if (CNY_ONLY_PROVIDERS.has(providerKey) && currency.toLowerCase() !== 'cny') {
    if (!product.cnyPriceInCents || product.cnyPriceInCents <= 0) {
      return { error: `This product is not available via ${providerKey}` };
    }
    basePrice = product.cnyPriceInCents;
    currency = 'cny';
  }
  // Without a configured default, the payment manager falls back to Stripe.
  const bypassManagedPayments =
    !!params.chinaBuyer && (providerKey || 'stripe') === 'stripe';
  if (
    bypassManagedPayments &&
    chinaStripeMethods(configs).length > 0 &&
    product.type === PaymentType.ONE_TIME &&
    product.cnyPriceInCents
  ) {
    basePrice = product.cnyPriceInCents;
    currency = 'cny';
  }
  if (!paymentProviderSupportsCurrency(providerKey, currency)) {
    return { error: `This product is not available via ${providerKey}` };
  }
  return {
    amount: testAmount > 0 ? testAmount : basePrice,
    currency,
    providerKey,
    ...(bypassManagedPayments && { bypassManagedPayments: true as const }),
  };
}
