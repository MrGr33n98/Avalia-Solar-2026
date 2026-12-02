'use client';

import { useLocale } from './LocaleProvider';
import { institutionalText } from '@/lib/i18n/institutional-copy';

export function useInstitutionalCopy() {
  const { locale: selected } = useLocale();
  const locale = process.env.NEXT_PUBLIC_I18N_CONTENT_PREVIEW === 'true' ? selected : 'pt-BR';

  return {
    locale,
    t: (source: string, params?: Record<string, string | number>) =>
      institutionalText(locale, source, params),
  };
}
