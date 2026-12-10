'use client';

import { useCallback } from 'react';
import { useLocale } from './LocaleProvider';
import { compareText, compareNumber } from '@/lib/i18n/compare-copy';

export function useCompareCopy(uiOnly = false) {
  const { locale: preferred } = useLocale();
  const locale = uiOnly || process.env.NEXT_PUBLIC_I18N_CONTENT_PREVIEW === 'true' ? preferred : 'pt-BR';
  const t = useCallback((source: string, values?: Record<string, string | number>) =>
    compareText(locale, source, values), [locale]);
  const number = useCallback((value: number, fractionDigits?: number) =>
    compareNumber(locale, value, fractionDigits), [locale]);
  return { locale, t, number };
}
