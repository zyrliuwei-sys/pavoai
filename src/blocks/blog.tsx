import { tDynamic } from '@/core/i18n/dynamic';
import { landingVideos } from '@/config/landing-media';
import { m } from '@/paraglide/messages.js';
import { LandingBlog } from '@/components/landing/blog';

/**
 * Blog — one lead story and two compact rows. Cards deep-link to the local MDX
 * posts in `src/content/posts/` (keep in sync with BLOG_POST_SLUGS).
 */
const FEATURED_SLUGS = [
  'video-modes-and-resolution',
  'how-to-write-cinematic-video-prompts',
  'ugc-ads-with-ai-prompts',
] as const;

const FEATURED_VIDEOS = [
  landingVideos['user-supercar'],
  landingVideos['sunset-couple'],
  landingVideos.creator,
];

export function Blog() {
  return (
    <LandingBlog
      title={m['lp.blog.title']()}
      link={{ label: m['lp.blog.link'](), href: '/blog' }}
      posts={[1, 2, 3].map((i) => ({
        title: tDynamic(`lp.blog.p${i}t`),
        excerpt: tDynamic(`lp.blog.p${i}x`),
        date: tDynamic(`lp.blog.p${i}d`),
        video: FEATURED_VIDEOS[i - 1],
        href: `/blog/${FEATURED_SLUGS[i - 1]}`,
      }))}
      playLabel={m['lp.hero.play']()}
      pauseLabel={m['lp.hero.pause']()}
    />
  );
}
