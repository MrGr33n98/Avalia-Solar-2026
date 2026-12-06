'use client';

import { useMemo } from 'react';
import { useLocale } from './LocaleProvider';
import {
  HOME_FAQS_BY_LOCALE,
  HOME_FEATURES_BY_LOCALE,
  formatLocaleRating,
  homeText,
  localizeCategoryContent,
  localizeResponseTime,
} from '@/lib/i18n/home-copy';
import type { Locale } from '@/lib/i18n/navigation';

export function useHomeCopy() {
  const { enabled, locale } = useLocale();
  const activeLocale: Locale = enabled ? locale : 'pt-BR';

  return useMemo(
    () => ({
      locale: activeLocale,
      t: (source: string, vars?: Record<string, string | number>) =>
        homeText(activeLocale, source, vars),
      localizeCategory: (category: {
        name?: string | null;
        slug?: string | null;
        seo_url?: string | null;
        short_description?: string | null;
      }) => localizeCategoryContent(activeLocale, category),
      formatRating: (value: number) => formatLocaleRating(activeLocale, value),
      localizeResponse: (value?: string | null) => localizeResponseTime(activeLocale, value),
      features: HOME_FEATURES_BY_LOCALE[activeLocale],
      faqs: HOME_FAQS_BY_LOCALE[activeLocale],
    }),
    [activeLocale],
  );
}
