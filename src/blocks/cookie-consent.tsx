import { useEffect, useState } from 'react';
import { useRouter } from '@tanstack/react-router';

import { usePathname } from '@/core/i18n/navigation';
import { clarityPage, startClarity, stopClarity } from '@/lib/clarity';
import {
  saveCookieConsent,
  subscribeCookieSettingsOpen,
  type CookieConsent as CookieConsentValue,
} from '@/lib/cookie-consent';
import { m } from '@/paraglide/messages.js';
import { useClarityPage, useCookieConsent } from '@/hooks/use-cookie-consent';
import { CookieConsentBanner } from '@/components/cookie-consent-banner';

/**
 * Cookie consent banner. Shown until the visitor accepts or rejects, and again
 * whenever something calls openCookieSettings() (the footer link does).
 * With the site-wide banner disabled, ask only for optional session replay.
 */
export function CookieConsent({
  initial,
  clarityEnabled,
  clarityOnly,
}: {
  initial: CookieConsentValue;
  clarityEnabled: boolean;
  clarityOnly: boolean;
}) {
  const consent = useCookieConsent(initial, clarityOnly);
  const pathname = usePathname();
  const router = useRouter();
  const eligible = useClarityPage(clarityEnabled);
  const [reopened, setReopened] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!clarityEnabled) return;
    // Stop before the router renders account details or a private URL.
    const unsubscribe = router.subscribe(
      'onBeforeNavigate',
      ({ toLocation }) => {
        if (!clarityPage(new URL(toLocation.href, location.origin)))
          stopClarity();
      }
    );
    return () => {
      unsubscribe();
      stopClarity();
    };
  }, [clarityEnabled, router]);

  useEffect(() => {
    if (eligible && consent === 'accepted') startClarity();
    else stopClarity(consent === 'rejected');
  }, [eligible, consent]);

  useEffect(
    () =>
      subscribeCookieSettingsOpen(() => {
        setDismissed(false);
        setReopened(true);
      }),
    []
  );

  // Admins run the site; they don't need the visitor-facing banner.
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
  if (
    isAdmin ||
    (clarityOnly && !eligible) ||
    dismissed ||
    (consent && !reopened)
  )
    return null;

  const choose = (value: 'accepted' | 'rejected') => {
    saveCookieConsent(value, clarityOnly);
    setReopened(false);
  };

  return (
    <CookieConsentBanner
      title={m['common.cookie_consent.title']()}
      description={
        clarityOnly
          ? m['common.clarity.description']()
          : [
              m['common.cookie_consent.description'](),
              clarityEnabled && m['common.clarity.description'](),
            ]
              .filter(Boolean)
              .join(' ')
      }
      acceptLabel={
        clarityOnly
          ? m['common.clarity.accept']()
          : m['common.cookie_consent.accept']()
      }
      rejectLabel={
        clarityOnly
          ? m['common.clarity.reject']()
          : m['common.cookie_consent.reject']()
      }
      closeLabel={m['common.cookie_consent.close']()}
      policyPrefix={m['common.cookie_consent.policy_prefix']()}
      policyLabel={m['common.cookie_consent.policy']()}
      policyHref="/privacy-policy"
      onAccept={() => choose('accepted')}
      onReject={() => choose('rejected')}
      onClose={() => {
        setDismissed(true);
        setReopened(false);
      }}
    />
  );
}
