/**
 * Public, client-safe generation pricing. See docs/research/evolink-pricing.md
 * for the EvoLink rates and when they were verified.
 * USD micros avoid floating-point errors when rounding up to whole credits.
 */
export const AI_PRICE_MULTIPLIER = 8;
export const AI_CREDITS_PER_USD = 1000;
export const AI_VIDEO_DURATION_SECONDS = 5;

const EVO_ASPECTS = ['16:9', '9:16', '1:1', '4:3', '3:4', '3:2', '2:3', '21:9'];

export function generationCredits(upstreamCostMicros: number): number {
  if (!Number.isSafeInteger(upstreamCostMicros) || upstreamCostMicros <= 0) {
    throw new Error('Invalid upstream generation cost');
  }
  return Math.ceil(
    (upstreamCostMicros * AI_PRICE_MULTIPLIER * AI_CREDITS_PER_USD) / 1_000_000
  );
}

export function purchasedCredits(priceInCents: number): number {
  if (!Number.isSafeInteger(priceInCents) || priceInCents < 0) {
    throw new Error('Invalid purchase amount');
  }
  return (priceInCents * AI_CREDITS_PER_USD) / 100;
}

export interface EvoModel {
  label: string;
  kind: 'image' | 'video';
  model: string;
  fastModel?: string;
  fastPromptPriority?: boolean;
  qualities: string[];
  defaultQuality: string;
  /** Integer seconds offered by Pavo (within provider limits, standard and Fast). */
  videoDuration?:
    | { min: number; max: number; default: number }
    | { values: readonly number[]; default: number };
  /** Omit when every ratio in EVO_ASPECTS is accepted. */
  aspects?: readonly string[];
  /** Set only for models that bill sound separately. */
  generateAudio?: boolean;
  /** Upstream USD micros per image or per SECOND of video. */
  upstreamCostMicros: Record<string, number>;
  fastUpstreamCostMicros?: Record<string, number>;
}

/**
 * Only video models can be generated. The image entries stay so images made
 * before the feature was removed keep their names and can still finish.
 */
export const EVO_MODELS: Record<string, EvoModel> = {
  'nano-banana-2': {
    label: 'Nano Banana 2',
    kind: 'image',
    model: 'gemini-3.1-flash-image-preview',
    qualities: ['1K', '2K', '4K'],
    defaultQuality: '2K',
    upstreamCostMicros: { '1K': 63_000, '2K': 94_000, '4K': 141_000 },
  },
  'seedream-4': {
    label: 'Seedream 4',
    kind: 'image',
    model: 'doubao-seedream-4.0',
    fastPromptPriority: true,
    qualities: ['1K', '2K', '4K'],
    defaultQuality: '2K',
    upstreamCostMicros: { '1K': 22_500, '2K': 22_500, '4K': 22_500 },
  },
  'wan-2-7': {
    label: 'Wan 2.7',
    kind: 'video',
    model: 'wan2.7-text-to-video',
    qualities: ['720p', '1080p'],
    defaultQuality: '720p',
    videoDuration: { min: 5, max: 15, default: AI_VIDEO_DURATION_SECONDS },
    upstreamCostMicros: {
      '720p': 80_000,
      '1080p': 120_000,
    },
  },
  'seedance-2-0': {
    label: 'Seedance 2.0',
    kind: 'video',
    model: 'seedance-2.0-text-to-video',
    fastModel: 'seedance-2.0-fast-text-to-video',
    qualities: ['720p', '1080p'],
    defaultQuality: '720p',
    videoDuration: { min: 5, max: 15, default: AI_VIDEO_DURATION_SECONDS },
    upstreamCostMicros: {
      '720p': 199_000,
      '1080p': 497_000,
    },
    // The website's 25% Fast promotion ended on 2026-10-06. Use the
    // regular $0.161/s rate; Fast does not accept 1080p.
    fastUpstreamCostMicros: { '720p': 161_000 },
  },
  'grok-imagine-video-1-5-lite': {
    label: 'Grok 1.5 Lite',
    kind: 'video',
    model: 'grok-imagine-video-1.5-lite',
    qualities: ['480p', '720p', '1080p'],
    defaultQuality: '720p',
    videoDuration: { min: 5, max: 15, default: AI_VIDEO_DURATION_SECONDS },
    aspects: ['16:9', '9:16', '1:1', '4:3', '3:4', '3:2', '2:3'],
    upstreamCostMicros: { '480p': 14_000, '720p': 21_000, '1080p': 98_000 },
  },
  'minimax-h3-max-turbo': {
    label: 'MiniMax H3',
    kind: 'video',
    model: 'minimax-h3-max-turbo-text-to-video',
    qualities: ['480p', '768p'],
    defaultQuality: '768p',
    videoDuration: { min: 5, max: 15, default: AI_VIDEO_DURATION_SECONDS },
    aspects: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    upstreamCostMicros: { '480p': 23_750, '768p': 38_000 },
  },
  'veo-3-1-lite': {
    label: 'Veo 3.1 Lite',
    kind: 'video',
    model: 'veo-3.1-lite-generate-preview',
    qualities: ['720p'],
    defaultQuality: '720p',
    // The provider also takes 4s; Pavo offers no clip under five seconds.
    videoDuration: { values: [6, 8], default: 6 },
    aspects: ['16:9', '9:16'],
    // Sound costs more per second; the rate below is the silent one.
    generateAudio: false,
    upstreamCostMicros: { '720p': 28_500 },
  },
};

/** Undefined uses the model default (five seconds for older clients/drafts).
 * Explicit invalid values must fail before any charge or provider request. */
export function evoDuration(
  model: EvoModel,
  duration?: unknown
): number | undefined {
  if (model.kind !== 'video') return undefined;
  const range = model.videoDuration;
  if (!range) throw new Error('Video duration is not configured');
  if (duration === undefined) return range.default;
  if ('values' in range) {
    if (typeof duration !== 'number' || !range.values.includes(duration))
      throw new Error(
        `Video duration must be one of: ${range.values.join(', ')} seconds`
      );
    return duration;
  }
  if (
    typeof duration !== 'number' ||
    !Number.isSafeInteger(duration) ||
    duration < range.min ||
    duration > range.max
  )
    throw new Error(
      `Video duration must be a whole number from ${range.min} to ${range.max} seconds`
    );
  return duration;
}

export function evoDurationOptions(model: EvoModel): readonly number[] {
  const range = model.videoDuration;
  if (model.kind !== 'video' || !range) return [];
  if ('values' in range) return range.values;
  return Array.from(
    { length: range.max - range.min + 1 },
    (_, i) => range.min + i
  );
}

/**
 * The cheapest five-second 720p clip. Every "up to N videos" on the site uses
 * it, so the hero and the price cards always promise the same number.
 */
export function lowestVideoOffer() {
  const quality = '720p';
  const duration = AI_VIDEO_DURATION_SECONDS;
  const offers = Object.values(EVO_MODELS)
    .filter(
      (model) =>
        model.kind === 'video' &&
        model.qualities.includes(quality) &&
        evoDurationOptions(model).includes(duration)
    )
    .map((model) => ({
      label: model.label,
      quality,
      duration,
      credits: evoCostCredits(model, quality, false, duration),
    }));
  return offers.reduce((a, b) => (b.credits < a.credits ? b : a));
}

/** Fall back to a supported landscape format when switching models. */
export function evoAspect(model: EvoModel, aspect: string): string {
  const supported = model.aspects ?? EVO_ASPECTS;
  return supported.includes(aspect) ? aspect : '16:9';
}

/** Toolbar chips use lowercase ids; upstream image resolutions use uppercase. */
export function evoQuality(model: EvoModel, quality: string): string {
  return (
    model.qualities.find(
      (value) => value.toLowerCase() === quality.toLowerCase()
    ) ?? model.defaultQuality
  );
}

export function evoUsesFastModel(
  model: EvoModel,
  quality: string,
  fast = false
): boolean {
  return !!(fast && model.fastModel && model.fastUpstreamCostMicros?.[quality]);
}

/** Same quality and Fast resolution for the displayed price and server charge. */
export function evoCostCredits(
  model: EvoModel,
  quality: string,
  fast = false,
  duration?: number
): number {
  const resolvedQuality = evoQuality(model, quality);
  const costs = evoUsesFastModel(model, resolvedQuality, fast)
    ? model.fastUpstreamCostMicros!
    : model.upstreamCostMicros;
  return generationCredits(
    costs[resolvedQuality] * (evoDuration(model, duration) ?? 1)
  );
}
