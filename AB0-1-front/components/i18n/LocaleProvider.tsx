'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { localeFromPath } from '@/lib/i18n/routes';
import {
  DEFAULT_LOCALE, LOCALE_STORAGE_KEY, NAVIGATION_MESSAGES, resolveLocale, browserLocale,
} from '@/lib/i18n/navigation';
import type { Locale } from '@/lib/i18n/navigation';

const enabled = process.env.NEXT_PUBLIC_I18N_NAV_PREVIEW === 'true';
type LocaleContextValue = {
  enabled: boolean;
  locale: Locale;
  setLocale: (value: Locale) => void;
  messages: (typeof NAVIGATION_MESSAGES)[Locale];
  availableLocales: readonly Locale[];
  registerPageLocales: (path: string, locales: readonly Locale[]) => () => void;
};

const LocaleContext = createContext<LocaleContextValue>({
  enabled: false,
  locale: DEFAULT_LOCALE,
  setLocale: () => undefined,
  messages: NAVIGATION_MESSAGES[DEFAULT_LOCALE],
  availableLocales: [],
  registerPageLocales: () => () => undefined,
});

export function LocaleProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const routeLocale = localeFromPath(pathname);
  const [preferredLocale, updateLocale] = useState<Locale>(DEFAULT_LOCALE);
  const locale = routeLocale || preferredLocale;
  const [pageLocales, setPageLocales] = useState<{ path: string; locales: readonly Locale[] } | null>(null);
  const registerPageLocales = useCallback((path: string, locales: readonly Locale[]) => {
    const entry = { path, locales };
    setPageLocales(entry);
    return () => setPageLocales((current) => current === entry ? null : current);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    try {
      const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      updateLocale(stored === null ? browserLocale(navigator.languages || [navigator.language]) : resolveLocale(stored));
    } catch {
      // A navegação funciona mesmo quando o navegador bloqueia o armazenamento.
    }
  }, []);

  const setLocale = useCallback((value: Locale) => {
    if (!enabled) return;
    const nextLocale = resolveLocale(value);
    updateLocale(nextLocale);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, nextLocale);
    } catch {
      // Mantém a preferência em memória nesta sessão.
    }
  }, []);

  const value = useMemo(() => ({
    enabled, locale, setLocale, messages: NAVIGATION_MESSAGES[locale],
    availableLocales: pageLocales?.path === pathname ? pageLocales.locales : [],
    registerPageLocales,
  }), [locale, setLocale, pageLocales, pathname, registerPageLocales]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  return useContext(LocaleContext);
}
