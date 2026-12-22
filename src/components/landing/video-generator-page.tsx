import type { LucideIcon } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import {
  VideoPreview,
  type PreviewVideo,
} from '@/components/landing/video-preview';

interface Feature {
  icon: LucideIcon;
  title: string;
  description: string;
}

export interface VideoGeneratorDetailsProps {
  playLabel: string;
  pauseLabel: string;
  overview: {
    title: string;
    description: string;
    video: PreviewVideo;
    caption: string;
    features: Feature[];
    specs: { label: string; value: string }[];
  };
  examples: {
    /** The page whose generator receives a chosen prompt. */
    path: string;
    title: string;
    description: string;
    usePromptLabel: string;
    items: { title: string; prompt: string; video: PreviewVideo }[];
  };
  workflow: {
    title: string;
    steps: { title: string; description: string }[];
  };
}

const headingClass =
  'sv-display text-[clamp(1.75rem,1.2rem+2.4vw,3.25rem)] leading-[1.12]';

/** Product-specific content, using the same media and typography as the studio. */
export function VideoGeneratorDetails({
  playLabel,
  pauseLabel,
  overview,
  examples,
  workflow,
}: VideoGeneratorDetailsProps) {
  return (
    <>
      <section
        aria-labelledby="video-overview-title"
        className="sv-paper sv-section px-6 sm:px-8"
      >
        <div className="mx-auto max-w-[1240px]">
          <div className="grid gap-10 lg:grid-cols-2 lg:gap-20">
            <div>
              <h2 id="video-overview-title" className={headingClass}>
                {overview.title}
              </h2>
              <p className="mt-6 max-w-[55ch] text-base leading-relaxed text-[var(--sv-soft)]">
                {overview.description}
              </p>
              <figure className="mt-8">
                <div className="sv-leaf relative aspect-video overflow-hidden bg-[var(--sv-night)]">
                  <VideoPreview
                    video={overview.video}
                    alt={overview.caption}
                    playLabel={playLabel}
                    pauseLabel={pauseLabel}
                    buttonClassName="right-5 bottom-5"
                  />
                </div>
                <figcaption className="mt-3 text-sm leading-relaxed text-[var(--sv-soft)]">
                  {overview.caption}
                </figcaption>
              </figure>
            </div>
            <div className="divide-y divide-[var(--sv-line)] border-y border-[var(--sv-line)] lg:self-end">
              {overview.features.map(({ icon: Icon, title, description }) => (
                <article key={title} className="flex gap-5 py-7 sm:py-9">
                  <Icon
                    aria-hidden="true"
                    className="mt-1 size-6 shrink-0 text-[var(--sv-iris)]"
                    strokeWidth={1.5}
                  />
                  <div>
                    <h3 className="text-xl font-semibold tracking-tight">
                      {title}
                    </h3>
                    <p className="mt-3 text-base leading-relaxed text-[var(--sv-soft)]">
                      {description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
          <dl className="mt-12 grid gap-6 border-t border-[var(--sv-line)] pt-8 sm:grid-cols-3 sm:gap-10">
            {overview.specs.map((spec) => (
              <div key={spec.label}>
                <dt className="text-sm text-[var(--sv-soft)]">{spec.label}</dt>
                <dd className="mt-2 text-lg font-semibold tracking-tight">
                  {spec.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section
        aria-labelledby="video-examples-title"
        className="sv-night sv-section px-6 sm:px-8"
      >
        <div className="mx-auto max-w-[1240px]">
          <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-end lg:gap-20">
            <div>
              <h2 id="video-examples-title" className={headingClass}>
                {examples.title}
              </h2>
            </div>
            <p className="max-w-[52ch] text-base leading-relaxed text-white/80">
              {examples.description}
            </p>
          </div>
          <div className="mt-12 grid gap-10 md:grid-cols-3 md:gap-6">
            {examples.items.map((example) => (
              <article key={example.title} className="flex min-w-0 flex-col">
                <div className="relative aspect-video overflow-hidden rounded-[28px] bg-[var(--sv-night)]">
                  <VideoPreview
                    video={example.video}
                    alt={example.title}
                    playLabel={playLabel}
                    pauseLabel={pauseLabel}
                  />
                </div>
                <h3 className="mt-5 text-xl font-semibold tracking-tight">
                  {example.title}
                </h3>
                <p className="mt-3 flex-1 text-base leading-relaxed text-white/80">
                  {example.prompt}
                </p>
                <Link
                  href={`${examples.path}?${new URLSearchParams({ mode: 'video', prompt: example.prompt })}#generator`}
                  aria-label={`${examples.usePromptLabel}: ${example.title}`}
                  className="mt-5 inline-flex min-h-11 w-fit items-center rounded-full border border-white/20 px-5 text-sm font-semibold text-white transition-colors hover:border-[var(--sv-iris-bright)] hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--sv-iris-bright)]"
                >
                  {examples.usePromptLabel}
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="video-workflow-title"
        className="sv-paper sv-section px-6 sm:px-8"
      >
        <div className="mx-auto max-w-[1240px]">
          <h2
            id="video-workflow-title"
            className={`max-w-[24ch] ${headingClass}`}
          >
            {workflow.title}
          </h2>
          <ol className="mt-12 grid gap-8 md:grid-cols-3 md:gap-10">
            {workflow.steps.map((step, index) => (
              <li
                key={step.title}
                className="border-t border-[var(--sv-line)] pt-6"
              >
                <span className="sv-meta text-sm text-[var(--sv-iris)]">
                  {index + 1}
                </span>
                <h3 className="mt-3 text-xl font-semibold tracking-tight">
                  {step.title}
                </h3>
                <p className="mt-3 text-base leading-relaxed text-[var(--sv-soft)]">
                  {step.description}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}

export interface VideoGeneratorCTAProps {
  title: string;
  description: string;
  generateLabel: string;
  pricingLabel: string;
  guideLabel: string;
  worksLabel: string;
}

export function VideoGeneratorCTA({
  title,
  description,
  generateLabel,
  pricingLabel,
  guideLabel,
  worksLabel,
}: VideoGeneratorCTAProps) {
  return (
    <section className="sv-section px-6 text-center sm:px-8">
      <div className="mx-auto max-w-[800px]">
        <h2 className={headingClass}>{title}</h2>
        <p className="mx-auto mt-5 max-w-[52ch] text-base leading-relaxed text-[var(--sv-soft)]">
          {description}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="#generator"
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--sv-iris-strong)] px-7 text-base font-semibold text-[var(--sv-cta-fg)] transition-colors hover:bg-[var(--sv-iris-deep)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--sv-iris)]"
          >
            {generateLabel}
          </Link>
          <Link
            href="/pricing"
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--sv-ink)]/[0.08] px-7 text-base font-semibold text-[var(--sv-ink)] transition-colors hover:bg-[var(--sv-ink)]/15 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--sv-iris)]"
          >
            {pricingLabel}
          </Link>
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2">
          {[
            {
              label: guideLabel,
              href: '/blog/how-to-write-cinematic-video-prompts',
            },
            { label: worksLabel, href: '/settings/works' },
          ].map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex min-h-11 items-center text-sm text-[var(--sv-soft)] underline underline-offset-4 transition-colors hover:text-[var(--sv-ink)]"
            >
              {link.label}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
