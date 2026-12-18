import { useSyncExternalStore } from 'react';
import { useLocation } from '@tanstack/react-router';

import { clarityPage } from '@/lib/clarity';
import {
  readCookieConsent,
  subscribeCookieConsent,
  type CookieConsent,
} from '@/lib/cookie-consent';

const subscribe = () => () => {};

// The browser can signal GPC even when a proxy stripped the request header.
export function useClarityPage(enabled: boolean) {
  const href = useLocation({ select: (l) => l.href });
  return useSyncExternalStore(
    subscribe,
    () =>
      enabled &&
      !(navigator as Navigator & { globalPrivacyControl?: boolean })
        .globalPrivacyControl &&
      clarityPage(new URL(href, location.origin)),
    () => false
  );
}

// The visitor's cookie choice. `initial` is the value the server read from the
// request cookie, so SSR and hydration render the same thing.
export function useCookieConsent(
  initial: CookieConsent,
  clarityOnly = false
): CookieConsent {
  return useSyncExternalStore(
    subscribeCookieConsent,
    () => readCookieConsent(clarityOnly),
    () => initial
  );
}
