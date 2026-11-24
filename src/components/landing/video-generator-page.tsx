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
    label: string;
    title: string;
    description: string;
    video: PreviewVideo;
    caption: string;
    features: Feature[];
    specs: { label: string; value: string }[];
  };
  examples: {
    label: string;
    title: string;
    description: string;
    usePromptLabel: string;
    items: { title: string; prompt: string; video: PreviewVideo }[];
  };
  workflow: {
    label: string;
    title: string;
    steps: { title: string; description: string }[];
  };
}

const headingClass =
  'text-[clamp(2rem,1.2rem+2.7vw,3.75rem)] leading-[1.05] font-semibold tracking-[-0.045em]';
const labelClass =
  'text-sm font-medium tracking-wide text-[var(--sv-iris-strong)]';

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
        className="bg-white px-6 py-20 text-zinc-950 sm:px-8 sm:py-28"
      >
        <div className="mx-auto max-w-[1240px]">
          <div className="grid gap-10 lg:grid-cols-2 lg:gap-20">
            <div>
              <p className={labelClass}>{overview.label}</p>
              <h2 id="video-overview-title" className={`mt-4 ${headingClass}`}>
                {overview.title}
              </h2>
              <p className="mt-6 max-w-[55ch] text-base leading-relaxed text-zinc-600">
                {overview.description}
              </p>
              <figure className="mt-8">
                <div className="sv-frame relative aspect-video overflow-hidden rounded-2xl bg-zinc-950">
                  <VideoPreview
                    video={overview.video}
                    alt={overview.caption}
                    playLabel={playLabel}
                    pauseLabel={pauseLabel}
                  />
                </div>
                <figcaption className="mt-3 text-sm leading-relaxed text-zinc-500">
                  {overview.caption}
                </figcaption>
              </figure>
            </div>
            <div className="divide-y divide-zinc-200 border-y border-zinc-200 lg:self-end">
              {overview.features.map(({ icon: Icon, title, description }) => (
                <article key={title} className="flex gap-5 py-7 sm:py-9">
                  <Icon
                    aria-hidden="true"
                    className="mt-1 size-6 shrink-0 text-[var(--sv-iris-strong)]"
                    strokeWidth={1.5}
                  />
                  <div>
                    <h3 className="text-xl font-semibold tracking-tight">
                      {title}
                    </h3>
                    <p className="mt-3 text-base leading-relaxed text-zinc-600">
                      {description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
          <dl className="mt-12 grid gap-6 border-t border-zinc-200 pt-8 sm:grid-cols-3 sm:gap-10">
            {overview.specs.map((spec) => (
              <div key={spec.label}>
                <dt className="text-sm text-zinc-500">{spec.label}</dt>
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
        className="sv-night px-6 py-20 sm:px-8 sm:py-28"
      >
        <div className="mx-auto max-w-[1240px]">
          <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-end lg:gap-20">
            <div>
              <p className="text-sm font-medium tracking-wide text-[var(--sv-iris-bright)]">
                {examples.label}
              </p>
              <h2 id="video-examples-title" className={`mt-4 ${headingClass}`}>
                {examples.title}
              </h2>
            </div>
            <p className="max-w-[52ch] text-base leading-relaxed text-white/65">
              {examples.description}
            </p>
          </div>
          <div className="mt-12 grid gap-10 md:grid-cols-3 md:gap-6">
            {examples.items.map((example) => (
              <article key={example.title} className="flex min-w-0 flex-col">
                <div className="sv-frame relative aspect-video overflow-hidden rounded-2xl bg-black">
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
                <p className="mt-3 flex-1 text-base leading-relaxed text-white/65">
                  {example.prompt}
                </p>
                <Link
                  href={`/pavo-ai-video-generator?${new URLSearchParams({ mode: 'video', prompt: example.prompt })}#generator`}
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
        className="bg-zinc-100 px-6 py-20 text-zinc-950 sm:px-8 sm:py-28"
      >
        <div className="mx-auto max-w-[1240px]">
          <p className={labelClass}>{workflow.label}</p>
          <h2
            id="video-workflow-title"
            className={`mt-4 max-w-[24ch] ${headingClass}`}
          >
            {workflow.title}
          </h2>
          <ol className="mt-12 grid gap-8 md:grid-cols-3 md:gap-10">
            {workflow.steps.map((step, index) => (
              <li key={step.title} className="border-t border-zinc-300 pt-6">
                <span className="sv-meta text-sm text-[var(--sv-iris-strong)]">
                  {index + 1}
                </span>
                <h3 className="mt-3 text-xl font-semibold tracking-tight">
                  {step.title}
                </h3>
                <p className="mt-3 text-base leading-relaxed text-zinc-600">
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
    <section className="sv-night border-b border-white/10 px-6 py-20 text-center sm:px-8 sm:py-24">
      <div className="mx-auto max-w-[800px]">
        <h2 className={headingClass}>{title}</h2>
        <p className="mx-auto mt-5 max-w-[52ch] text-base leading-relaxed text-white/65">
          {description}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="#generator"
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--sv-iris-strong)] px-7 text-base font-semibold text-white transition-colors hover:bg-[var(--sv-iris-deep)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            {generateLabel}
          </Link>
          <Link
            href="/pricing"
            className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/25 px-7 text-base font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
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
              className="inline-flex min-h-11 items-center text-sm text-white/70 underline underline-offset-4 transition-colors hover:text-white"
            >
              {link.label}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
