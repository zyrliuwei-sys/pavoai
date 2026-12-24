import { CHINA_VIDEO_MODELS } from '@/config/ai-pricing';
import { advertisedVideos, type PricingProduct } from '@/config/pricing';
import { m } from '@/paraglide/messages.js';

/**
 * What the provider's payment page says is being bought: the site's name plus
 * the same number of videos the price list promised this visitor.
 */
export function checkoutItemName(
  product: PricingProduct,
  { locale, chinaBuyer }: { locale?: unknown; chinaBuyer?: boolean }
): string {
  const app = m['common.pricing.checkout_brand']();
  if (product.plan) return `${app} · ${product.description}`;
  const count = advertisedVideos(
    product,
    chinaBuyer ? CHINA_VIDEO_MODELS[0] : undefined
  );
  const label =
    count === 1
      ? m['common.pricing.checkout_item_one']
      : m['common.pricing.checkout_item_other'];
  return label({ app, count }, { locale: locale === 'zh' ? 'zh' : 'en' });
}
