import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/core/auth/client';
import { usePathname } from '@/core/i18n/navigation';
import { apiPost } from '@/lib/api-client';
import { createBehaviorQueue } from '@/lib/behavior-queue';
import { clarityEvent } from '@/lib/clarity';
import { getCookie } from '@/lib/cookie';
import {
  behaviorDetailSchema,
  type BehaviorDetail,
  type BehaviorKind,
  type OperationsBootstrap,
} from '@/lib/operations';

type RecordBehavior = (kind: BehaviorKind, detail?: BehaviorDetail) => void;

const OperationsContext = createContext<{
  data?: OperationsBootstrap;
  record: RecordBehavior;
  /** Send what is queued now, before leaving for another site. */
  flush: () => void;
}>({ record: () => {}, flush: () => {} });

const FLUSH_MS = 4000;

/** Localized pathname without query or hash, which may carry user input. */
const currentPath = () => window.location.pathname.slice(0, 190);

/** Scroll depth of the current page, 0-100. */
function scrollDepth() {
  const height = document.documentElement.scrollHeight;
  return Math.min(
    100,
    Math.max(
      0,
      Math.round(((window.scrollY + window.innerHeight) / height) * 100)
    )
  );
}

export function OperationsProvider({
  allowed,
  children,
}: {
  allowed: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { data: session, isPending: sessionPending } = useSession();
  const publicPage = !/^\/(admin|settings|api)(\/|$)/.test(pathname);
  const tracked = allowed && !/^\/(admin|api)(\/|$)/.test(pathname);
  const query = useQuery({
    queryKey: ['operations-bootstrap', session?.user.id ?? 'visitor', allowed],
    // Wait for the session: a second call right after the first one is rate
    // limited, and signed-in visitors would stop being recorded.
    enabled: tracked && !sessionPending,
    retry: 2,
    staleTime: 300000,
    refetchOnWindowFocus: false,
    queryFn: () =>
      apiPost<OperationsBootstrap>('/api/operations/bootstrap', {
        path: window.location.pathname.slice(0, 190),
        referrer: document.referrer.slice(0, 500),
        source:
          new URLSearchParams(window.location.search)
            .get('utm_source')
            ?.slice(0, 100) || decodeURIComponent(getCookie('utm_source')),
      }),
  });

  const [queue] = useState(() =>
    createBehaviorQueue({
      send: (events) =>
        apiPost('/api/operations/track', { events }, { keepalive: true }),
    })
  );
  const enabled = query.data?.enabled;
  const failed = query.isError;
  // Global Privacy Control is an explicit "don't track me".
  const optedOut =
    typeof navigator !== 'undefined' &&
    (navigator as Navigator & { globalPrivacyControl?: boolean })
      .globalPrivacyControl === true;
  useEffect(() => {
    queue.setState(
      !allowed || optedOut || failed || enabled === false
        ? 'off'
        : enabled
          ? 'ready'
          : 'waiting'
    );
  }, [queue, allowed, optedOut, failed, enabled]);

  const record = useCallback<RecordBehavior>(
    (kind, detail) => {
      if (!tracked) return;
      clarityEvent(kind);
      // Values that are not plain codes are dropped, never sent.
      const safe = behaviorDetailSchema.safeParse(detail ?? {});
      queue.push({
        kind,
        path: currentPath(),
        detail: safe.success ? safe.data : undefined,
      });
    },
    [queue, tracked]
  );
  const flush = queue.flush;

  // Captured while rendering: the page cleans this parameter up in an effect.
  const [checkoutOutcome] = useState(() =>
    typeof window === 'undefined'
      ? null
      : new URLSearchParams(window.location.search).get('checkout')
  );
  useEffect(() => {
    if (checkoutOutcome === 'returned') record('checkout_returned');
    if (checkoutOutcome === 'canceled') record('checkout_canceled');
    // Once per page load, not again when `record` changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkoutOutcome]);

  useEffect(() => {
    const timer = window.setInterval(flush, FLUSH_MS);
    return () => window.clearInterval(timer);
  }, [flush]);

  // One page view per path, then visible time, scroll depth and sections.
  useEffect(() => {
    if (!tracked) return;
    const path = currentPath();
    queue.push({ kind: 'page_view', path });

    let visibleSince = document.hidden ? 0 : Date.now();
    let active = 0;
    let depth = 0;
    const onScroll = () => {
      depth = Math.max(depth, scrollDepth());
    };
    const first = window.setTimeout(onScroll, 1000);
    const report = () => {
      if (visibleSince) active += Date.now() - visibleSince;
      visibleSince = 0;
      const seconds = Math.min(1800, Math.round(active / 1000));
      active = 0;
      if (seconds < 1) return;
      queue.push({ kind: 'page_leave', path, seconds, scroll: depth });
    };
    const onVisibility = () => {
      if (document.hidden) {
        report();
        flush();
      } else visibleSince = Date.now();
    };
    const onPageHide = () => {
      report();
      flush();
    };

    const seen = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.id;
          if (!entry.isIntersecting || seen.has(id)) continue;
          seen.add(id);
          record('section_viewed', { section: id });
        }
      },
      // A section counts once it crosses the middle of the screen.
      { rootMargin: '-50% 0px -50% 0px' }
    );
    const watch = window.setTimeout(() => {
      document
        .querySelectorAll('main section[id]')
        .forEach((section) => observer.observe(section));
    }, 500);

    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a[href]');
      if (!(link instanceof HTMLAnchorElement)) return;
      let url: URL;
      try {
        url = new URL(link.href, window.location.href);
      } catch {
        return;
      }
      if (!/^https?:$/.test(url.protocol)) return;
      const target =
        url.origin === window.location.origin ? url.pathname : url.hostname;
      record('link_clicked', { target: target.slice(0, 120) });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('click', onClick, true);
    return () => {
      report();
      window.clearTimeout(first);
      window.clearTimeout(watch);
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('click', onClick, true);
    };
  }, [pathname, tracked, queue, record, flush]);

  const value = useMemo(
    () => ({
      data: allowed && publicPage ? query.data : undefined,
      record,
      flush,
    }),
    [allowed, publicPage, query.data, record, flush]
  );
  return (
    <OperationsContext.Provider value={value}>
      {children}
    </OperationsContext.Provider>
  );
}
export function useOperations() {
  return useContext(OperationsContext);
}
