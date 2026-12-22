import { ArrowRight } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import { cn } from '@/lib/utils';
import { RevealSection } from '@/components/landing/reveal';
import {
  VideoPreview,
  type PreviewVideo,
} from '@/components/landing/video-preview';

export interface BlogCardItem {
  title: string;
  excerpt: string;
  date: string;
  video: PreviewVideo;
  href: string;
}

export interface LandingBlogProps {
  title: string;
  link?: { label: string; href: string };
  posts: BlogCardItem[];
  playLabel: string;
  pauseLabel: string;
}

/** One lead story, then the rest as compact rows beside it. */
export function LandingBlog({
  title,
  link,
  posts,
  playLabel,
  pauseLabel,
}: LandingBlogProps) {
  return (
    <RevealSection id="blog" className="sv-section sv-section-cont">
      <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
        <h2 className="sv-display max-w-[18ch] text-[clamp(1.75rem,1.2rem+2.4vw,3.25rem)] leading-[1.12]">
          {title}
        </h2>

        <div className="sv-rv sv-rv-cards mt-8 grid gap-6 lg:mt-12 lg:grid-cols-12 lg:grid-rows-2 lg:gap-x-12 lg:gap-y-8">
          {posts.map((post, i) => {
            const lead = i === 0;
            return (
              <article
                key={post.title}
                className={cn(
                  lead
                    ? 'lg:col-span-7 lg:row-span-2'
                    : 'grid grid-cols-[120px_1fr] items-center gap-5 sm:grid-cols-[180px_1fr] lg:col-span-5'
                )}
              >
                <div
                  className={cn(
                    'relative overflow-hidden bg-[var(--sv-night)]',
                    lead
                      ? 'sv-leaf aspect-[16/10]'
                      : 'aspect-square rounded-full'
                  )}
                >
                  <VideoPreview
                    video={post.video}
                    alt={post.title}
                    playLabel={playLabel}
                    pauseLabel={pauseLabel}
                    buttonClassName={
                      lead
                        ? 'right-5 bottom-5'
                        : 'bottom-2 left-1/2 -translate-x-1/2'
                    }
                  />
                </div>
                <Link
                  href={post.href}
                  className={cn('group block', lead && 'mt-5')}
                >
                  <time className="text-[13px] text-[var(--sv-soft)]">
                    {post.date}
                  </time>
                  <h3
                    className={cn(
                      'mt-1 leading-snug font-semibold group-hover:text-[var(--sv-iris)]',
                      lead ? 'text-xl lg:text-[26px]' : 'text-[16px] lg:text-lg'
                    )}
                  >
                    {post.title}
                  </h3>
                  <p
                    className={cn(
                      'mt-2 max-w-[56ch] text-[14px] leading-relaxed text-[var(--sv-soft)]',
                      !lead && 'max-sm:hidden'
                    )}
                  >
                    {post.excerpt}
                  </p>
                </Link>
              </article>
            );
          })}
        </div>

        {link && (
          <Link
            href={link.href}
            className="mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-[var(--sv-ink)] px-6 text-[15px] font-semibold text-[var(--sv-paper)] transition-opacity hover:opacity-85"
          >
            {link.label}
            <ArrowRight size={16} aria-hidden />
          </Link>
        )}
      </div>
    </RevealSection>
  );
}
