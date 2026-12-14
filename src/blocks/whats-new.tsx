import { EVO_MODELS, evoDurationOptions } from '@/config/ai-pricing';
import {
  advertisedVideos,
  CREDIT_PACK_TIERS,
  pricingCatalog,
} from '@/config/pricing';
import { m } from '@/paraglide/messages.js';
import {
  useLimitedVideoModels,
  videoModelHref,
} from '@/hooks/use-limited-video-models';
import { LandingWhatsNew } from '@/components/landing/whats-new';

import { useLowestPackPrice } from './pricing';

/**
 * Models: each tile opens the generator with that model selected.
 */
export function WhatsNew() {
  const models = useLimitedVideoModels();
  const price = useLowestPackPrice();
  if (models) {
    const pack = pricingCatalog[`${CREDIT_PACK_TIERS[0]}_lifetime`];
    return (
      <LandingWhatsNew
        title={m['lp.new.title']()}
        cards={models.map((id) => ({
          badge: m['lp.new.model_badge']({
            price,
            count: advertisedVideos(pack, id),
          }),
          title: EVO_MODELS[id].label,
          description: m['lp.new.model_desc']({
            durations: evoDurationOptions(EVO_MODELS[id]).join(' / '),
            qualities: EVO_MODELS[id].qualities.join(' / '),
          }),
          href: videoModelHref(id),
        }))}
      />
    );
  }

  return (
    <LandingWhatsNew
      title={m['lp.new.title']()}
      cards={[
        {
          badge: m['lp.new.c1_badge'](),
          title: m['lp.new.c1_title'](),
          description: m['lp.new.c1_desc'](),
          href: '/?mode=video&preset=standard#generator',
        },
        {
          badge: m['lp.new.c2_badge'](),
          title: m['lp.new.c2_title'](),
          description: m['lp.new.c2_desc'](),
          href: '/?mode=video&preset=economy#generator',
        },
      ]}
    />
  );
}
