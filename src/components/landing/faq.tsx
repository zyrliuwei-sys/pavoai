import { RevealSection } from '@/components/landing/reveal';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

export interface FaqItem {
  q: string;
  a: string;
}

export interface LandingFaqProps {
  title: string;
  items: FaqItem[];
}

export function LandingFaq({ title, items }: LandingFaqProps) {
  return (
    <RevealSection id="faq" className="sv-section">
      <div className="mx-auto grid w-full max-w-[1180px] gap-8 px-5 sm:px-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
        <h2 className="sv-display text-[clamp(1.75rem,1.2rem+2.4vw,3.25rem)] leading-[1.12] lg:sticky lg:top-28 lg:self-start">
          {title}
        </h2>
        <Accordion className="flex flex-col gap-2">
          {items.map((item, i) => (
            <AccordionItem
              key={item.q}
              value={`f-${i}`}
              className="rounded-[28px] border-0 bg-[var(--sv-card)] px-6 transition-colors"
            >
              <AccordionTrigger className="py-5 text-left text-[16px] font-semibold text-[var(--sv-ink)] hover:no-underline">
                {item.q}
              </AccordionTrigger>
              <AccordionContent className="max-w-[64ch] pb-6 text-[15px] leading-relaxed text-[var(--sv-soft)]">
                {item.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </RevealSection>
  );
}
