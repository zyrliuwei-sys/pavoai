import { Download, LetterText, SlidersHorizontal } from 'lucide-react';

import { landingVideos } from '@/config/landing-media';
import { m } from '@/paraglide/messages.js';
import { getLocale } from '@/paraglide/runtime.js';
import { LandingFaq } from '@/components/landing/faq';
import {
  VideoGeneratorCTA,
  VideoGeneratorDetails,
} from '@/components/landing/video-generator-page';

/** Shared by the visible FAQ and its structured data. */
export function videoGeneratorFaqs(locale = getLocale()) {
  return [
    {
      q: m['video_generator.faq.q1']({}, { locale }),
      a: m['video_generator.faq.a1']({}, { locale }),
    },
    {
      q: m['video_generator.faq.q2']({}, { locale }),
      a: m['video_generator.faq.a2']({}, { locale }),
    },
    {
      q: m['video_generator.faq.q3']({}, { locale }),
      a: m['video_generator.faq.a3']({}, { locale }),
    },
    {
      q: m['video_generator.faq.q4']({}, { locale }),
      a: m['video_generator.faq.a4']({}, { locale }),
    },
    {
      q: m['video_generator.faq.q5']({}, { locale }),
      a: m['video_generator.faq.a5']({}, { locale }),
    },
    {
      q: m['video_generator.faq.q6']({}, { locale }),
      a: m['video_generator.faq.a6']({}, { locale }),
    },
  ];
}

export function VideoGeneratorContent() {
  return (
    <>
      <VideoGeneratorDetails
        playLabel={m['lp.hero.play']()}
        pauseLabel={m['lp.hero.pause']()}
        overview={{
          label: m['video_generator.overview.label'](),
          title: m['video_generator.overview.title'](),
          description: m['video_generator.overview.description'](),
          video: landingVideos['user-sky-train'],
          caption: m['video_generator.overview.caption'](),
          features: [
            {
              icon: LetterText,
              title: m['video_generator.feature.prompt.title'](),
              description: m['video_generator.feature.prompt.description'](),
            },
            {
              icon: SlidersHorizontal,
              title: m['video_generator.feature.control.title'](),
              description: m['video_generator.feature.control.description'](),
            },
            {
              icon: Download,
              title: m['video_generator.feature.download.title'](),
              description: m['video_generator.feature.download.description'](),
            },
          ],
          specs: [
            {
              label: m['video_generator.spec.models.label'](),
              value: m['video_generator.spec.models.value'](),
            },
            {
              label: m['video_generator.spec.duration.label'](),
              value: m['video_generator.spec.duration.value'](),
            },
            {
              label: m['video_generator.spec.aspects.label'](),
              value: '16:9 · 9:16 · 1:1',
            },
          ],
        }}
        examples={{
          label: m['video_generator.examples.label'](),
          title: m['video_generator.examples.title'](),
          description: m['video_generator.examples.description'](),
          usePromptLabel: m['video_generator.examples.use_prompt'](),
          items: [
            {
              title: m['video_generator.examples.product.title'](),
              prompt: m['video_generator.examples.product.prompt'](),
              video: landingVideos['user-watch'],
            },
            {
              title: m['video_generator.examples.social.title'](),
              prompt: m['video_generator.examples.social.prompt'](),
              video: landingVideos['user-neon-drive'],
            },
            {
              title: m['video_generator.examples.story.title'](),
              prompt: m['video_generator.examples.story.prompt'](),
              video: landingVideos['user-dragon'],
            },
          ],
        }}
        workflow={{
          label: m['video_generator.workflow.label'](),
          title: m['video_generator.workflow.title'](),
          steps: [
            {
              title: m['video_generator.workflow.write.title'](),
              description: m['video_generator.workflow.write.description'](),
            },
            {
              title: m['video_generator.workflow.choose.title'](),
              description: m['video_generator.workflow.choose.description'](),
            },
            {
              title: m['video_generator.workflow.generate.title'](),
              description: m['video_generator.workflow.generate.description'](),
            },
          ],
        }}
      />
      <LandingFaq
        label={m['video_generator.faq.label']()}
        title={m['video_generator.faq.title']()}
        items={videoGeneratorFaqs()}
      />
      <VideoGeneratorCTA
        title={m['video_generator.cta.title']()}
        description={m['video_generator.cta.description']()}
        generateLabel={m['video_generator.cta.generate']()}
        pricingLabel={m['video_generator.cta.pricing']()}
        guideLabel={m['video_generator.cta.guide']()}
        worksLabel={m['video_generator.cta.works']()}
      />
    </>
  );
}
