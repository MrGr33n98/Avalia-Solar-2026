'use client';

import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';
import { Button } from '@/components/ui/button';
import { AlertTriangle, RefreshCw, Home, Building2, Layers } from 'lucide-react';
import Link from 'next/link';
import { MARKETPLACE_UI } from '@/lib/products/marketplace-ui';

/**
 * Products Error Boundary (RCA-05 / GAP-02 / GAP-08)
 *
 * Preserva a identidade semântica (H1 institucional) e a navegação do catálogo
 * mesmo durante exceções inesperadas na rota /products.
 */
export default function ProductsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (error) {
      console.error('Products Error:', error);

      Sentry.captureException(error, {
        tags: {
          errorBoundary: 'products',
          route: '/products',
        },
      });
    }
  }, [error]);

  return (
    <div className="min-h-screen bg-[#f8fafc] pb-20">
      <section
        data-testid="products-error-hero"
        className="relative w-full overflow-hidden bg-gradient-to-br from-[#0A1E3F] via-[#0F2952] to-[#0A1E3F] text-white"
      >
        <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-1.5 px-3 py-6 sm:px-6 sm:py-8">
          <span className="inline-flex w-fit items-center rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-300">
            Catálogo técnico
          </span>
          <h1 className={`${MARKETPLACE_UI.pageTitle} tracking-tight text-white`}>
            Equipamentos e Produtos Solares
          </h1>
          <p className="max-w-3xl text-[13px] leading-[18px] text-slate-300 sm:text-[14px] sm:leading-[20px]">
            Compare especificações reais, eficiência, potência e datasheets oficiais de fabricantes solares.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-2xl px-4 py-10">
        <div
          role="alert"
          data-testid="products-route-error-panel"
          className="w-full space-y-6 rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm"
        >
          <div className="flex justify-center">
            <div className="rounded-full bg-amber-50 p-4 text-amber-600">
              <AlertTriangle className="h-10 w-10" aria-hidden="true" />
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Catálogo temporariamente indisponível
            </h2>
            <p className="text-sm text-slate-600">
              Não foi possível carregar a listagem de equipamentos neste momento. Tente novamente em instantes ou continue navegando pelas demais seções da plataforma.
            </p>
          </div>

          {process.env.NODE_ENV === 'development' && error?.digest && (
            <div className="rounded-lg bg-slate-50 p-3 text-left">
              <p className="text-xs font-mono text-slate-500">
                Referência técnica: {error.digest}
              </p>
            </div>
          )}

          <div className="flex flex-wrap justify-center gap-3">
            <Button type="button" onClick={reset} className="bg-blue-600 text-white hover:bg-blue-700">
              <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
              Tentar novamente
            </Button>
            <Button variant="outline" asChild>
              <Link href="/categories">
                <Layers className="mr-2 h-4 w-4" aria-hidden="true" />
                Explorar categorias
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/companies">
                <Building2 className="mr-2 h-4 w-4" aria-hidden="true" />
                Ver empresas
              </Link>
            </Button>
            <Button variant="ghost" asChild>
              <Link href="/">
                <Home className="mr-2 h-4 w-4" aria-hidden="true" />
                Voltar para Home
              </Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
