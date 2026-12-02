'use client';

import { useLocale } from './LocaleProvider';
import { reviewerDashboardText } from '@/lib/i18n/reviewer-dashboard-copy';

export function useReviewerDashboardCopy() {
  const { locale: selected } = useLocale();
  const locale = process.env.NEXT_PUBLIC_I18N_DASHBOARD_PREVIEW === 'true' ? selected : 'pt-BR';
  return {
    locale,
    t: (source: string, params?: Record<string, string | number>) =>
      reviewerDashboardText(locale, source, params),
  };
}
