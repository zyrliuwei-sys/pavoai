import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';

export interface FooterColumn {
  title: string;
  links: { label: string; href: string }[];
}

export interface LandingFooterProps {
  badges?: ReactNode;
  cookieSettings?: { label: string; open: () => void };
  appName: string;
  logoSrc: string;
  tagline: string;
  description: string;
  columns: FooterColumn[];
  socials: { icon: LucideIcon; href: string; label: string }[];
  copyright: string;
  /** Who runs the site, shown under the copyright line. */
  notice?: string;
}

export function LandingFooter({
  cookieSettings,
  badges,
  appName,
  logoSrc,
  tagline,
  description,
  columns,
  socials,
  copyright,
  notice,
}: LandingFooterProps) {
  return (
    <footer className="rounded-t-[40px] bg-[var(--sv-night)] text-[var(--sv-night-foreground)]">
      <div className="mx-auto max-w-[1180px] px-5 pt-14 pb-8 sm:px-8 lg:pt-20">
        <p className="sv-display text-[clamp(2rem,1.2rem+4.4vw,5rem)] leading-[1.08] text-[var(--sv-iris-bright)]">
          {tagline}
        </p>
        <p className="mt-5 max-w-[60ch] text-[15px] leading-relaxed text-[var(--sv-night-muted)]">
          {description}
        </p>

        {badges}

        <div className="mt-12 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
          {columns.map((column) => (
            <div key={column.title}>
              <h2 className="text-[15px] font-semibold">{column.title}</h2>
              <ul className="mt-3">
                {column.links.map((link) => (
                  <li key={`${link.label}-${link.href}`}>
                    <Link
                      href={link.href}
                      className="inline-block py-1.5 text-[14px] text-[var(--sv-night-muted)] transition-colors hover:text-white"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-x-4 gap-y-4">
          <img
            src={logoSrc}
            alt={appName}
            width={36}
            height={36}
            className="size-9 rounded-[10px]"
          />
          <span className="text-[13px] text-[var(--sv-night-muted)]">
            {copyright}
          </span>
          {cookieSettings && (
            <button
              type="button"
              onClick={cookieSettings.open}
              className="min-h-10 text-[13px] text-[var(--sv-night-muted)] underline underline-offset-4 hover:text-white"
            >
              {cookieSettings.label}
            </button>
          )}
          <div className="ml-auto flex items-center gap-2 max-sm:ml-0">
            {socials.map((social) => {
              const Icon = social.icon;
              return (
                <a
                  key={social.href}
                  href={social.href}
                  aria-label={social.label}
                  className="flex size-10 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20"
                >
                  <Icon aria-hidden className="size-4" />
                </a>
              );
            })}
          </div>
        </div>
        {notice && (
          <p className="mt-5 max-w-[80ch] text-[13px] leading-relaxed text-[var(--sv-night-muted)]">
            {notice}
          </p>
        )}
      </div>
    </footer>
  );
}
