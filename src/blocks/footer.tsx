import { useLoaderData } from '@tanstack/react-router';
import { Github, Twitter, Youtube } from 'lucide-react';

import { envConfigs } from '@/config';
import { EVO_MODELS } from '@/config/ai-pricing';
import { openCookieSettings } from '@/lib/cookie-consent';
import { m } from '@/paraglide/messages.js';
import { useClarityPage } from '@/hooks/use-cookie-consent';
import {
  useLimitedVideoModels,
  videoModelHref,
} from '@/hooks/use-limited-video-models';
import { FooterBadgeList } from '@/components/footer-badge-list';
import { LandingFooter } from '@/components/landing/footer';

/**
 * Site footer — wraps the Pavo AI landing footer with i18n content.
 * Used by the homepage, /pricing and /blog routes.
 */
export function Footer() {
  const models = useLimitedVideoModels();
  const year = new Date().getFullYear();
  const analytics = useLoaderData({ from: '__root__' });
  const clarityPage = useClarityPage(!!analytics?.clarityEnabled);

  const legal = [
    { label: m['lp.footer.l51'](), href: '/privacy-policy' },
    { label: m['lp.footer.l52'](), href: '/terms-of-service' },
  ];

  return (
    <LandingFooter
      cookieSettings={
        clarityPage || analytics?.cookieConsentEnabled
          ? {
              label: m['common.cookie_consent.title'](),
              open: openCookieSettings,
            }
          : undefined
      }
      badges={<FooterBadgeList className="mt-10" />}
      appName={envConfigs.app_name}
      logoSrc={envConfigs.app_logo}
      tagline={m['lp.footer.tagline']()}
      description={m['lp.footer.desc']()}
      columns={[
        {
          title: m['lp.footer.col1'](),
          links: [
            { label: m['lp.footer.l11'](), href: '/pavo-ai-video-generator' },
            ...(models
              ? models.map((id) => ({
                  label: EVO_MODELS[id].label,
                  href: videoModelHref(id),
                }))
              : [
                  {
                    label: m['lp.footer.model_seedance'](),
                    href: '/seedance-2-0',
                  },
                  {
                    label: m['lp.footer.l12'](),
                    href: '/?mode=video&preset=standard#generator',
                  },
                  {
                    label: m['lp.footer.l13'](),
                    href: '/?mode=video&preset=economy#generator',
                  },
                ]),
            { label: m['lp.footer.l14'](), href: '/settings/works' },
          ],
        },
        {
          title: m['lp.footer.col3'](),
          links: [
            { label: m['lp.footer.l31'](), href: '/blog' },
            {
              label: m['lp.footer.l32'](),
              href: '/blog/how-to-write-cinematic-video-prompts',
            },
            { label: m['lp.footer.l33'](), href: '/#whats-new' },
            { label: m['lp.footer.l34'](), href: '/changelog' },
          ],
        },
        {
          title: m['lp.footer.col4'](),
          links: [
            { label: m['lp.footer.l41'](), href: '/pricing' },
            { label: m['lp.footer.l42'](), href: '/about' },
            { label: m['lp.footer.l43'](), href: '/contact' },
            { label: m['lp.footer.l44'](), href: '/careers' },
          ],
        },
        { title: m['lp.footer.col5'](), links: legal },
      ]}
      socials={[
        { icon: Twitter, href: 'https://x.com', label: 'X' },
        { icon: Youtube, href: 'https://youtube.com', label: 'YouTube' },
        { icon: Github, href: 'https://github.com', label: 'GitHub' },
      ]}
      copyright={`© ${year} ${m['lp.footer.copyright']()}`}
      notice={m['lp.footer.independent']()}
    />
  );
}
