import { Fragment, useState, type CSSProperties } from 'react';
import { Play } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import { cn } from '@/lib/utils';
import {
  LandingGenerator,
  type GeneratorTab,
  type LandingGeneratorProps,
} from '@/components/landing/generator';
import {
  VideoPreview,
  type PreviewVideo,
} from '@/components/landing/video-preview';

export interface HeroTile {
  video: PreviewVideo;
  alt: string;
}

export interface LandingHeroProps {
  imageQueue: LandingGeneratorProps['imageQueue'];
  watermark: LandingGeneratorProps['watermark'];
  breadcrumb?: { home: string; current: string };
  delivery: LandingGeneratorProps['delivery'];
  eyebrow: string;
  /** `joined`: no space after this unit (CJK characters). */
  words: { text: string; emphasized?: boolean; joined?: boolean }[];
  subtitle: string;
  tabs: GeneratorTab[];
  /** Example prompts cycled by the typewriter in the prompt bar. */
  promptExamples: LandingGeneratorProps['promptExamples'];
  /** Heading and interaction labels for the illustrated prompt picker. */
  examplesLabel: string;
  exampleFilledHint: string;
  freeImage: LandingGeneratorProps['freeImage'];
  imageRequest?: LandingGeneratorProps['imageRequest'];
  usePromptLabel: string;
  selectedPromptLabel: string;
  ctaLabel: string;
  creditLabel: string;
  durationLabel: string;
  durationHint: string;
  settingsLabels: LandingGeneratorProps['settingsLabels'];
  /** Called with the finished prompt + mode from the result card CTA. */
  onSignUp?: (prompt: string, tabId: string) => void;
  /** See LandingGeneratorProps — first-generate gate + paywall hook. */
  onFirstGenerate?: LandingGeneratorProps['onFirstGenerate'];
  onPaywall?: LandingGeneratorProps['onPaywall'];
  trust: string[];
  /** Generator composer labels (toggles). */
  styleLabel: string;
  fastLabel: string;
  /** Generator render-preview copy. */
  stages: string[];
  readyLabel: string;
  againLabel: string;
  keepLabel: string;
  demoNote: string;
  playLabel: string;
  pauseLabel: string;
  tiles: HeroTile[];
  marquee?: { title: string; models: string[]; pauseLabel: string };
}

/** Entrance stagger for the gallery tiles: continue after the headline words. */
const TILE_STAGGER_OFFSET = 5;

/** Fixed width reserved for the marquee title so the flex row stays aligned. */
const MARQUEE_TITLE_WIDTH = 104;

export function LandingHero({
  imageQueue,
  watermark,
  breadcrumb,
  delivery,
  eyebrow,
  words,
  subtitle,
  tabs,
  promptExamples,
  examplesLabel,
  exampleFilledHint,
  freeImage,
  imageRequest,
  usePromptLabel,
  selectedPromptLabel,
  ctaLabel,
  creditLabel,
  durationLabel,
  durationHint,
  settingsLabels,
  onSignUp,
  onFirstGenerate,
  onPaywall,
  trust,
  styleLabel,
  fastLabel,
  stages,
  readyLabel,
  againLabel,
  keepLabel,
  demoNote,
  playLabel,
  pauseLabel,
  tiles,
  marquee,
}: LandingHeroProps) {
  const [paused, setPaused] = useState(false);

  const doubledModels = marquee ? [...marquee.models, ...marquee.models] : [];
  const tileBase = words.length + TILE_STAGGER_OFFSET;

  return (
    <section
      id="generator"
      className="sv-night sv-grain relative isolate flex flex-col items-center overflow-hidden px-5 pt-24 pb-12 sm:px-6 lg:pt-26 lg:pb-16"
    >
      <div className="relative z-10 mx-auto flex w-full max-w-[1040px] flex-1 flex-col items-center text-center">
        {breadcrumb ? (
          <nav
            aria-label={breadcrumb.current}
            className="mb-6 flex flex-wrap justify-center gap-2 text-sm text-white/60"
          >
            <Link href="/" className="transition-colors hover:text-white">
              {breadcrumb.home}
            </Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="text-white/85">
              {breadcrumb.current}
            </span>
          </nav>
        ) : null}
        {/* Eyebrow */}
        <div className="sv-eyebrow flex items-center gap-4 text-[var(--sv-iris-bright)]">
          <span
            aria-hidden
            className="h-px w-8 bg-[var(--sv-iris-bright)]/50"
          />
          {eyebrow}
          <span
            aria-hidden
            className="h-px w-8 bg-[var(--sv-iris-bright)]/50"
          />
        </div>

        {/* Headline — masked rise, one gate per word. Scale tuned for the
            long category H1 so the generator stays in the first screen. */}
        <h1 className="sv-display mt-4 max-w-[13em] text-[clamp(2.25rem,1.4rem+2.9vw,4.25rem)] leading-[1.02] text-balance text-[var(--sv-night-foreground)]">
          {words.map((word, index) => (
            <Fragment key={`${word.text}-${index}`}>
              <span className="sv-mask">
                <span
                  className={cn(
                    word.emphasized && 'text-[var(--sv-iris-bright)] italic'
                  )}
                  style={{ '--i': index } as CSSProperties}
                >
                  {word.text}
                </span>
              </span>
              {index < words.length - 1 && !word.joined ? ' ' : null}
            </Fragment>
          ))}
        </h1>

        {/* Subtitle */}
        <p className="mt-4 max-w-[640px] text-[15px] leading-relaxed text-white/70 sm:text-base">
          {subtitle}
        </p>

        {/* Generator — mode tabs, prompt bar and the in-place render preview */}
        <LandingGenerator
          imageQueue={imageQueue}
          watermark={watermark}
          delivery={delivery}
          tabs={tabs}
          promptExamples={promptExamples}
          examplesLabel={examplesLabel}
          exampleFilledHint={exampleFilledHint}
          freeImage={freeImage}
          imageRequest={imageRequest}
          usePromptLabel={usePromptLabel}
          selectedPromptLabel={selectedPromptLabel}
          generateLabel={ctaLabel}
          creditLabel={creditLabel}
          durationLabel={durationLabel}
          durationHint={durationHint}
          settingsLabels={settingsLabels}
          trust={trust}
          styleLabel={styleLabel}
          fastLabel={fastLabel}
          stages={stages}
          readyLabel={readyLabel}
          againLabel={againLabel}
          keepLabel={keepLabel}
          demoNote={demoNote}
          playLabel={playLabel}
          pauseLabel={pauseLabel}
          onSignUp={onSignUp}
          onFirstGenerate={onFirstGenerate}
          onPaywall={onPaywall}
        />

        {/* Gallery */}
        {tiles.length > 0 && (
          <div className="mt-12 grid w-full grid-cols-2 gap-3 sm:grid-cols-4 lg:mt-16 lg:gap-4">
            {tiles.map((tile, index) => (
              <div
                key={`${tile.video.src}-${index}`}
                className="sv-enter sv-hover-lift relative aspect-video overflow-hidden rounded-[6px] ring-1 ring-white/[0.06] transition-[box-shadow] duration-500 hover:ring-[var(--sv-iris-bright)]/40"
                style={{ '--i': index + tileBase } as CSSProperties}
              >
                <VideoPreview
                  video={tile.video}
                  alt={tile.alt}
                  playLabel={playLabel}
                  pauseLabel={pauseLabel}
                />
                <span className="sv-meta absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[10.5px] font-medium text-white backdrop-blur">
                  <Play size={10} fill="currentColor" aria-hidden />
                  {tile.video.duration}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Model marquee — title + track + pause button in one row */}
        {marquee && (
          <div className="relative z-10 mt-14 w-full">
            <div className="flex items-center gap-3">
              <h2
                className="shrink-0 text-left text-[12.5px] leading-snug font-medium text-white/60"
                style={{ width: MARQUEE_TITLE_WIDTH }}
              >
                {marquee.title.split('\n').map((line, index) => (
                  <Fragment key={index}>
                    {index > 0 && <br />}
                    {line}
                  </Fragment>
                ))}
              </h2>
              <div className="sv-marquee sv-fade-mask-x relative min-w-0 flex-1 overflow-hidden">
                <div
                  className="sv-marquee-track"
                  style={
                    {
                      '--sv-marquee-gap': '56px',
                      animationPlayState: paused ? 'paused' : undefined,
                    } as CSSProperties
                  }
                >
                  {doubledModels.map((model, index) => (
                    <span
                      key={`${model}-${index}`}
                      className="sv-display flex shrink-0 items-center gap-2 text-[22px] text-white/55 italic"
                    >
                      {model}
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                aria-pressed={paused}
                onClick={() => setPaused((value) => !value)}
                className="ml-3 shrink-0 rounded-full border border-white/15 px-2.5 py-1 text-[11px] text-white/60 hover:text-white"
              >
                {paused ? 'Resume' : marquee.pauseLabel}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
