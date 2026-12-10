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
    <RevealSection className="sv-paper border-t border-stone-300/60 py-24 sm:py-32 lg:py-36">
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

        <div className="sv-rv sv-rv-cards sv-rv-zoom mt-16 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {steps.map((step, index) => (
            <div key={step.title}>
              <div className="relative aspect-video overflow-hidden rounded-[6px] bg-[var(--sv-night)]">
                <VideoPreview
                  video={step.video}
                  alt={step.title}
                  playLabel={playLabel}
                  pauseLabel={pauseLabel}
                />
              </div>
              <div className="mt-6 flex items-baseline gap-3 border-t border-stone-300/70 pt-4">
                <span className="sv-display text-[20px] text-[var(--sv-iris)] italic">
                  {index + 1}
                </span>
                <h3 className="text-[15px] font-medium text-[var(--sv-ink)]">
                  {step.title}
                </h3>
              </div>
              <p className="mt-2 pl-[22px] text-[13.5px] leading-[1.7] text-stone-600">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </RevealSection>
  );
}
