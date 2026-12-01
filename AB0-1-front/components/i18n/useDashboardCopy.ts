'use client';
import { useLocale } from './LocaleProvider';
import { dashboardText } from '@/lib/i18n/dashboard-copy';
export function useDashboardCopy() {
  const { locale: selected } = useLocale();
  const locale = process.env.NEXT_PUBLIC_I18N_DASHBOARD_PREVIEW === 'true' ? selected : 'pt-BR';
  return { locale, t: (source: string) => dashboardText(locale, source) };
}
