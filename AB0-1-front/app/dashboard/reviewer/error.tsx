'use client';
import { ReviewerShell } from '@/components/reviewer/ReviewerShell';
import { useReviewerDashboardCopy } from '@/components/i18n/useReviewerDashboardCopy';
export default function Error({ reset }: { reset: () => void }) { const { t } = useReviewerDashboardCopy(); return <ReviewerShell><div role="alert" className="rounded-2xl bg-red-50 p-6 text-red-800"><h1 className="font-bold">{t('Erro no Reviewer Dashboard')}</h1><button type="button" onClick={reset} className="mt-4 min-h-11 rounded-lg bg-blue-600 px-4 font-bold text-white">{t('Tentar novamente')}</button></div></ReviewerShell>; }
