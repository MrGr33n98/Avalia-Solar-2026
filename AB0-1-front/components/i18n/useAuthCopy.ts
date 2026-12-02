'use client';

import { useCallback } from 'react';
import { useLocale } from './LocaleProvider';
import { authText } from '@/lib/i18n/auth-copy';

export function useAuthCopy() {
  const { locale: selected } = useLocale();
  const locale = process.env.NEXT_PUBLIC_I18N_CONTENT_PREVIEW === 'true' ? selected : 'pt-BR';
  const t = useCallback(
    (source: string, params?: Record<string, string | number>) => authText(locale, source, params),
    [locale]
  );
  return { locale, t };
}
