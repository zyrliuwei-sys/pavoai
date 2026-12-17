/**
 * Public, client-safe generation pricing. See docs/research/evolink-pricing.md
 * for the EvoLink rates and when they were verified.
 * USD micros avoid floating-point errors when rounding up to whole credits.
 */
export const AI_PRICE_MULTIPLIER = 8;
export const AI_CREDITS_PER_USD = 1000;
export const AI_VIDEO_DURATION_SECONDS = 8;

/** The three lengths on offer. The others were sold until 2026-12-13 and stay
 * valid so a checkout started before then still gets the clip it was quoted. */
const VIDEO_DURATION = {
  options: [AI_VIDEO_DURATION_SECONDS, 10, 15],
  legacy: [5, 6, 7, 9, 11, 12, 13, 14],
};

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
  /** Seconds on offer, default first, and older lengths still accepted. */
  videoDuration?: { options: readonly number[]; legacy: readonly number[] };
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
    videoDuration: VIDEO_DURATION,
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
    videoDuration: VIDEO_DURATION,
    upstreamCostMicros: {
      '720p': 199_000,
      '1080p': 497_000,
    },
    // EvoLink charged a promotional $0.121/s on 2026-12-13, with no end date.
    // Keep the regular $0.161/s rate; Fast does not accept 1080p.
    fastUpstreamCostMicros: { '720p': 161_000 },
  },
  'grok-imagine-video-1-5-lite': {
    label: 'Grok 1.5 Lite',
    kind: 'video',
    model: 'grok-imagine-video-1.5-lite',
    qualities: ['480p', '720p', '1080p'],
    defaultQuality: '720p',
    videoDuration: VIDEO_DURATION,
    aspects: ['16:9', '9:16', '1:1', '4:3', '3:4', '3:2', '2:3'],
    upstreamCostMicros: { '480p': 14_000, '720p': 21_000, '1080p': 98_000 },
  },
  'minimax-h3-max-turbo': {
    label: 'MiniMax H3',
    kind: 'video',
    model: 'minimax-h3-max-turbo-text-to-video',
    qualities: ['480p', '768p'],
    defaultQuality: '768p',
    videoDuration: VIDEO_DURATION,
    aspects: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    upstreamCostMicros: { '480p': 23_750, '768p': 38_000 },
  },
  'veo-3-1-lite': {
    label: 'Veo 3.1 Lite',
    kind: 'video',
    model: 'veo-3.1-lite-generate-preview',
    qualities: ['720p'],
    defaultQuality: '720p',
    // The provider stops at eight seconds.
    videoDuration: { options: [8], legacy: [6] },
    aspects: ['16:9', '9:16'],
    // Sound costs more per second; the rate below is the silent one.
    generateAudio: false,
    upstreamCostMicros: { '720p': 28_500 },
  },
};

/** Undefined uses the model default. Explicit invalid values must fail before
 * any charge or provider request. */
export function evoDuration(
  model: EvoModel,
  duration?: unknown
): number | undefined {
  if (model.kind !== 'video') return undefined;
  const range = model.videoDuration;
  if (!range) throw new Error('Video duration is not configured');
  if (duration === undefined) return range.options[0];
  if (
    typeof duration !== 'number' ||
    !(range.options.includes(duration) || range.legacy.includes(duration))
  )
    throw new Error(
      `Video duration must be one of: ${range.options.join(', ')} seconds`
    );
  return duration;
}

export function evoDurationOptions(model: EvoModel): readonly number[] {
  return (model.kind === 'video' && model.videoDuration?.options) || [];
}

/** The model the generator opens on. */
export const DEFAULT_VIDEO_MODEL = 'seedance-2-0';

/** The low-cost model the paywall suggests. */
export const BUDGET_VIDEO_MODEL = 'grok-imagine-video-1-5-lite';

/**
 * The models offered to visitors in China, the opening one first: only the
 * low-cost ones, so the smallest pack makes several clips. Seedance and Wan
 * still run if asked for, e.g. in a checkout started before this list.
 */
export const CHINA_VIDEO_MODELS = [
  BUDGET_VIDEO_MODEL,
  'veo-3-1-lite',
  'minimax-h3-max-turbo',
];

/**
 * The shortest 720p clip with the opening model: what a new buyer gets without
 * changing a setting. Every video count on the site divides by it, so a pack
 * never promises more clips than the generator delivers as it opens.
 */
export function defaultVideoOffer(modelId = DEFAULT_VIDEO_MODEL) {
  const model = EVO_MODELS[modelId];
  const quality = model.defaultQuality;
  const duration = AI_VIDEO_DURATION_SECONDS;
  return {
    label: model.label,
    quality,
    duration,
    credits: evoCostCredits(model, quality, false, duration),
  };
}

/**
 * The same clip on the budget model, keeping the length and, where offered,
 * the resolution. Null when that would not be cheaper.
 */
export function budgetVideoOption(clip: {
  modelId: string;
  quality: string;
  fast: boolean;
  duration?: number;
}) {
  const current = EVO_MODELS[clip.modelId];
  if (current?.kind !== 'video' || clip.modelId === BUDGET_VIDEO_MODEL)
    return null;
  const model = EVO_MODELS[BUDGET_VIDEO_MODEL];
  const quality = evoQuality(model, clip.quality);
  const duration = evoDuration(model, clip.duration);
  const credits = evoCostCredits(model, quality, false, duration);
  if (
    credits >= evoCostCredits(current, clip.quality, clip.fast, clip.duration)
  )
    return null;
  return {
    modelId: BUDGET_VIDEO_MODEL,
    label: model.label,
    quality,
    duration,
    credits,
  };
}

/** The catalog id of an upstream model name, including Fast variants. */
export function videoModelId(upstreamModel: string): string | undefined {
  return Object.keys(EVO_MODELS).find(
    (id) =>
      EVO_MODELS[id].kind === 'video' &&
      (EVO_MODELS[id].model === upstreamModel ||
        EVO_MODELS[id].fastModel === upstreamModel)
  );
}

/**
 * A fallback may cost up to this many times the credits charged. Prices are
 * eight times upstream cost, so even the dearest fallback keeps most of it.
 */
const FALLBACK_COST_LIMIT = 2;

export interface VideoClip {
  modelId: string;
  quality: string;
  aspect: string;
  duration?: number;
  fast: boolean;
}

/**
 * Other models that can make the same clip when the paid one fails: same
 * length and frame, the same resolution where offered. The closest model the
 * charge covers comes first, then slightly dearer ones, cheapest first.
 */
export function fallbackVideoClips(
  clip: VideoClip,
  chargedCredits: number,
  tried: readonly string[]
): VideoClip[] {
  const options: { clip: VideoClip; credits: number }[] = [];
  for (const [modelId, model] of Object.entries(EVO_MODELS)) {
    if (model.kind !== 'video' || tried.includes(modelId)) continue;
    let duration: number | undefined;
    try {
      duration = evoDuration(model, clip.duration);
    } catch {
      continue;
    }
    if (evoAspect(model, clip.aspect) !== clip.aspect) continue;
    const quality = evoQuality(model, clip.quality);
    const credits = evoCostCredits(model, quality, false, duration);
    if (credits > chargedCredits * FALLBACK_COST_LIMIT) continue;
    options.push({
      clip: { modelId, quality, aspect: clip.aspect, duration, fast: false },
      credits,
    });
  }
  const covered = (credits: number) => credits <= chargedCredits;
  return options
    .sort((a, b) =>
      covered(a.credits) !== covered(b.credits)
        ? Number(covered(b.credits)) - Number(covered(a.credits))
        : covered(a.credits)
          ? b.credits - a.credits
          : a.credits - b.credits
    )
    .map((option) => option.clip);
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
