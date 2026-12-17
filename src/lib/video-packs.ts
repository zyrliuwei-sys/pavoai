import { EVO_MODELS, evoCostCredits } from '@/config/ai-pricing';
import type { GenerationSelection } from '@/lib/generator-state';

/** The same one-time offers power both the generator and the checkout. */
export function videoPacks<
  T extends {
    credits?: number;
    shown?: { cents: number };
    priceInCents?: number;
  },
>(plans: readonly T[], selection: GenerationSelection) {
  const { modelId, quality, fast, duration } = selection;
  const cost = evoCostCredits(EVO_MODELS[modelId], quality, fast, duration);
  const price = (plan: T) => plan.shown?.cents ?? plan.priceInCents ?? Infinity;
  return plans
    .filter((plan) => (plan.credits ?? 0) >= cost)
    .sort((a, b) => price(a) - price(b))
    .map((plan) => ({
      ...plan,
      videos: Math.floor((plan.credits ?? 0) / cost),
    }));
}
