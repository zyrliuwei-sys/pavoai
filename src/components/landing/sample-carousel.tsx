import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { cn } from '@/lib/utils';
import {
  VideoPreview,
  type PreviewVideo,
} from '@/components/landing/video-preview';

type Sample = PreviewVideo & { playInCorner?: boolean };

export interface SampleCarouselProps {
  samples: readonly [Sample, Sample, Sample];
  label: string;
  previousLabel: string;
  nextLabel: string;
  playLabel: string;
  pauseLabel: string;
}

/** Native scroll snapping for touch and trackpads. Only the active slide owns a player. */
export function SampleCarousel({
  samples,
  label,
  previousLabel,
  nextLabel,
  playLabel,
  pauseLabel,
}: SampleCarouselProps) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const position = `${active + 1} / ${samples.length}`;

  function move(step: number) {
    const el = track.current;
    const index = active + step;
    if (!el || !samples[index]) return;
    // Keep keyboard focus in the gallery when the current player unmounts.
    if (el.contains(document.activeElement)) el.focus({ preventScroll: true });
    el.scrollTo({ left: index * el.clientWidth });
  }

  return (
    <div
      role="group"
      aria-label={label}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        move(event.key === 'ArrowLeft' ? -1 : 1);
      }}
      className="relative isolate mt-3.5 aspect-video max-h-[26dvh] w-full min-w-0 overflow-hidden rounded-2xl bg-black text-white"
    >
      <div
        ref={track}
        tabIndex={-1}
        onScroll={({ currentTarget: el }) => {
          const index = Math.round(el.scrollLeft / el.clientWidth);
          if (samples[index]) setActive(index);
        }}
        className="absolute inset-0 z-0 flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:-outline-offset-2 motion-safe:scroll-smooth [&::-webkit-scrollbar]:hidden"
      >
        {samples.map((sample, index) => (
          <div
            key={sample.src}
            className="relative size-full shrink-0 snap-start snap-always"
          >
            {index === active ? (
              <VideoPreview
                video={sample}
                alt={`${label} ${position}`}
                playLabel={playLabel}
                pauseLabel={pauseLabel}
                buttonClassName={
                  sample.playInCorner ? 'items-end justify-end p-3' : undefined
                }
                clickToPlay
              />
            ) : (
              <img
                src={sample.poster}
                alt=""
                draggable={false}
                className="size-full object-cover"
              />
            )}
          </div>
        ))}
      </div>
      <span
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none absolute bottom-2.5 left-2.5 flex items-center gap-2 rounded-lg bg-black/60 px-2.5 py-1 text-xs font-medium tabular-nums backdrop-blur-sm"
      >
        {label} {position}
        <span className="border-l border-white/40 pl-2 text-white/90">
          {samples[active].duration}
        </span>
      </span>
      {[-1, 1].map((step) => {
        const previous = step === -1;
        const Icon = previous ? ChevronLeft : ChevronRight;
        return (
          <button
            key={step}
            type="button"
            aria-label={previous ? previousLabel : nextLabel}
            aria-disabled={!samples[active + step]}
            onClick={() => move(step)}
            className={cn(
              'group absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full transition-opacity focus-visible:outline-2 aria-disabled:cursor-default aria-disabled:opacity-40',
              previous ? 'left-0.5' : 'right-0.5'
            )}
          >
            <span className="grid size-8 place-items-center rounded-full bg-black/45 backdrop-blur-sm transition-colors group-hover:bg-black/65">
              <Icon size={20} strokeWidth={2.25} aria-hidden />
            </span>
          </button>
        );
      })}
    </div>
  );
}
