'use client';

import { useReviewsFlowCopy } from '@/components/i18n/useReviewsFlowCopy';
import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';

export default function CreatorsError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useReviewsFlowCopy();
  useEffect(() => {
    Sentry.captureException(error, { tags: { errorBoundary: 'creators-index' } });
  }, [error]);

  return (
    <main className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold text-slate-900">{t('Creators indisponíveis')}</h1>
      <p className="mt-2 text-sm text-slate-600">{t('Não conseguimos carregar os perfis agora.')}</p>
      <button type="button" onClick={reset} className="mt-5 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white">{t('Tentar novamente')}</button>
    </main>
  );
}