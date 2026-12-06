'use client';

import { useEffect } from 'react';
import Link from 'next/link';

/** Erro de um segmento do painel: mantém sidebar e barra inferior e oferece nova tentativa. */
export default function ReviewDashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[ReviewDashboard] Falha ao renderizar o segmento', error);
  }, [error]);

  return (
    <div className="mx-auto w-full max-w-xl py-10">
      <div role="alert" className="rounded-xl border border-border/70 bg-card p-6 text-center">
        <h1 className="text-base font-semibold text-foreground">
          Não foi possível abrir esta seção
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Tente novamente. Se o problema continuar, volte para a visão geral.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Tentar novamente
          </button>
          <Link
            href="/review-dashboard"
            className="inline-flex min-h-10 items-center rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted"
          >
            Ir para a visão geral
          </Link>
        </div>
      </div>
    </div>
  );
}
