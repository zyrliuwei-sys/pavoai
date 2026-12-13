import { useState, type CSSProperties } from 'react';
import { ArrowUpRight, type LucideIcon } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import { cn } from '@/lib/utils';
import { RevealSection } from '@/components/landing/reveal';
import {
  VideoPreview,
  type PreviewVideo,
} from '@/components/landing/video-preview';

export interface ToolCardData {
  icon: LucideIcon;
  category: string;
  title: string;
  description: string;
  features: string[];
  openLabel: string;
  guideLabel: string;
  href: string;
  guideHref: string;
  available: boolean;
  /** Cover media: a looping clip, or a still image. */
  video?: PreviewVideo;
  image?: string;
}

export interface LandingToolsProps {
  label: string;
  title: string;
  subtitle: string;
  tabs: { id: string; label: string; tools: ToolCardData[] }[];
  playLabel: string;
  pauseLabel: string;
}

/**
 * Studio section: an editorial split. The heading sits on the left, the
 * generation studios on the right as image-led cards. Mode tabs only show
 * when there is more than one group to switch between.
 */
export function LandingTools({
  label,
  title,
  subtitle,
  tabs,
  playLabel,
  pauseLabel,
}: LandingToolsProps) {
  const [activeId, setActiveId] = useState(tabs[0]?.id ?? '');
  const activeTab = tabs.find((tab) => tab.id === activeId) ?? tabs[0];

  return (
    <RevealSection id="tools" className="sv-paper sv-section sv-section-cont">
      <div className="mx-auto grid w-full max-w-[1240px] gap-14 px-6 sm:px-8 lg:grid-cols-12 lg:gap-10">
        <div className="sv-rv lg:col-span-4 lg:pt-2">
          <p className="sv-eyebrow text-[var(--sv-iris)]">{label}</p>
          <h2 className="sv-display mt-5 text-[clamp(2.2rem,1.3rem+2.4vw,3.75rem)] leading-[1.04] text-[var(--sv-ink)]">
            {title}
          </h2>
          <span
            aria-hidden
            className="mt-7 block h-px w-12 bg-[var(--sv-iris)]/50"
          />
          <p className="mt-7 max-w-[34ch] text-[15px] leading-[1.75] text-[var(--sv-soft)]">
            {subtitle}
          </p>

          {tabs.length > 1 ? (
            <div className="mt-8 flex gap-6 border-b border-[var(--sv-line)]">
              {tabs.map((tab) => {
                const isActive = tab.id === activeTab?.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActiveId(tab.id)}
                    className={cn(
                      '-mb-px border-b pb-3 text-sm transition-colors',
                      isActive
                        ? 'border-[var(--sv-ink)] text-[var(--sv-ink)]'
                        : 'border-transparent text-[var(--sv-soft)] hover:text-[var(--sv-ink)]'
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        <div className="sv-rv sv-rv-cards grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:col-span-8">
          {activeTab?.tools.map((tool, index) => (
            <article
              key={tool.title}
              className="group flex flex-col"
              style={{ '--i': index } as CSSProperties}
            >
              <div className="relative aspect-[4/3] overflow-hidden rounded-[6px] bg-[var(--sv-night)]">
                {tool.video ? (
                  <VideoPreview
                    video={tool.video}
                    alt={tool.title}
                    playLabel={playLabel}
                    pauseLabel={pauseLabel}
                  />
                ) : tool.image ? (
                  <img
                    src={tool.image}
                    alt={tool.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.03]"
                  />
                ) : null}
              </div>

              <p className="sv-eyebrow mt-6 text-[var(--sv-soft)]">
                {tool.category}
              </p>
              <h3 className="sv-display mt-2 text-[30px] leading-tight text-[var(--sv-ink)]">
                {tool.title}
              </h3>
              <p className="mt-3 text-[14px] leading-[1.7] text-[var(--sv-soft)]">
                {tool.description}
              </p>

              <ul className="mt-5 divide-y divide-[var(--sv-line)] border-t border-[var(--sv-line)]">
                {tool.features.map((feature) => (
                  <li
                    key={feature}
                    className="py-2.5 text-[13px] text-[var(--sv-soft)]"
                  >
                    {feature}
                  </li>
                ))}
              </ul>

              <div className="mt-6 flex items-center gap-6">
                {tool.available ? (
                  <Link
                    href={tool.href}
                    className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--sv-ink)] underline decoration-[var(--sv-iris)]/60 underline-offset-[6px] transition-colors hover:decoration-[var(--sv-ink)]"
                  >
                    {tool.openLabel}
                    <ArrowUpRight size={15} aria-hidden />
                  </Link>
                ) : (
                  <span className="text-[13.5px] text-[var(--sv-soft)]">
                    {tool.openLabel}
                  </span>
                )}
                <Link
                  href={tool.guideHref}
                  className="text-[13px] text-[var(--sv-soft)] transition-colors hover:text-[var(--sv-ink)]"
                >
                  {tool.guideLabel}
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </RevealSection>
  );
}
