import { AudioLines, Download, SlidersHorizontal } from 'lucide-react';

import { envConfigs } from '@/config';
import {
  EVO_MODELS,
  evoCostCredits,
  evoDurationOptions,
} from '@/config/ai-pricing';
import { landingVideos } from '@/config/landing-media';
import {
  advertisedVideos,
  CREDIT_PACK_TIERS,
  pricingCatalog,
} from '@/config/pricing';
import { formatPrice } from '@/lib/pricing-display';
import { videoPacks } from '@/lib/video-packs';
import { m } from '@/paraglide/messages.js';
import { getLocale } from '@/paraglide/runtime.js';
import {
  useLimitedVideoModels,
  videoModelNames,
} from '@/hooks/use-limited-video-models';
import { LandingFaq } from '@/components/landing/faq';
import { ModelTables } from '@/components/landing/model-tables';
import {
  VideoGeneratorCTA,
  VideoGeneratorDetails,
} from '@/components/landing/video-generator-page';

import { Hero } from './hero';
import { VideoGeneratorContent } from './video-generator';

export const SEEDANCE_PATH = '/seedance-2-0';

const MODEL_ID = 'seedance-2-0';
const model = EVO_MODELS[MODEL_ID];
const packs = CREDIT_PACK_TIERS.map(
  (tier) => pricingCatalog[`${tier}_lifetime`]
);
const lowestPrice = formatPrice(packs[0].priceInCents, 'usd');

/** Every price in the page copy comes from the catalog. */
export function seedanceMetadata(locale = getLocale()) {
  const params = { appName: envConfigs.app_name, price: lowestPrice };
  return {
    name: m['seedance.hero.title']({}, { locale }),
    title: m['seedance.metadata.title'](params, { locale }),
    description: m['seedance.metadata.description'](params, { locale }),
  };
}

/** Shared by the visible FAQ and its structured data. */
export function seedanceFaqs(locale = getLocale()) {
  const o = { locale };
  return [
    { q: m['seedance.faq.q1']({}, o), a: m['seedance.faq.a1']({}, o) },
    {
      q: m['seedance.faq.q2']({}, o),
      a: m['seedance.faq.a2'](
        { price: lowestPrice, count: advertisedVideos(packs[0], MODEL_ID) },
        o
      ),
    },
    { q: m['seedance.faq.q3']({}, o), a: m['seedance.faq.a3']({}, o) },
    { q: m['seedance.faq.q4']({}, o), a: m['seedance.faq.a4']({}, o) },
    { q: m['seedance.faq.q5']({}, o), a: m['seedance.faq.a5']({}, o) },
    { q: m['seedance.faq.q6']({}, o), a: m['seedance.faq.a6']({}, o) },
    {
      q: m['seedance.faq.q7']({}, o),
      a: m['seedance.faq.a7']({ appName: envConfigs.app_name }, o),
    },
  ];
}

function priceRows() {
  return [false, true].flatMap((fast) =>
    model.qualities
      .filter((quality) => !fast || model.fastUpstreamCostMicros?.[quality])
      .flatMap((quality) =>
        evoDurationOptions(model).flatMap((duration) => {
          const [pack] = videoPacks(packs, {
            modelId: MODEL_ID,
            quality,
            aspect: '16:9',
            fast,
            duration,
          });
          if (!pack) return [];
          const label = fast
            ? m['seedance.pricing.row_fast']
            : m['seedance.pricing.row'];
          return [
            {
              cells: [
                label({ quality, duration }),
                evoCostCredits(model, quality, fast, duration).toLocaleString(
                  'en-US'
                ),
                formatPrice(pack.priceInCents, 'usd'),
                String(pack.videos),
              ],
            },
          ];
        })
      )
  );
}

function compareRows() {
  return Object.entries(EVO_MODELS)
    .filter(([, item]) => item.kind === 'video')
    .map(([id, item]) => ({
      current: id === MODEL_ID,
      cells: [
        item.label,
        item.defaultQuality,
        evoDurationOptions(item).join(' / '),
        String(advertisedVideos(packs[0], id)),
      ],
    }))
    .sort((a, b) => Number(b.current) - Number(a.current));
}

/**
 * The Seedance 2.0 page. Visitors in China are not offered this model, so they
 * see which ones they can use and the general generator content.
 */
export function Seedance() {
  const limitedModels = useLimitedVideoModels();
  const available = !limitedModels || limitedModels.includes(MODEL_ID);

  return (
    <>
      <Hero
        page={{
          name: m['seedance.name'](),
          headline: m['seedance.hero.title'](),
          emphasized: m['seedance.hero.emphasized'](),
          subtitle: available
            ? m['seedance.hero.description']({ price: lowestPrice })
            : m['seedance.hero.unavailable']({
                models: videoModelNames(limitedModels),
              }),
        }}
      />
      {available ? <SeedanceContent /> : <VideoGeneratorContent />}
    </>
  );
}

function SeedanceContent() {
  return (
    <>
      <VideoGeneratorDetails
        playLabel={m['lp.hero.play']()}
        pauseLabel={m['lp.hero.pause']()}
        overview={{
          title: m['seedance.overview.title'](),
          description: m['seedance.overview.description'](),
          video: landingVideos['user-supercar'],
          caption: m['seedance.overview.caption'](),
          features: [
            {
              icon: AudioLines,
              title: m['seedance.feature.sound.title'](),
              description: m['seedance.feature.sound.description'](),
            },
            {
              icon: SlidersHorizontal,
              title: m['seedance.feature.control.title'](),
              description: m['seedance.feature.control.description'](),
            },
            {
              icon: Download,
              title: m['seedance.feature.download.title'](),
              description: m['seedance.feature.download.description'](),
            },
          ],
          specs: [
            {
              label: m['seedance.spec.resolution'](),
              value: model.qualities.join(' · '),
            },
            {
              label: m['seedance.spec.duration'](),
              value: m['seedance.spec.duration_value']({
                durations: evoDurationOptions(model).join(' / '),
              }),
            },
            {
              label: m['seedance.spec.aspects'](),
              value: '16:9 · 9:16 · 1:1',
            },
          ],
        }}
        examples={{
          path: SEEDANCE_PATH,
          title: m['seedance.examples.title'](),
          description: m['seedance.examples.description'](),
          usePromptLabel: m['video_generator.examples.use_prompt'](),
          items: [
            {
              title: m['seedance.examples.gown.title'](),
              prompt: m['seedance.examples.gown.prompt'](),
              video: landingVideos['user-couture'],
            },
            {
              title: m['seedance.examples.lab.title'](),
              prompt: m['seedance.examples.lab.prompt'](),
              video: landingVideos['user-lab-tornado'],
            },
            {
              title: m['seedance.examples.pets.title'](),
              prompt: m['seedance.examples.pets.prompt'](),
              video: landingVideos['user-pet-dance'],
            },
          ],
        }}
        workflow={{
          title: m['seedance.workflow.title'](),
          steps: [
            {
              title: m['seedance.workflow.write.title'](),
              description: m['seedance.workflow.write.description'](),
            },
            {
              title: m['seedance.workflow.choose.title'](),
              description: m['seedance.workflow.choose.description'](),
            },
            {
              title: m['seedance.workflow.generate.title'](),
              description: m['seedance.workflow.generate.description'](),
            },
          ],
        }}
      />
      <ModelTables
        tables={[
          {
            title: m['seedance.pricing.title'](),
            description: m['seedance.pricing.description'](),
            columns: [
              m['seedance.pricing.setting'](),
              m['seedance.pricing.credits'](),
              m['seedance.pricing.pack'](),
              m['seedance.pricing.videos'](),
            ],
            rows: priceRows(),
          },
          {
            title: m['seedance.compare.title'](),
            description: m['seedance.compare.description'](),
            columns: [
              m['seedance.compare.model'](),
              m['seedance.compare.resolution'](),
              m['seedance.compare.lengths'](),
              m['seedance.compare.videos']({ price: lowestPrice }),
            ],
            rows: compareRows(),
          },
        ]}
      />
      <LandingFaq title={m['seedance.faq.title']()} items={seedanceFaqs()} />
      <VideoGeneratorCTA
        title={m['seedance.cta.title']()}
        description={m['seedance.cta.description']()}
        generateLabel={m['video_generator.cta.generate']()}
        pricingLabel={m['video_generator.cta.pricing']()}
        guideLabel={m['video_generator.cta.guide']()}
        worksLabel={m['video_generator.cta.works']()}
      />
    </>
  );
}
