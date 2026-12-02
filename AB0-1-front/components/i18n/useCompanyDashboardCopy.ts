'use client';

import { useLocale } from './LocaleProvider';
import { companyDashboardText } from '@/lib/i18n/company-dashboard-copy';

export function useCompanyDashboardCopy() {
  const { locale: selected } = useLocale();
  const locale = process.env.NEXT_PUBLIC_I18N_DASHBOARD_PREVIEW === 'true' ? selected : 'pt-BR';
  return {
    locale,
    t: (source: string, params?: Record<string, string | number>) =>
      companyDashboardText(locale, source, params),
  };
}
