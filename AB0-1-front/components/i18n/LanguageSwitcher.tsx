'use client';

import { Globe } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { localeSwitchDestination, localeFromPath, internationalHome } from '@/lib/i18n/routes';
import { LOCALES, LOCALE_LABELS, LOCALE_SHORT_LABELS, resolveLocale } from '@/lib/i18n/navigation';
import { useLocale } from './LocaleProvider';
import { cn } from '@/lib/utils';

export default function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { enabled, locale, setLocale, messages, availableLocales } = useLocale();
  const pathname = usePathname();
  const routeLocale = localeFromPath(pathname);
  const preview = process.env.NEXT_PUBLIC_I18N_ROUTES_PREVIEW === 'true';
  const detail = !!routeLocale && !!pathname && pathname.slice(internationalHome(routeLocale).length).split('/').filter(Boolean).length === 2;
  if (!enabled) return null;

  return (
    <label data-testid="language-switcher-shell" className={cn(
      "relative inline-flex h-11 shrink-0 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-brand-blue focus-within:ring-2 focus-within:ring-brand-blue dark:border-slate-700 dark:bg-slate-900 dark:text-blue-300",
      compact ? "min-w-11" : "min-w-11 h-9",
    )}>
      <Globe className="h-4 w-4" aria-hidden="true" />
      <span aria-hidden="true" className={compact ? "hidden sm:inline" : undefined}>{LOCALE_SHORT_LABELS[locale]}</span>
      <select
        aria-label={messages.language}
        title={messages.language}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        value={locale}
        onChange={(event) => {
          const next = resolveLocale(event.target.value);
          if (next === locale) return;
          const destination = localeSwitchDestination(pathname, next, preview || !!routeLocale, availableLocales);
          if (detail && !destination) return;
          setLocale(next);
          if (destination && destination !== pathname) window.location.assign(destination);
        }}
        data-testid="language-switcher"
      >
        {LOCALES.map((item) => (
          <option key={item} value={item} lang={item} disabled={detail && item !== locale && item !== 'pt-BR' && !availableLocales.includes(item)}>{LOCALE_LABELS[item]}</option>
        ))}
      </select>
    </label>
  );
}
