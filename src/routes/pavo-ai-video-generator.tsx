import { createFileRoute } from '@tanstack/react-router';

import { envConfigs } from '@/config';
import { publicPageHead } from '@/lib/seo';
import { m } from '@/paraglide/messages.js';
import { getLocale, localizeUrl } from '@/paraglide/runtime.js';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { Hero } from '@/blocks/hero';
import { SupportWidget } from '@/blocks/support-widget';
import {
  VideoGeneratorContent,
  videoGeneratorFaqs,
} from '@/blocks/video-generator';

const PATH = '/pavo-ai-video-generator';

export const Route = createFileRoute('/pavo-ai-video-generator')({
  loader: () => {
    const locale = getLocale();
    const appName = envConfigs.app_name;
    const title = m['video_generator.metadata.title']({ appName }, { locale });
    const description = m['video_generator.metadata.description'](
      { appName },
      { locale }
    );
    const url = localizeUrl(new URL(PATH, envConfigs.app_url), { locale }).href;
    const homeUrl = localizeUrl(new URL('/', envConfigs.app_url), {
      locale,
    }).href;
    const name = m['video_generator.hero.title']({ appName }, { locale });
    const jsonLd = JSON.stringify([
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        name,
        description,
        url,
        inLanguage: locale,
        isPartOf: { '@type': 'WebSite', name: appName, url: homeUrl },
        mainEntity: {
          '@type': 'WebApplication',
          name,
          url,
          description,
          operatingSystem: 'Web',
          applicationCategory: 'MultimediaApplication',
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: m['video_generator.home']({}, { locale }),
            item: homeUrl,
          },
          { '@type': 'ListItem', position: 2, name, item: url },
        ],
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        '@id': `${url}#faq`,
        inLanguage: locale,
        mainEntity: videoGeneratorFaqs(locale).map(({ q, a }) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a },
        })),
      },
    ]).replace(/</g, '\\u003c');

    return { title, description, locale, jsonLd };
  },
  head: ({ loaderData }) =>
    loaderData ? publicPageHead({ ...loaderData, path: PATH }) : {},
  component: VideoGeneratorPage,
});

function VideoGeneratorPage() {
  const { jsonLd } = Route.useLoaderData();

  return (
    <div className="flex min-h-screen flex-col bg-white text-zinc-950">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <Header />
      <main>
        <Hero videoOnly />
        <VideoGeneratorContent />
      </main>
      <Footer />
      <SupportWidget />
    </div>
  );
}
