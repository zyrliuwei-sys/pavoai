import type { BehaviorKind } from '@/lib/operations';

// Fixed to the verified Pavo AI project. Never load a script URL from settings.
export const CLARITY_ORIGIN = 'https://pavoai.net';
const TAG = 'https://www.clarity.ms/tag/zuvd5wr56j';
const events = new Set<BehaviorKind>([
  'generate_clicked',
  'paywall_viewed',
  'paywall_sample_played',
  'paywall_sample_switched',
  'paywall_closed',
  'plan_selected',
  'provider_selected',
  'checkout_attempted',
  'checkout_redirected',
  'checkout_error',
  'checkout_canceled',
  'checkout_returned',
]);

/** Allow public content only. Clarity can see the URL, including query and hash. */
export function clarityPage(url: URL) {
  if (url.origin !== CLARITY_ORIGIN) return false;
  const path = url.pathname.replace(/^\/zh(?=\/|$)/, '').replace(/\/$/, '');
  if (
    !/^(?:\/(?:pavo-ai-video-generator|seedance-2-0|pricing|about|careers|changelog|contact|privacy-policy|terms-of-service|blog(?:\/[a-z0-9-]+)?))?$/.test(
      path
    )
  )
    return false;
  for (const [key, value] of url.searchParams) {
    if (
      !/^(?:mode|model|preset|utm_(?:source|medium|campaign|content|term)|ref|gclid|fbclid)$/.test(
        key
      ) ||
      !/^[a-zA-Z0-9_.-]{1,120}$/.test(value)
    )
      return false;
  }
  return !url.hash || /^#[a-z][a-z0-9-]{0,64}$/i.test(url.hash);
}

type Clarity = ((...args: unknown[]) => void) & { q?: unknown[][] };
type ClarityWindow = Window & { clarity?: Clarity };
let running = false;

export function startClarity() {
  if (
    running ||
    !clarityPage(new URL(location.href)) ||
    document.querySelector('[data-private-media]')
  )
    return;
  const w = window as ClarityWindow;
  try {
    if (!w.clarity) {
      const queue: Clarity = (...args) => (queue.q ??= []).push(args);
      w.clarity = queue;
      const script = document.createElement('script');
      script.async = true;
      script.src = TAG;
      script.referrerPolicy = 'no-referrer';
      script.onerror = () => {
        if (w.clarity === queue) {
          delete w.clarity;
          running = false;
          script.remove();
        }
      };
      document.head.appendChild(script);
    } else {
      // After stop(), the SDK queues commands until start() is called again.
      w.clarity('start');
    }
    w.clarity('consentv2', {
      ad_Storage: 'denied',
      analytics_Storage: 'granted',
    });
    running = true;
  } catch {
    // Blocked analytics must not interrupt navigation or checkout.
  }
}

export function stopClarity(withdraw = false) {
  const w = window as ClarityWindow;
  if (!running && !withdraw) return;
  try {
    if (withdraw)
      w.clarity?.('consentv2', {
        ad_Storage: 'denied',
        analytics_Storage: 'denied',
      });
    if (running) w.clarity?.('stop');
  } catch {
    // An extension may have disabled the SDK.
  } finally {
    running = false;
  }
}

/** Only predefined event names. No form data, order details, or identifiers. */
export function clarityEvent(kind: BehaviorKind) {
  if (!running) return;
  // Stop before the result, prompt, or private download links enter the DOM.
  if (kind === 'generation_started') return stopClarity();
  if (!events.has(kind)) return;
  try {
    (window as ClarityWindow).clarity?.('event', kind);
  } catch {
    // Telemetry is optional.
  }
}
