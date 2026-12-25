'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { isCanonicalBrazilianPublicPath, localeFromPath } from '@/lib/i18n/routes';
import {
  DEFAULT_LOCALE, LOCALE_STORAGE_KEY, NAVIGATION_MESSAGES, resolveLocale, browserLocale,
} from '@/lib/i18n/navigation';
import type { Locale } from '@/lib/i18n/navigation';

function isI18nNavPreviewEnabled(): boolean {
  return process.env.NEXT_PUBLIC_I18N_NAV_PREVIEW === 'true';
}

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
  const enabled = isI18nNavPreviewEnabled();
  const pathname = usePathname();
  const routeLocale = localeFromPath(pathname);
  const canonicalBrPublicRoute = isCanonicalBrazilianPublicPath(pathname);
  const [preferredLocale, updateLocale] = useState<Locale>(DEFAULT_LOCALE);

  // GAP-03 / RCA-04: Em rotas públicas indexáveis, o idioma é determinado exclusivamente
  // pela rota canônica (prefixo internacional ou pt-BR padrão), impedindo troca de idioma
  // pós-hidratação via navigator.languages ou localStorage (ex: Googlebot com en-US).
  const locale: Locale = routeLocale
    ? routeLocale
    : canonicalBrPublicRoute
      ? DEFAULT_LOCALE
      : preferredLocale;

  const [pageLocales, setPageLocales] = useState<{ path: string; locales: readonly Locale[] } | null>(null);
  const registerPageLocales = useCallback((path: string, locales: readonly Locale[]) => {
    const entry = { path, locales };
    setPageLocales(entry);
    return () => setPageLocales((current) => current === entry ? null : current);
  }, []);

  useEffect(() => {
    if (!enabled || routeLocale || canonicalBrPublicRoute) return;
    try {
      const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      updateLocale(
        stored === null
          ? browserLocale(navigator.languages || [navigator.language])
          : resolveLocale(stored)
      );
    } catch {
      // A navegação funciona mesmo quando o navegador bloqueia o armazenamento.
    }
  }, [enabled, routeLocale, canonicalBrPublicRoute]);

  const setLocale = useCallback((value: Locale) => {
    if (!enabled) return;
    const nextLocale = resolveLocale(value);
    if (!canonicalBrPublicRoute) {
      updateLocale(nextLocale);
    }
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, nextLocale);
    } catch {
      // Mantém a preferência em memória nesta sessão.
    }
  }, [enabled, canonicalBrPublicRoute]);

  const value = useMemo(() => ({
    enabled, locale, setLocale, messages: NAVIGATION_MESSAGES[locale],
    availableLocales: pageLocales?.path === pathname ? pageLocales.locales : [],
    registerPageLocales,
  }), [enabled, locale, setLocale, pageLocales, pathname, registerPageLocales]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  return useContext(LocaleContext);
}
