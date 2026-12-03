'use client';

import { Check, ChevronDown, Globe } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { localeSwitchDestination, localeFromPath, internationalHome } from '@/lib/i18n/routes';
import { LOCALE_LABELS, LOCALE_SHORT_LABELS, resolveLocale, type Locale } from '@/lib/i18n/navigation';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useLocale } from './LocaleProvider';
import LocaleFlag from './LocaleFlag';
import { cn } from '@/lib/utils';
import styles from './LanguageSwitcher.module.css';

// Região exibida abaixo do nome nativo, para diferenciar pt-BR de pt-PT com rótulos regionais.
const LOCALE_REGIONS: Record<Locale, string> = {
  'pt-BR': 'Brasil',
  en: 'United States',
  es: 'Latinoamérica · España',
  'pt-PT': 'Portugal',
  'zh-CN': '中国大陆',
};

const DISPLAY_LOCALES: readonly Locale[] = ['pt-BR', 'zh-CN', 'en', 'es', 'pt-PT'];

export default function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { enabled, locale, setLocale, messages, availableLocales } = useLocale();
  const pathname = usePathname();
  const routeLocale = localeFromPath(pathname);
  const preview = process.env.NEXT_PUBLIC_I18N_ROUTES_PREVIEW === 'true';
  const detail = !!routeLocale && !!pathname && pathname.slice(internationalHome(routeLocale).length).split('/').filter(Boolean).length === 2;
  if (!enabled) return null;

  const isUnavailable = (item: Locale) =>
    detail && item !== locale && item !== 'pt-BR' && !availableLocales.includes(item);

  const choose = (value: string) => {
    const next = resolveLocale(value);
    if (next === locale || isUnavailable(next)) return;
    const destination = localeSwitchDestination(pathname, next, preview || !!routeLocale, availableLocales);
    if (detail && !destination) return;
    setLocale(next);
    if (destination && destination !== pathname) window.location.assign(destination);
  };

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        data-testid="language-switcher"
        aria-label={`${messages.language}: ${LOCALE_LABELS[locale]}`}
        title={messages.language}
        className={cn(
          'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue data-[state=open]:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800',
          compact ? 'h-11 min-w-11' : 'h-9 min-w-11',
          styles.trigger,
        )}
      >
        <svg
          className="h-4 w-4 shrink-0 text-brand-blue dark:text-blue-300"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          focusable="false"
          data-testid="language-globe"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M2 12h20" />
          <path className={cn(styles.meridian, styles.trailing)} d="M12 2a10 10 0 0 1 0 20" />
          <path className={cn(styles.meridian, styles.leading)} d="M12 2a10 10 0 0 1 0 20" />
          <path className={cn(styles.meridian, styles.incoming)} d="M12 2a10 10 0 0 1 0 20" />
        </svg>
        <span aria-hidden="true" className={compact ? 'hidden sm:inline' : undefined}>
          {LOCALE_SHORT_LABELS[locale]}
        </span>
        <ChevronDown className={cn('h-3.5 w-3.5 opacity-60', compact && 'hidden sm:block')} aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        collisionPadding={16}
        className="w-[min(18rem,calc(100vw-2rem))] rounded-2xl p-1.5 dark:border-slate-700 dark:bg-slate-900"
      >
        <DropdownMenuLabel className="flex items-center gap-2 dark:text-slate-400">
          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
          {messages.language}
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="dark:bg-slate-800" />
        <DropdownMenuRadioGroup value={locale} onValueChange={choose}>
          {DISPLAY_LOCALES.map((item) => {
            const active = item === locale;
            return (
              <DropdownMenuRadioItem
                key={item}
                value={item}
                lang={item}
                disabled={isUnavailable(item)}
                data-testid={`language-option-${item}`}
                className={cn(
                  'min-h-[48px] gap-3 pl-3 dark:text-slate-100 dark:hover:bg-slate-800 dark:focus:bg-slate-800 dark:focus:text-white [&>span:first-child]:hidden',
                  active && 'bg-blue-50 text-blue-900 dark:bg-blue-950/60 dark:text-blue-100',
                )}
              >
                <LocaleFlag locale={item} />
                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                  <span className="truncate">{LOCALE_LABELS[item]}</span>
                  <span className="truncate text-xs font-normal text-slate-500 dark:text-slate-400">{LOCALE_REGIONS[item]}</span>
                </span>
                {active && <Check className="h-4 w-4 shrink-0 text-brand-blue dark:text-blue-300" aria-hidden="true" />}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
