'use client';

import { useLocale } from './LocaleProvider';
import { catalogUi } from '@/lib/i18n/catalog-ui';

export function useCatalogUi() {
  const { locale } = useLocale();
  return catalogUi(locale, process.env.NEXT_PUBLIC_I18N_CONTENT_PREVIEW === 'true');
}
