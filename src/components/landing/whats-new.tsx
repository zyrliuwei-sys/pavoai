import { ArrowUpRight } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import { cn } from '@/lib/utils';
import { RevealSection } from '@/components/landing/reveal';

export interface WhatsNewCard {
  badge: string;
  title: string;
  description: string;
  /** Opens the generator with this model selected. */
  href: string;
}

export interface LandingWhatsNewProps {
  title: string;
  cards: WhatsNewCard[];
}

const TILES = [
  'sv-space [--glow:92%_110%] text-white lg:col-span-7 rounded-[28px] lg:rounded-tl-[140px]',
  'bg-[var(--sv-tint-2)] lg:col-span-5 rounded-[28px]',
  'bg-[var(--sv-tint)] lg:col-span-5 rounded-[28px]',
  'bg-[var(--sv-night)] text-white lg:col-span-7 rounded-[28px] lg:rounded-br-[140px]',
];

export function LandingWhatsNew({ title, cards }: LandingWhatsNewProps) {
  return (
    <RevealSection id="whats-new" className="sv-section">
      <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
        <h2 className="sv-display text-[clamp(1.75rem,1.2rem+2.4vw,3.25rem)] leading-[1.12] lg:text-right">
          {title}
        </h2>
        <div className="sv-rv sv-rv-cards mt-8 grid gap-3 sm:grid-cols-2 lg:mt-12 lg:grid-cols-12 lg:gap-4">
          {cards.map((card, index) => (
            <Link
              key={card.title}
              href={card.href}
              className={cn(
                'group flex min-h-[180px] flex-col justify-between gap-8 p-6 focus-visible:outline-3 focus-visible:outline-offset-3 lg:min-h-[260px] lg:p-9',
                TILES[index % TILES.length],
                // An odd last card fills its row.
                cards.length % 2 === 1 &&
                  index === cards.length - 1 &&
                  'sm:col-span-2 lg:col-span-12'
              )}
            >
              <span className="flex items-center justify-between text-[15px] font-medium lg:justify-end lg:gap-3">
                {card.badge}
                <span className="flex size-10 items-center justify-center rounded-full bg-current/10 transition-transform duration-300 group-hover:rotate-45">
                  <ArrowUpRight size={18} aria-hidden />
                </span>
              </span>
              <span>
                <span className="sv-display block text-[clamp(1.5rem,1.1rem+1.7vw,2.6rem)] leading-[1.1]">
                  {card.title}
                </span>
                <span className="mt-3 block max-w-[46ch] text-[15px] leading-relaxed opacity-85">
                  {card.description}
                </span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </RevealSection>
  );
}
