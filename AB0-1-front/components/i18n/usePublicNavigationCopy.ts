'use client';

import { useLocale } from './LocaleProvider';
import { publicNavigationText } from '@/lib/i18n/public-navigation-copy';

export function usePublicNavigationCopy() {
  const { enabled, locale } = useLocale();
  return (source: string) => publicNavigationText(enabled ? locale : 'pt-BR', source);
}
