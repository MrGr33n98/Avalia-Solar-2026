'use client';

import { useCallback } from 'react';
import { useLocale } from './LocaleProvider';
import { publicNavigationText } from '@/lib/i18n/public-navigation-copy';

export function usePublicNavigationCopy() {
  const { enabled, locale } = useLocale();
  const activeLocale = enabled ? locale : 'pt-BR';
  return useCallback(
    (source: string, vars?: Record<string, string | number>) =>
      publicNavigationText(activeLocale, source, vars),
    [activeLocale],
  );
}
