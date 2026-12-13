import { Download, FolderCheck, Mail } from 'lucide-react';

import type { LandingGeneratorProps } from '@/components/landing/generator';
import type { PreviewVideo } from '@/components/landing/video-preview';

export interface GeneratorPromptExample {
  prompt: string;
  title: string;
  video: PreviewVideo;
}

/** Where the finished piece goes, shown once there is something to generate. */
export function GeneratorGuide({
  delivery,
}: {
  delivery: LandingGeneratorProps['delivery'];
}) {
  const DeliveryIcon = delivery.registered
    ? FolderCheck
    : delivery.emailAvailable
      ? Mail
      : Download;

  return (
    <aside className="mt-4 w-full max-w-[820px] rounded-[28px] bg-white/10 p-5 text-left">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-[var(--sv-iris-bright)]">
          <DeliveryIcon size={20} strokeWidth={1.6} aria-hidden />
        </span>
        <h2 className="text-[17px] leading-snug font-medium tracking-[-0.01em] text-white/95">
          {delivery.title}
        </h2>
      </div>
      <p className="mt-3 max-w-[68ch] text-[13px] leading-[1.75] text-pretty text-white/85">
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
            className="mt-2 h-11 w-full rounded-full border border-white/40 bg-white/10 px-4 text-sm text-white outline-none placeholder:text-white/75 focus-visible:border-[var(--sv-iris-bright)] focus-visible:ring-2 focus-visible:ring-[var(--sv-iris-bright)]/40"
          />
        </label>
      )}
    </aside>
  );
}
