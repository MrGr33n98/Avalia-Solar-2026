'use client';

import { useReviewerDashboardCopy } from '@/components/i18n/useReviewerDashboardCopy';

export function ReviewerEmptyState() {
  const { t } = useReviewerDashboardCopy();
  return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
    <h2 className="text-lg font-bold text-slate-900">{t('Comece sua contribuição')}</h2>
    <p className="mt-2 text-sm text-slate-600">{t('Ainda não há atividades para mostrar.')}</p>
  </div>;
}
