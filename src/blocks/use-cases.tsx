import { tDynamic } from '@/core/i18n/dynamic';
import { landingVideos } from '@/config/landing-media';
import { m } from '@/paraglide/messages.js';
import { LandingUseCases } from '@/components/landing/use-cases';

const CASES = [
  { slug: 'user-crowd-portrait', i: 1 },
  { slug: 'product', i: 2 },
  { slug: 'user-pendant-hook', i: 3 },
  { slug: 'user-pet-dance', i: 4 },
  { slug: 'user-animated-pets', i: 5 },
  { slug: 'social', i: 6 },
  { slug: 'avatar', i: 7 },
  { slug: 'user-story-transformation', i: 8 },
] as const;

/**
 * Use cases — an index of eight ideas, each with its clip.
 */
export function UseCases() {
  return (
    <LandingUseCases
      title={m['lp.uc.title']()}
      subtitle={m['lp.uc.sub']()}
      ctaLabel={m['lp.uc.cta']()}
      playLabel={m['lp.hero.play']()}
      pauseLabel={m['lp.hero.pause']()}
      cases={CASES.map(({ slug, i }) => ({
        title: tDynamic(`lp.uc.c${i}`),
        description: tDynamic(`lp.uc.c${i}d`),
        // Long-form visible caption (P1-4): model + flow + typical time.
        detail: tDynamic(`lp.uc.c${i}x`),
        video: landingVideos[slug],
      }))}
      // P0-2 interim: try it in the on-page generator instead of a sign-up wall.
      href="/#generator"
    />
  );
}
