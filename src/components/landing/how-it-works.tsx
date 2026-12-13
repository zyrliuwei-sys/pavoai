import { cn } from '@/lib/utils';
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
  title: string;
  steps: StepData[];
  playLabel: string;
  pauseLabel: string;
}

/** Each step hangs a little lower than the last, so the row reads as a path. */
const DROPS = ['', 'lg:mt-14', 'lg:mt-28', 'lg:mt-42'];

export function LandingHowItWorks({
  title,
  steps,
  playLabel,
  pauseLabel,
}: LandingHowItWorksProps) {
  return (
    <RevealSection id="how-it-works" className="px-3 sm:px-5">
      <div className="mx-auto max-w-[1400px] rounded-[40px] bg-[var(--sv-tint)] px-5 py-14 sm:px-10 lg:py-20">
        <div className="mx-auto max-w-[1180px]">
          <h2 className="sv-display text-[clamp(1.75rem,1.2rem+2.4vw,3.25rem)] leading-[1.12] lg:absolute lg:max-w-[14ch]">
            {title}
          </h2>
          <ol className="sv-rv sv-rv-cards mt-8 grid gap-6 sm:grid-cols-2 lg:mt-0 lg:grid-cols-4 lg:gap-5 lg:pt-32">
            {steps.map((step, index) => (
              <li
                key={step.title}
                className={cn(
                  'grid grid-cols-[104px_1fr] items-center gap-x-5 lg:block',
                  DROPS[index]
                )}
              >
                <div className="relative aspect-square overflow-hidden rounded-full bg-[var(--sv-night)] lg:w-[88%]">
                  <VideoPreview
                    video={step.video}
                    alt={step.title}
                    playLabel={playLabel}
                    pauseLabel={pauseLabel}
                    buttonClassName="bottom-2 left-1/2 -translate-x-1/2 lg:bottom-5"
                  />
                </div>
                <div className="lg:mt-5">
                  <h3 className="text-[17px] leading-snug font-semibold lg:text-xl">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 max-w-[30ch] text-[14px] leading-relaxed text-[var(--sv-ink)]/75">
                    {step.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </RevealSection>
  );
}
