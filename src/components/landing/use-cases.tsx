import { useState } from 'react';
import { ArrowRight } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import { cn } from '@/lib/utils';
import { RevealSection } from '@/components/landing/reveal';
import {
  VideoPreview,
  type PreviewVideo,
} from '@/components/landing/video-preview';

export interface UseCase {
  title: string;
  description: string;
  /** Long-form guidance, kept in the page for every case (SEO copy). */
  detail: string;
  video: PreviewVideo;
}

export interface LandingUseCasesProps {
  title: string;
  subtitle: string;
  cases: UseCase[];
  href: string;
  ctaLabel: string;
  playLabel: string;
  pauseLabel: string;
}

/** A big index of ideas; pointing at one swaps the clip beside it. */
export function LandingUseCases({
  title,
  subtitle,
  cases,
  href,
  ctaLabel,
  playLabel,
  pauseLabel,
}: LandingUseCasesProps) {
  const [active, setActive] = useState(0);
  const current = cases[active] ?? cases[0];

  return (
    <RevealSection id="use-cases" className="sv-section sv-section-cont">
      <div className="mx-auto grid w-full max-w-[1180px] gap-8 px-5 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-20">
        <div className="lg:order-2">
          <h2 className="sv-display text-[clamp(1.75rem,1.2rem+2.4vw,3.25rem)] leading-[1.12]">
            {title}
          </h2>
          <p className="mt-4 max-w-[520px] text-[15px] leading-relaxed text-[var(--sv-soft)]">
            {subtitle}
          </p>

          <ul className="mt-8">
            {cases.map((item, index) => {
              const open = index === active;
              return (
                <li key={item.title}>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`use-case-${index}`}
                    onClick={() => setActive(index)}
                    onPointerEnter={(event) => {
                      if (event.pointerType === 'mouse') setActive(index);
                    }}
                    className={cn(
                      'sv-display block w-full rounded-full py-2 text-left text-[clamp(1.2rem,1rem+0.9vw,1.75rem)] leading-tight transition-[color,padding] duration-300',
                      open
                        ? 'pl-3 text-[var(--sv-iris)]'
                        : 'text-[var(--sv-ink)]/60 hover:text-[var(--sv-ink)]'
                    )}
                  >
                    {item.title}
                  </button>
                  <div
                    id={`use-case-${index}`}
                    inert={!open}
                    className={cn(
                      'grid transition-[grid-template-rows] duration-400 ease-[cubic-bezier(0.16,1,0.3,1)]',
                      open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                    )}
                  >
                    <div className="overflow-hidden pl-3">
                      <p className="max-w-[520px] pt-1 text-[15px] leading-relaxed text-[var(--sv-soft)]">
                        {item.detail}
                      </p>
                      <Link
                        href={href}
                        className="inline-flex min-h-11 items-center gap-1.5 pb-2 text-[15px] font-semibold text-[var(--sv-iris)]"
                      >
                        {ctaLabel}
                        <ArrowRight size={16} aria-hidden />
                      </Link>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="order-first lg:order-1">
          <div className="relative mx-auto aspect-[16/11] w-full overflow-hidden rounded-[28px] bg-[var(--sv-night)] lg:sticky lg:top-24 lg:aspect-[4/5] lg:rounded-[50%_50%_50%_50%/40%_40%_60%_60%]">
            <div key={current.video.src} className="sv-swap absolute inset-0">
              <VideoPreview
                video={current.video}
                alt={current.description}
                playLabel={playLabel}
                pauseLabel={pauseLabel}
                buttonClassName="bottom-4 left-4 lg:bottom-8 lg:left-1/2 lg:-translate-x-1/2"
              />
            </div>
          </div>
        </div>
      </div>
    </RevealSection>
  );
}
