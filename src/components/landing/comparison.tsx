import { ArrowRight } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import { RevealSection } from '@/components/landing/reveal';

export interface CompareItem {
  name: string;
  category: string;
}

export interface LandingComparisonProps {
  label: string;
  title: string;
  subtitle: string;
  oldWay: {
    kicker: string;
    heading: string;
    note: string;
    items: CompareItem[];
  };
  newWay: {
    kicker: string;
    heading: string;
    note: string;
    features: string[];
    pricePrefix: string;
    price: string;
    cta: { label: string; href: string };
    secondary: { label: string; href: string };
  };
}

/**
 * Workflow section: a two-column header over one joined panel. The ivory
 * half lists the planning choices; the charcoal half is the offer.
 */
export function LandingComparison({
  label,
  title,
  subtitle,
  oldWay,
  newWay,
}: LandingComparisonProps) {
  return (
    <RevealSection className="sv-paper sv-section">
      <div className="mx-auto w-full max-w-[1240px] px-6 sm:px-8">
        <div className="sv-rv grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-10">
          <div className="lg:col-span-7">
            <p className="sv-eyebrow text-[var(--sv-iris)]">{label}</p>
            <h2 className="sv-display mt-5 text-[clamp(2.2rem,1.3rem+2.6vw,4rem)] leading-[1.04] text-[var(--sv-ink)]">
              {title}
            </h2>
          </div>
          <p className="max-w-[44ch] text-[15px] leading-[1.75] text-[var(--sv-soft)] lg:col-span-5 lg:pb-2">
            {subtitle}
          </p>
        </div>

        <div className="sv-rv mt-12 grid overflow-hidden rounded-[8px] ring-1 ring-stone-300/70 lg:grid-cols-2">
          {/* Planning */}
          <div className="p-8 sm:p-12">
            <p className="sv-eyebrow text-[var(--sv-soft)]">{oldWay.kicker}</p>
            <h3 className="sv-display mt-4 text-[30px] leading-tight text-[var(--sv-ink)]">
              {oldWay.heading}
            </h3>
            <p className="mt-3 max-w-[40ch] text-[14px] leading-[1.7] text-[var(--sv-soft)]">
              {oldWay.note}
            </p>
            <ol className="mt-10 border-t border-[var(--sv-line)]">
              {oldWay.items.map((item, index) => (
                <li
                  key={item.name}
                  className="flex items-baseline gap-5 border-b border-[var(--sv-line)] py-4"
                >
                  <span className="sv-display w-6 shrink-0 text-[20px] text-[var(--sv-iris)] italic">
                    {index + 1}
                  </span>
                  <span className="flex-1 text-[15px] text-[var(--sv-ink)]">
                    {item.name}
                  </span>
                  <span className="text-[12px] tracking-wide text-[var(--sv-soft)]">
                    {item.category}
                  </span>
                </li>
              ))}
            </ol>
          </div>

          {/* Offer */}
          <div className="sv-night flex flex-col p-8 sm:p-12">
            <p className="sv-eyebrow text-[var(--sv-iris-bright)]">
              {newWay.kicker}
            </p>
            <h3 className="sv-display mt-4 text-[30px] leading-tight text-[var(--sv-night-foreground)]">
              {newWay.heading}
            </h3>
            <p className="mt-3 max-w-[40ch] text-[14px] leading-[1.7] text-white/60">
              {newWay.note}
            </p>

            <ul className="mt-10 grid grid-cols-2 gap-x-8 border-t border-white/10">
              {newWay.features.map((feature) => (
                <li
                  key={feature}
                  className="border-b border-white/10 py-3 text-[13.5px] text-white/80"
                >
                  {feature}
                </li>
              ))}
            </ul>

            <div className="mt-auto pt-10">
              <p className="text-[13px] text-white/55">
                {newWay.pricePrefix}{' '}
                <span className="sv-display text-[26px] text-[var(--sv-night-foreground)]">
                  {newWay.price}
                </span>
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-6">
                <Link
                  href={newWay.cta.href}
                  className="sv-press inline-flex h-11 items-center gap-2 rounded-full bg-[var(--sv-iris-strong)] px-6 text-sm font-medium text-[var(--sv-cta-fg)] transition hover:bg-[var(--sv-iris-deep)]"
                >
                  {newWay.cta.label}
                  <ArrowRight size={15} aria-hidden />
                </Link>
                <Link
                  href={newWay.secondary.href}
                  className="text-sm text-white/70 underline decoration-white/25 underline-offset-[6px] transition-colors hover:text-white hover:decoration-white/60"
                >
                  {newWay.secondary.label}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </RevealSection>
  );
}
