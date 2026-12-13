import { tDynamic } from '@/core/i18n/dynamic';
import { landingVideos } from '@/config/landing-media';
import { m } from '@/paraglide/messages.js';
import { LandingGallery } from '@/components/landing/gallery';

const ITEMS = [
  {
    slug: 'user-skate-reel',
    i: 1,
  },
  {
    slug: 'user-neon-bike',
    i: 2,
  },
  {
    slug: 'user-dune-wreck',
    i: 3,
  },
] as const;

/**
 * Gallery — user-provided clips for creative inspiration.
 */
export function Gallery() {
  return (
    <LandingGallery
      title={m['lp.gal.title']()}
      subtitle={m['lp.gal.sub']()}
      playLabel={m['lp.hero.play']()}
      pauseLabel={m['lp.hero.pause']()}
      items={ITEMS.map(({ slug, i }) => ({
        video: landingVideos[slug],
        alt: tDynamic(`lp.gal.g${i}`),
        caption: tDynamic(`lp.gal.g${i}`),
      }))}
      cta={{ label: m['lp.gal.cta'](), href: '/#generator' }}
    />
  );
}
