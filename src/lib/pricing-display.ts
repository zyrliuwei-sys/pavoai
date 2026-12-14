import { PaymentInterval } from '@/core/payment/types';
import type { PricingProduct } from '@/config/pricing';

/** "$9.90", "¥68": yuan amounts drop empty decimals. */
export function formatPrice(cents: number, currency: string) {
  const cny = currency.toLowerCase() === 'cny';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
    currencyDisplay: 'narrowSymbol',
    ...(cny && Number.isInteger(cents / 100) && { minimumFractionDigits: 0 }),
  }).format(cents / 100);
}

/** Monthly comparison prices never replace the catalog's checkout amount. */
export function getPricingDisplayAmounts(
  product: Pick<PricingProduct, 'priceInCents' | 'plan'>
) {
  const billedAnnually = product.plan?.interval === PaymentInterval.YEAR;
  const displayMonths = billedAnnually ? 12 * product.plan!.intervalCount : 1;

  return {
    displayPriceInCents: product.priceInCents / displayMonths,
    checkoutPriceInCents: product.priceInCents,
    billedAnnually,
  };
}
