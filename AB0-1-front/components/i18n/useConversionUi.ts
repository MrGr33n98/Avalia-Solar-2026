'use client';

import { useLocale } from './LocaleProvider';
import { conversionUi } from '@/lib/i18n/conversion-ui';

export function useConversionUi() {
  const { locale } = useLocale();
  return conversionUi(locale, process.env.NEXT_PUBLIC_I18N_CONTENT_PREVIEW === 'true');
}
