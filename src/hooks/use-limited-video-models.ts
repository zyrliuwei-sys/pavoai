import { CHINA_VIDEO_MODELS, EVO_MODELS } from '@/config/ai-pricing';
import { getLocale } from '@/paraglide/runtime.js';

import { usePublicConfig } from './use-public-config';

/** The video models for this visitor when not all of them, opening one first. */
export function useLimitedVideoModels(): string[] | undefined {
  return usePublicConfig().data?.china_buyer === 'true'
    ? CHINA_VIDEO_MODELS
    : undefined;
}

export function videoModelNames(ids: string[]): string {
  return ids
    .map((id) => EVO_MODELS[id].label)
    .join(getLocale() === 'zh' ? '、' : ', ');
}

/** Opens the generator with this model selected. */
export function videoModelHref(id: string): string {
  return `/?mode=video&model=${id}#generator`;
}
