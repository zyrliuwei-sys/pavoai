import {
  Check,
  Download,
  FolderCheck,
  Frame,
  Layers3,
  Mail,
  Video,
} from 'lucide-react';

import { cn } from '@/lib/utils';
import type { LandingGeneratorProps } from '@/components/landing/generator';
import {
  VideoPreview,
  type PreviewVideo,
} from '@/components/landing/video-preview';

export interface GeneratorPromptExample {
  prompt: string;
  title: string;
  video: PreviewVideo;
}

interface GeneratorGuideProps {
  delivery: LandingGeneratorProps['delivery'];
  showDelivery: boolean;
  examples: GeneratorPromptExample[];
  title: string;
  usePromptLabel: string;
  selectedLabel: string;
  playLabel: string;
  pauseLabel: string;
  capabilities: string[];
  currentPrompt: string | null;
  disabled: boolean;
  onSelect: (prompt: string) => void;
}

const CAPABILITY_ICONS = [Layers3, Video, Frame, Download];

/** Moving scene cards that fill the prompt, plus delivery guidance on demand. */
export function GeneratorGuide({
  delivery,
  showDelivery,
  examples,
  title,
  playLabel,
  pauseLabel,
  usePromptLabel,
  selectedLabel,
  capabilities,
  currentPrompt,
  disabled,
  onSelect,
}: GeneratorGuideProps) {
  const DeliveryIcon = delivery.registered
    ? FolderCheck
    : delivery.emailAvailable
      ? Mail
      : Download;

  return (
    <div className="sv-generator-guide mt-4 w-full max-w-[1040px] text-left">
      <section className="min-w-0" aria-label={title}>
        <h2 className="text-[13px] leading-snug text-white/70">{title}</h2>
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {examples.map((example) => {
            const selected = currentPrompt === example.prompt;
            return (
              <li
                key={example.prompt}
                className={cn(
                  'group relative aspect-video overflow-hidden rounded-lg ring-1 ring-white/10 transition-shadow hover:ring-[var(--sv-iris-bright)]/60',
                  selected && 'ring-2 ring-[var(--sv-iris-bright)]'
                )}
              >
                <VideoPreview
                  video={example.video}
                  alt={example.title}
                  playLabel={playLabel}
                  pauseLabel={pauseLabel}
                />
                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={selected}
                  aria-label={`${usePromptLabel}: ${example.prompt}`}
                  title={example.prompt}
                  onClick={() => onSelect(example.prompt)}
                  className="absolute inset-0 z-10 flex items-end bg-gradient-to-t from-black/80 via-black/10 to-transparent p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--sv-iris-bright)] focus-visible:ring-inset disabled:cursor-wait"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] leading-snug font-medium text-white">
                      {example.title}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1 text-xs text-white/80 group-hover:text-[var(--sv-iris-bright)]">
                      {selected && <Check size={12} aria-hidden />}
                      {selected ? selectedLabel : usePromptLabel}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {showDelivery && (
        <aside className="mt-4 rounded-xl border border-white/10 bg-white/[0.025] p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--sv-iris)]/10 text-[var(--sv-iris-bright)]">
              <DeliveryIcon size={20} strokeWidth={1.6} aria-hidden />
            </span>
            <h2 className="text-[17px] leading-snug font-medium tracking-[-0.01em] text-white/95">
              {delivery.title}
            </h2>
          </div>
          <p className="mt-3 max-w-[68ch] text-[13px] leading-[1.75] text-pretty text-white/65">
            {delivery.hint}
          </p>
          {!delivery.registered && delivery.emailAvailable && (
            <label className="mt-4 block text-xs leading-relaxed text-white/80">
              {delivery.emailLabel}
              <input
                type="email"
                autoComplete="email"
                maxLength={200}
                value={delivery.email}
                onChange={(event) => delivery.onEmailChange(event.target.value)}
                placeholder={delivery.emailPlaceholder}
                className="mt-2 h-11 w-full rounded-lg border border-white/20 bg-[var(--sv-night)] px-3 text-sm text-white outline-none placeholder:text-white/50 focus-visible:border-[var(--sv-iris-bright)] focus-visible:ring-2 focus-visible:ring-[var(--sv-iris-bright)]/40"
              />
            </label>
          )}
        </aside>
      )}

      <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 px-1 sm:flex sm:flex-wrap sm:justify-center sm:gap-x-7">
        {capabilities.map((capability, index) => {
          const Icon = CAPABILITY_ICONS[index] ?? Check;
          return (
            <li
              key={capability}
              className="flex items-center gap-2 text-[11.5px] leading-relaxed text-white/65"
            >
              <Icon
                size={14}
                strokeWidth={1.6}
                className="shrink-0 text-[var(--sv-iris-bright)]/80"
                aria-hidden
              />
              {capability}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
