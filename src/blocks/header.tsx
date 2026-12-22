import { envConfigs } from '@/config';
import { EVO_MODELS } from '@/config/ai-pricing';
import { m } from '@/paraglide/messages.js';
import { useLimitedVideoModels } from '@/hooks/use-limited-video-models';
import { LandingNav } from '@/components/landing/nav';
import { LocaleToggle } from '@/components/locale-toggle';

/**
 * Site header — wraps the Pavo AI landing nav with i18n content.
 * Used by the homepage, /pricing and /blog routes.
 */
export function Header() {
  // Visitors in China are not offered Seedance, so they get no link to it.
  const limitedModels = useLimitedVideoModels();
  return (
    <LandingNav
      logoSrc={envConfigs.app_logo}
      appName={envConfigs.app_name}
      links={[
        { label: m['lp.nav.video'](), href: '/pavo-ai-video-generator' },
        ...(limitedModels
          ? []
          : [
              {
                label: EVO_MODELS['seedance-2-0'].label,
                href: '/seedance-2-0',
              },
            ]),
        { label: m['lp.nav.pricing'](), href: '/pricing' },
        { label: m['lp.nav.blog'](), href: '/blog' },
      ]}
      signInLabel={m['lp.nav.sign_in']()}
      signInHref="/sign-in"
      menuLabel={m['lp.nav.menu']()}
      localeSelector={<LocaleToggle label={m['lp.nav.language']()} />}
    />
  );
}
