import { createFileRoute } from '@tanstack/react-router';

import { envConfigs } from '@/config';
import { publicPageHead } from '@/lib/seo';
import { m } from '@/paraglide/messages.js';
import { getLocale, localizeUrl } from '@/paraglide/runtime.js';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import {
  Seedance,
  SEEDANCE_PATH,
  seedanceFaqs,
  seedanceMetadata,
} from '@/blocks/seedance';
import { SupportWidget } from '@/blocks/support-widget';

export const Route = createFileRoute('/seedance-2-0')({
  loader: () => {
    const locale = getLocale();
    const appName = envConfigs.app_name;
    const { name, title, description } = seedanceMetadata(locale);
    const url = localizeUrl(new URL(SEEDANCE_PATH, envConfigs.app_url), {
      locale,
    }).href;
    const homeUrl = localizeUrl(new URL('/', envConfigs.app_url), {
      locale,
    }).href;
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
        mainEntity: seedanceFaqs(locale).map(({ q, a }) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a },
        })),
      },
    ]).replace(/</g, '\\u003c');

    return { title, description, locale, jsonLd };
  },
  head: ({ loaderData }) =>
    loaderData ? publicPageHead({ ...loaderData, path: SEEDANCE_PATH }) : {},
  component: SeedancePage,
});

function SeedancePage() {
  const { jsonLd } = Route.useLoaderData();

  return (
    <div className="sv-paper flex min-h-screen flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <Header />
      <main>
        <Seedance />
      </main>
      <Footer />
      <SupportWidget />
    </div>
  );
}
