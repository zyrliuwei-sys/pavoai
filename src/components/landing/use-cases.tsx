import type { CSSProperties } from 'react';
import type { LucideIcon } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import { RevealSection } from '@/components/landing/reveal';
import {
  VideoPreview,
  type PreviewVideo,
} from '@/components/landing/video-preview';

export interface UseCase {
  title: string;
  description: string;
  /** Long-form caption under the image — always fully visible (SEO copy). */
  detail: string;
  video: PreviewVideo;
  icon: LucideIcon;
}

export interface LandingUseCasesProps {
  label: string;
  title: string;
  subtitle: string;
  cases: UseCase[];
  href: string;
  playLabel: string;
  pauseLabel: string;
}

export function LandingUseCases({
  label,
  title,
  subtitle,
  cases,
  href,
  playLabel,
  pauseLabel,
}: LandingUseCasesProps) {
  // Stagger cascade: title words → subtitle → cards.
  const titleWords = title.split(' ');
  const cardBase = titleWords.length + 1;

  return (
    <RevealSection
      id="use-cases"
      className="sv-night sv-section sv-section-cont"
    >
      <div className="mx-auto w-full max-w-[1240px] px-6 sm:px-8">
        <div>
          <p className="text-[13px] text-white/60">{label}</p>
          <h2 className="sv-display mt-2 text-[clamp(2rem,1.1rem+2.6vw,4.2rem)] leading-none text-[var(--sv-night-foreground)]">
            {titleWords.map((word, i) => (
              <span
                key={`${word}-${i}`}
                className="sv-enter inline-block"
                style={{ '--i': i } as CSSProperties}
              >
                {word}
                {i < titleWords.length - 1 ? ' ' : ''}
              </span>
            ))}
          </h2>
          <p
            className="sv-enter mt-4 max-w-[560px] text-[15px] leading-relaxed text-white/70"
            style={{ '--i': titleWords.length } as CSSProperties}
          >
            {subtitle}
          </p>
        </div>

        <div className="sv-rv sv-rv-cards sv-rv-zoom -mx-6 mt-8 flex snap-x snap-mandatory gap-3 overflow-x-auto px-6 sm:mx-0 sm:mt-12 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-4">
          {cases.map((card, index) => {
            const Icon = card.icon;
            return (
              <article
                key={card.title}
                className="sv-enter sv-hover-lift sv-press group relative block w-[78%] shrink-0 snap-center overflow-hidden rounded-[16px] bg-[#0a0e15] ring-1 ring-white/[0.07] sm:w-auto"
                style={{ '--i': cardBase + index } as CSSProperties}
              >
                <div className="relative aspect-[4/3] overflow-hidden rounded-t-[16px] bg-black/40">
                  <VideoPreview
                    video={card.video}
                    alt={card.title}
                    playLabel={playLabel}
                    pauseLabel={pauseLabel}
                  />
                  <span className="absolute top-4 left-4 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur">
                    <Icon size={16} />
                  </span>
                  <Link
                    href={href}
                    className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-5 pt-14 focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <h3 className="text-[15px] font-semibold text-white">
                      {card.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-white/65">
                      {card.description}
                    </p>
                  </Link>
                </div>
                <p className="p-4 text-[13px] leading-relaxed text-white/65">
                  {card.detail}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </RevealSection>
  );
}
