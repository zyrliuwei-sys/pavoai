import { ArrowUpRight } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import { RevealSection } from '@/components/landing/reveal';

export interface GuideBlock {
  title: string;
  body: string;
}

export interface LandingGuideProps {
  label: string;
  title: string;
  intro: string;
  blocks: GuideBlock[];
  linksTitle: string;
  links: { label: string; href: string }[];
}

/**
 * Editorial long-form section: hairline-ruled 2-column grid, mono indexes,
 * generous measure. Deliberately not cards — the rules carry the grid.
 */
export function LandingGuide({
  label,
  title,
  intro,
  blocks,
  linksTitle,
  links,
}: LandingGuideProps) {
  return (
    <RevealSection className="sv-paper sv-section">
      <div className="mx-auto w-full max-w-[1240px] px-6 sm:px-8">
        <p className="sv-meta text-[11px] font-medium tracking-[0.14em] text-[var(--sv-iris)] uppercase">
          {label}
        </p>
        <div className="sv-rv mt-5 grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:gap-14">
          <h2 className="sv-display max-w-[22ch] text-[clamp(1.8rem,1rem+2.2vw,3.4rem)] leading-[1.06] text-[var(--sv-ink)]">
            {title}
          </h2>
          <p className="max-w-[52ch] self-end text-[15px] leading-relaxed text-[var(--sv-soft)]">
            {intro}
          </p>
        </div>

        <div className="sv-rv sv-rv-cards mt-12 grid gap-x-14 gap-y-10 border-t border-[var(--sv-line)] pt-10 md:grid-cols-2">
          {blocks.map((block, index) => (
            <article
              key={block.title}
              className="border-t border-[var(--sv-line)] pt-6 md:border-0 md:pt-0"
            >
              <span className="sv-meta text-[11px] font-medium text-[var(--sv-soft)]">
                {String(index + 1).padStart(2, '0')}
              </span>
              <h3 className="mt-2 text-[17px] font-semibold tracking-[-0.01em] text-[var(--sv-ink)]">
                {block.title}
              </h3>
              <p className="mt-2.5 max-w-[58ch] text-[14px] leading-[1.75] text-[var(--sv-soft)]">
                {block.body}
              </p>
            </article>
          ))}
        </div>

        <nav
          id="pavo-ai-guides"
          aria-labelledby="pavo-ai-guides-title"
          className="mt-12 scroll-mt-24 border-t border-[var(--sv-line)] pt-6"
        >
          <h3
            id="pavo-ai-guides-title"
            className="text-base font-semibold text-[var(--sv-ink)]"
          >
            {linksTitle}
          </h3>
          <ul className="mt-4 grid gap-x-14 gap-y-2 md:grid-cols-2">
            {links.map(({ label, href }) => (
              <li key={label}>
                <Link
                  href={href}
                  className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--sv-iris)] underline-offset-4 hover:underline"
                >
                  {label}
                  <ArrowUpRight
                    aria-hidden="true"
                    className="size-3.5 shrink-0"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </RevealSection>
  );
}
