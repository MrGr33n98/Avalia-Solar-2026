'use client';

import { useLocale } from './LocaleProvider';
import { reviewsFlowText } from '@/lib/i18n/reviews-flow-copy';

export function useReviewsFlowCopy() {
  const { locale: selected } = useLocale();
  const locale = process.env.NEXT_PUBLIC_I18N_CONTENT_PREVIEW === 'true' ? selected : 'pt-BR';
  return {
    locale,
    t: (source: string, params?: Record<string, string | number>) =>
      reviewsFlowText(locale, source, params),
  };
}
