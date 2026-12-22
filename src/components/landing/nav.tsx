import { useEffect, useState, type ReactNode } from 'react';
import { Menu, X } from 'lucide-react';

import { useSession } from '@/core/auth/client';
import { Link } from '@/core/i18n/navigation';
import { cn } from '@/lib/utils';
import { SiteUserMenu } from '@/components/site-user-menu';

export interface NavLink {
  label: string;
  href: string;
  badge?: boolean;
}

export interface LandingNavProps {
  logoSrc: string;
  appName: string;
  links: NavLink[];
  signInLabel: string;
  signInHref: string;
  menuLabel: string;
  localeSelector?: ReactNode;
  /** Optional primary CTA pill; omit when the page has its own entry point. */
  ctaLabel?: string;
  ctaHref?: string;
}

export function LandingNav({
  logoSrc,
  appName,
  links,
  signInLabel,
  signInHref,
  menuLabel,
  localeSelector,
  ctaLabel,
  ctaHref,
}: LandingNavProps) {
  const [open, setOpen] = useState(false);
  // Hide on scroll down, reveal on scroll up (not while the menu is open).
  const [hidden, setHidden] = useState(false);
  const { data: session } = useSession();
  const user = session?.user?.isAnonymous ? null : session?.user;

  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setHidden(y > lastY + 4 && y > 160);
      lastY = y;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={cn(
        'pointer-events-none fixed inset-x-0 top-0 z-50 px-3 pt-3 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]',
        hidden && !open && '-translate-y-[140%]'
      )}
    >
      <div className="pointer-events-auto mx-auto flex h-16 max-w-[1120px] items-center justify-between rounded-full bg-[var(--sv-card)]/[0.97] pr-3 pl-5 text-[var(--sv-ink)] shadow-[0_10px_30px_-14px_rgba(18,15,11,0.4)] backdrop-blur-md">
        {/* Brand */}
        <Link
          href="/"
          className="flex items-center gap-2.5"
          aria-label={appName}
        >
          <img
            src={logoSrc}
            alt=""
            width={28}
            height={28}
            className="h-8 w-8 rounded-[9px]"
          />
          <span className="sv-display text-[14px] [--sv-display-weight:450]">
            {appName}
          </span>
        </Link>

        {/* Desktop links */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-full px-3.5 py-2 text-sm font-medium text-[var(--sv-soft)] transition-colors hover:bg-[var(--sv-ink)]/[0.07] hover:text-[var(--sv-ink)]"
            >
              {link.label}
              {link.badge ? (
                <span
                  aria-hidden
                  className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-red-500"
                />
              ) : null}
            </Link>
          ))}
        </nav>

        {/* Desktop actions */}
        <div className="ml-auto flex items-center gap-3 lg:ml-0">
          {/* Stays in the bar on phones too, not buried in the menu. */}
          {localeSelector}
          <div className="hidden items-center gap-3 lg:flex">
            {user ? (
              <SiteUserMenu
                name={user.name || 'User'}
                email={user.email}
                image={user.image}
              />
            ) : (
              <Link
                href={signInHref}
                className="sv-press inline-flex h-10 items-center rounded-full bg-[var(--sv-ink)] px-5 text-sm font-medium text-[var(--sv-card)] transition-colors hover:bg-[var(--sv-ink)]/85"
              >
                {signInLabel}
              </Link>
            )}
            {ctaLabel && ctaHref ? (
              <Link
                href={ctaHref}
                className="sv-press inline-flex h-10 items-center rounded-full bg-[var(--sv-iris-strong)] px-4 text-[13.5px] font-semibold text-[var(--sv-cta-fg)] transition hover:bg-[var(--sv-iris-deep)]"
              >
                {ctaLabel}
              </Link>
            ) : null}
          </div>
        </div>

        {/* Mobile toggle */}
        <button
          type="button"
          aria-expanded={open}
          aria-label={menuLabel}
          onClick={() => setOpen((v) => !v)}
          className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--sv-ink)] transition-colors hover:bg-[var(--sv-ink)]/[0.07] lg:hidden"
        >
          {open ? (
            <X aria-hidden className="h-5 w-5" />
          ) : (
            <Menu aria-hidden className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* Mobile menu panel — grid-rows animation */}
      <div
        inert={!open}
        aria-hidden={!open}
        className={cn(
          'grid transition-[grid-template-rows] duration-300 ease-out lg:hidden',
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        )}
      >
        <div className="overflow-hidden">
          <div className="pointer-events-auto mx-auto mt-2 max-w-[1120px] rounded-[28px] bg-[var(--sv-card)] p-4 text-[var(--sv-ink)] ring-1 ring-[var(--sv-line)]">
            <nav className="flex flex-col gap-1" aria-label="Mobile">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-3.5 py-2.5 text-[15px] font-medium text-[var(--sv-soft)] transition-colors hover:bg-[var(--sv-ink)]/[0.07] hover:text-[var(--sv-ink)]"
                >
                  {link.label}
                  {link.badge ? (
                    <span
                      aria-hidden
                      className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-red-500"
                    />
                  ) : null}
                </Link>
              ))}
            </nav>
            <div className="mt-3 flex flex-col gap-2">
              {user ? (
                <SiteUserMenu
                  name={user.name || 'User'}
                  email={user.email}
                  image={user.image}
                />
              ) : (
                <Link
                  href={signInHref}
                  onClick={() => setOpen(false)}
                  className="sv-press flex h-11 items-center justify-center rounded-full bg-[var(--sv-ink)] text-[15px] font-medium text-[var(--sv-card)] transition-colors hover:bg-[var(--sv-ink)]/85"
                >
                  {signInLabel}
                </Link>
              )}
              {ctaLabel && ctaHref ? (
                <Link
                  href={ctaHref}
                  onClick={() => setOpen(false)}
                  className="sv-press inline-flex h-10 w-full items-center justify-center rounded-full bg-[var(--sv-iris-strong)] px-4 text-[13.5px] font-semibold text-[var(--sv-cta-fg)] transition hover:bg-[var(--sv-iris-deep)]"
                >
                  {ctaLabel}
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
