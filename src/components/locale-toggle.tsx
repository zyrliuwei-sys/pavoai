import { Globe } from 'lucide-react';

import { usePathname } from '@/core/i18n/navigation';
import { localeNames } from '@/config/locale';
import { cn } from '@/lib/utils';
import {
  getLocale,
  locales,
  localizeHref,
  setLocale,
} from '@/paraglide/runtime.js';

/**
 * Always-visible language switch for the site nav. It names only the languages
 * the visitor can switch to, as real links to the same page, so crawlers and
 * no-JS visitors can use it.
 */
export function LocaleToggle({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  const current = getLocale();
  const pathname = usePathname();

  return (
    <div
      role="group"
      aria-label={label}
      className={cn('inline-flex shrink-0 items-center', className)}
    >
      {locales
        .filter((locale) => locale !== current)
        .map((locale) => (
          <a
            key={locale}
            href={localizeHref(pathname, { locale })}
            hrefLang={locale}
            lang={locale}
            onClick={(event) => {
              // New-tab clicks keep the plain link.
              if (event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              // Remembers the choice and reloads this page, query included.
              setLocale(locale);
            }}
            className="inline-flex h-10 items-center gap-2 rounded-full px-3.5 text-sm font-medium text-[var(--sv-soft)] transition-colors hover:bg-[var(--sv-ink)]/[0.06] hover:text-[var(--sv-ink)]"
          >
            <Globe size={16} strokeWidth={1.7} aria-hidden />
            {localeNames[locale] || locale}
          </a>
        ))}
    </div>
  );
}
