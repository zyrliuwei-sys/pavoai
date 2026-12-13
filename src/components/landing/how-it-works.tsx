import { RevealSection } from '@/components/landing/reveal';
import {
  VideoPreview,
  type PreviewVideo,
} from '@/components/landing/video-preview';

export interface StepData {
  title: string;
  description: string;
  video: PreviewVideo;
}

export interface LandingHowItWorksProps {
  label: string;
  title: string;
  subtitle?: string;
  steps: StepData[];
  playLabel: string;
  pauseLabel: string;
}

export function LandingHowItWorks({
  label,
  title,
  subtitle,
  steps,
  playLabel,
  pauseLabel,
}: LandingHowItWorksProps) {
  return (
    <RevealSection id="how-it-works" className="sv-paper sv-section">
      <div className="mx-auto w-full max-w-[1240px] px-6 sm:px-8">
        <div className="sv-rv text-center">
          <p className="sv-eyebrow text-[var(--sv-iris)]">{label}</p>
          <h2 className="sv-display mt-5 text-[clamp(2.2rem,1.3rem+2.6vw,4rem)] leading-[1.04] text-[var(--sv-ink)]">
            {title}
          </h2>
          {subtitle ? (
            <p className="mx-auto mt-4 max-w-[560px] text-[15px] leading-relaxed text-stone-500">
              {subtitle}
            </p>
          ) : null}
        </div>

        <div className="sv-rv sv-rv-cards sv-rv-zoom mt-8 grid gap-5 sm:mt-12 sm:grid-cols-2 sm:gap-10 lg:grid-cols-4 lg:gap-8">
          {steps.map((step, index) => (
            <div
              key={step.title}
              className="grid grid-cols-[112px_1fr] gap-x-4 sm:block"
            >
              <div className="relative row-span-2 aspect-[4/3] self-start overflow-hidden rounded-[6px] bg-[var(--sv-night)] sm:aspect-video">
                <VideoPreview
                  video={step.video}
                  alt={step.title}
                  playLabel={playLabel}
                  pauseLabel={pauseLabel}
                />
              </div>
              <div className="flex items-baseline gap-3 sm:mt-6 sm:border-t sm:border-stone-300/70 sm:pt-4">
                <span className="sv-display text-[20px] text-[var(--sv-iris)] italic">
                  {index + 1}
                </span>
                <h3 className="text-[15px] font-medium text-[var(--sv-ink)]">
                  {step.title}
                </h3>
              </div>
              <p className="mt-1 text-[13.5px] leading-[1.7] text-stone-600 sm:mt-2 sm:pl-[22px]">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </RevealSection>
  );
}
