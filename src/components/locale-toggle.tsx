import { usePathname } from '@/core/i18n/navigation';
import { localeNames } from '@/config/locale';
import { cn } from '@/lib/utils';
import {
  getLocale,
  locales,
  localizeHref,
  setLocale,
} from '@/paraglide/runtime.js';

const SHORT_NAMES: Record<string, string> = { en: 'EN' };

/**
 * Always-visible language switch for the site nav. Each option is a real link
 * to the same page in that language, so crawlers and no-JS visitors can use it.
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
      className={cn(
        'inline-flex shrink-0 items-center rounded-full bg-[var(--sv-ink)]/[0.07] p-1',
        className
      )}
    >
      {locales.map((locale) => (
        <a
          key={locale}
          href={localizeHref(pathname, { locale })}
          hrefLang={locale}
          lang={locale}
          title={localeNames[locale] || locale}
          aria-current={locale === current ? 'true' : undefined}
          onClick={(event) => {
            // New-tab clicks keep the plain link.
            if (event.metaKey || event.ctrlKey || event.shiftKey) return;
            event.preventDefault();
            // Remembers the choice and reloads this page, query included.
            if (locale !== current) setLocale(locale);
          }}
          className={cn(
            'inline-flex h-8 min-w-10 items-center justify-center rounded-full px-2.5 text-[13px] font-medium transition-colors',
            locale === current
              ? 'bg-[var(--sv-ink)] text-[var(--sv-card)]'
              : 'text-[var(--sv-soft)] hover:text-[var(--sv-ink)]'
          )}
        >
          {SHORT_NAMES[locale] || localeNames[locale] || locale}
        </a>
      ))}
    </div>
  );
}
