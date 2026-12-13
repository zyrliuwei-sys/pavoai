import { Link } from '@/core/i18n/navigation';
import { cn } from '@/lib/utils';
import { RevealSection } from '@/components/landing/reveal';

export interface WhatsNewCard {
  badge: string;
  tone: 'live' | 'new' | 'studio';
  title: string;
  description: string;
  image?: string;
}

export interface LandingWhatsNewProps {
  label: string;
  title: string;
  link?: { label: string; href: string };
  cards: WhatsNewCard[];
}

const badgeTones: Record<WhatsNewCard['tone'], string> = {
  live: 'bg-[#f7efe0] text-[#8a6a24]',
  new: 'bg-[#ebe3d3] text-[var(--sv-iris)]',
  studio: 'bg-stone-100 text-stone-600',
};

export function LandingWhatsNew({
  label,
  title,
  link,
  cards,
}: LandingWhatsNewProps) {
  return (
    <RevealSection
      id="whats-new"
      className="sv-paper sv-section sv-section-cont"
    >
      <div className="mx-auto w-full max-w-[1240px] px-6 sm:px-8">
        <header className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[13px] text-stone-500">{label}</p>
            <h2 className="sv-display mt-2 text-[clamp(2rem,1.1rem+2.6vw,4.2rem)] leading-[1.02] text-[var(--sv-ink)]">
              {title}
            </h2>
          </div>
          {link ? (
            <Link
              href={link.href}
              className="shrink-0 text-sm font-medium whitespace-nowrap text-[var(--sv-iris)] hover:underline"
            >
              {link.label}
            </Link>
          ) : null}
        </header>

        <div className="sv-rv sv-rv-cards mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((card, index) => (
            <article
              key={`${card.title}-${index}`}
              className="sv-enter sv-hover-lift group flex flex-col gap-3 rounded-[16px] border border-stone-200 bg-white p-5"
              style={{ ['--i' as any]: index }}
            >
              <span
                className={cn(
                  'w-fit rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide uppercase',
                  badgeTones[card.tone]
                )}
              >
                {card.badge}
              </span>
              <h3 className="text-[15px] font-semibold text-stone-950">
                {card.title}
              </h3>
              <p className="text-[13px] leading-relaxed text-stone-500">
                {card.description}
              </p>
              {card.image ? (
                <div className="mt-auto aspect-[16/10] w-full overflow-hidden rounded-xl">
                  <img
                    src={card.image}
                    alt={card.title}
                    width={640}
                    height={400}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : null}
            </article>
          ))}
        </div>
      </div>
    </RevealSection>
  );
}
