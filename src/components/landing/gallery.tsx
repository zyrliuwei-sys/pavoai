import { Link } from '@/core/i18n/navigation';
import { cn } from '@/lib/utils';
import { RevealSection } from '@/components/landing/reveal';
import {
  VideoPreview,
  type PreviewVideo,
} from '@/components/landing/video-preview';

export interface GalleryItem {
  video: PreviewVideo;
  alt: string;
  caption: string;
}

export interface LandingGalleryProps {
  title: string;
  subtitle: string;
  items: GalleryItem[];
  cta: { label: string; href: string };
  playLabel: string;
  pauseLabel: string;
}

/** Leaf, disc, feather: three cuts of the same shape family. */
const SHAPES = [
  {
    figure: 'lg:col-span-5',
    frame: 'sv-leaf aspect-[4/5]',
    button: 'right-5 bottom-5',
  },
  {
    figure: 'lg:col-span-4 lg:pt-40',
    frame: 'rounded-full aspect-[4/5] lg:aspect-square',
    button: 'bottom-6 left-1/2 -translate-x-1/2',
  },
  {
    figure: 'lg:col-span-3 lg:pt-8',
    frame: 'rounded-full aspect-[4/5] lg:aspect-[1/2]',
    button: 'bottom-6 left-1/2 -translate-x-1/2',
  },
] as const;

export function LandingGallery({
  title,
  subtitle,
  items,
  cta,
  playLabel,
  pauseLabel,
}: LandingGalleryProps) {
  return (
    <RevealSection id="gallery" className="sv-section overflow-hidden">
      <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
        <h2 className="sv-display max-w-[16ch] text-[clamp(1.75rem,1.2rem+2.4vw,3.25rem)] leading-[1.12]">
          {title}
        </h2>
        <p className="mt-4 max-w-[560px] text-[15px] leading-relaxed text-[var(--sv-soft)]">
          {subtitle}
        </p>

        <div className="sv-rv sv-rv-cards -mx-5 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:px-8 lg:mx-0 lg:mt-12 lg:grid lg:grid-cols-12 lg:gap-8 lg:overflow-visible lg:p-0">
          {items.map((item, i) => {
            const shape = SHAPES[i % SHAPES.length];
            return (
              <figure
                key={item.video.src}
                className={cn(
                  'w-[68%] shrink-0 snap-center sm:w-[42%] lg:w-auto',
                  shape.figure
                )}
              >
                <div
                  className={cn(
                    'relative overflow-hidden bg-[var(--sv-night)]',
                    shape.frame
                  )}
                >
                  <VideoPreview
                    video={item.video}
                    alt={item.alt}
                    playLabel={playLabel}
                    pauseLabel={pauseLabel}
                    buttonClassName={shape.button}
                  />
                </div>
                <figcaption className="mt-4 text-center text-[15px] font-medium">
                  {item.caption}
                </figcaption>
              </figure>
            );
          })}
        </div>

        <div className="mt-8 lg:mt-10">
          <Link
            href={cta.href}
            className="sv-press inline-flex h-12 items-center rounded-full bg-[var(--sv-iris-strong)] px-7 text-[15px] font-semibold text-[var(--sv-cta-fg)] transition-colors hover:bg-[var(--sv-iris-deep)]"
          >
            {cta.label}
          </Link>
        </div>
      </div>
    </RevealSection>
  );
}
