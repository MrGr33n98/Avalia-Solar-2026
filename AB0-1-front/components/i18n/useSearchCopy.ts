'use client';

import { useLocale } from './LocaleProvider';
import { searchText } from '@/lib/i18n/search-copy';

export function useSearchCopy() {
  const { enabled, locale } = useLocale();
  return (source: string, values?: Record<string, string>) => searchText(enabled ? locale : 'pt-BR', source, values);
}
