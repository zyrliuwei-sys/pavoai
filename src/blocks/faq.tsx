import { tDynamic } from '@/core/i18n/dynamic';
import { m } from '@/paraglide/messages.js';
import { useLimitedVideoModels } from '@/hooks/use-limited-video-models';
import { LandingFaq } from '@/components/landing/faq';

import { useLowestPackPrice } from './pricing';

/**
 * FAQ — accordion beside a sticky heading.
 */
export function FAQ() {
  const models = useLimitedVideoModels();
  const price = useLowestPackPrice();
  const items = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => ({
    q: tDynamic(`lp.faq.q${i}`),
    a: tDynamic(`lp.faq.a${i}`),
  }));
  if (models) {
    items[1].a = m['lp.faq.a2_models']({ price });
    items[7] = {
      q: m['lp.faq.q8_models'](),
      a: m['lp.faq.a8_models'](),
    };
  }

  return <LandingFaq title={m['lp.faq.title']()} items={items} />;
}
