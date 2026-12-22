import { Fragment, type CSSProperties } from 'react';

import { Link } from '@/core/i18n/navigation';
import { cn } from '@/lib/utils';
import {
  LandingGenerator,
  type LandingGeneratorProps,
} from '@/components/landing/generator';

export interface LandingHeroProps extends Omit<
  LandingGeneratorProps,
  'header'
> {
  breadcrumb?: { home: string; current: string };
  /** `joined`: no space after this unit (CJK characters). */
  words: { text: string; emphasized?: boolean; joined?: boolean }[];
  subtitle: string;
}

/** Keeps joined (CJK) runs on one line; lines may only break between phrases. */
function toPhrases(words: LandingHeroProps['words']) {
  const phrases: {
    word: LandingHeroProps['words'][number];
    index: number;
  }[][] = [[]];
  words.forEach((word, index) => {
    phrases[phrases.length - 1].push({ word, index });
    const endsPhrase = !word.joined || /[：，、]$/.test(word.text);
    if (endsPhrase && index < words.length - 1) phrases.push([]);
  });
  return phrases;
}

/**
 * Opening screen: a curved wall of clips wraps around the visitor, with the
 * headline above it and the generator standing in front.
 */
export function LandingHero({
  breadcrumb,
  words,
  subtitle,
  ...generator
}: LandingHeroProps) {
  const phrases = toPhrases(words);
  return (
    <section
      id="generator"
      className="sv-space relative isolate overflow-clip rounded-b-[40px] px-4 pt-[100px] pb-8 text-white sm:px-6 sm:pt-[104px]"
    >
      <LandingGenerator
        {...generator}
        header={
          <div className="relative mb-5 flex w-full flex-col items-center text-center sm:mb-5">
            <h1 className="sv-display max-w-[1120px] text-[clamp(1.7rem,1.1rem+2.5vw,4rem)] leading-[1.1] text-balance">
              {phrases.map((phrase, phraseIndex) => (
                <Fragment key={phrase[0].index}>
                  <span className="whitespace-nowrap">
                    {phrase.map(({ word, index }) => (
                      <span key={index} className="sv-mask">
                        <span
                          className={cn(
                            word.emphasized && 'text-[var(--sv-iris-bright)]'
                          )}
                          style={{ '--i': index } as CSSProperties}
                        >
                          {word.text}
                        </span>
                      </span>
                    ))}
                  </span>
                  {phrase[phrase.length - 1].word.joined ? <wbr /> : ' '}
                </Fragment>
              ))}
            </h1>
            <p className="mt-3 max-w-[540px] text-[15px] leading-relaxed text-balance text-white/90">
              {subtitle}
            </p>
          </div>
        }
      />
      {breadcrumb ? (
        <nav
          aria-label={breadcrumb.current}
          className="mt-8 flex flex-wrap justify-center gap-2 text-sm text-white/80"
        >
          <Link href="/" className="hover:text-white">
            {breadcrumb.home}
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{breadcrumb.current}</span>
        </nav>
      ) : null}
    </section>
  );
}
