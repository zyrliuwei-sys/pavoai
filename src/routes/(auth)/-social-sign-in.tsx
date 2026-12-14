import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';

import { signIn } from '@/core/auth/client';
import { m } from '@/paraglide/messages.js';
import { localizeHref } from '@/paraglide/runtime.js';
import { useOperations } from '@/hooks/use-operations';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';

type SocialProvider = 'google' | 'github';

/** How long the provider's page may take to open before we say it is stuck. */
const REDIRECT_TIMEOUT_MS = 8000;

/** How long Google may take to answer the reachability check. */
const PROBE_TIMEOUT_MS = 5000;

/**
 * Whether the browser can connect to Google's sign-in host. Redirecting to a
 * blocked host strands the visitor on the browser's own error page.
 */
async function canReachGoogle() {
  try {
    await fetch('https://accounts.google.com/gsi/style', {
      mode: 'no-cors',
      credentials: 'omit',
      cache: 'no-store',
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    return true;
  } catch {
    return false;
  }
}

const PROVIDER_NAMES = { google: 'Google', github: 'GitHub' };

/**
 * Google / GitHub buttons for the sign-in and sign-up pages. A provider that is
 * blocked on the visitor's network never opens and never reports an error, so
 * the button shows progress and points to email when the redirect stalls.
 */
export function SocialSignIn({
  from,
  google,
  github,
  emailEnabled,
  callbackUrl,
  /** The visitor's country usually cannot reach Google. */
  googleBlocked,
}: {
  from: 'signin' | 'signup';
  google: boolean;
  github: boolean;
  emailEnabled: boolean;
  callbackUrl: string;
  googleBlocked: boolean;
}) {
  const operations = useOperations();
  const [pending, setPending] = useState<SocialProvider | null>(null);
  const [failed, setFailed] = useState<SocialProvider | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    // Coming back with the Back button restores the page mid-redirect.
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      window.clearTimeout(timer.current);
      setPending(null);
    };
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('pageshow', onPageShow);
      window.clearTimeout(timer.current);
    };
  }, []);

  async function start(provider: SocialProvider) {
    // An ad blocker can fail the check too, so a second try skips it.
    const probe = provider === 'google' && failed !== 'google';
    const fail = (reason: string) => {
      window.clearTimeout(timer.current);
      operations.record('auth_error', { method: provider, from, reason });
      setPending(null);
      setFailed(provider);
    };
    operations.record('auth_submitted', { method: provider, from });
    operations.flush();
    setFailed(null);
    setPending(provider);
    if (probe && !(await canReachGoogle())) return fail('unreachable');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => fail('redirect_timeout'),
      REDIRECT_TIMEOUT_MS
    );
    try {
      const result = await signIn.social({
        provider,
        callbackURL: localizeHref(callbackUrl),
      });
      if (result.error) fail(result.error.code || 'error');
    } catch {
      fail('network');
    }
  }

  const name = failed && PROVIDER_NAMES[failed];
  return (
    <Field>
      {google && (
        <Button
          variant="outline"
          type="button"
          disabled={!!pending}
          onClick={() => start('google')}
        >
          {pending === 'google' ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              className="size-4"
            >
              <path
                d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
                fill="currentColor"
              />
            </svg>
          )}
          {pending === 'google'
            ? m['common.sign.social_opening']({ provider: 'Google' })
            : m['common.sign.google_sign_in']()}
        </Button>
      )}
      {github && (
        <Button
          variant="outline"
          type="button"
          disabled={!!pending}
          onClick={() => start('github')}
        >
          {pending === 'github' ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              className="size-4"
            >
              <path
                d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
                fill="currentColor"
              />
            </svg>
          )}
          {pending === 'github'
            ? m['common.sign.social_opening']({ provider: 'GitHub' })
            : m['common.sign.github_sign_in']()}
        </Button>
      )}
      <div role="status">
        {name ? (
          <p className="text-destructive text-sm">
            {emailEnabled
              ? m['common.sign.social_failed_use_email']({ provider: name })
              : m['common.sign.social_failed']({ provider: name })}
          </p>
        ) : (
          googleBlocked &&
          google &&
          emailEnabled && (
            <p className="text-muted-foreground text-sm">
              {m['common.sign.google_blocked_hint']()}
            </p>
          )
        )}
      </div>
    </Field>
  );
}
