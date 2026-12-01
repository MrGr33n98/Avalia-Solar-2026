'use client';

import { useLocale } from '@/components/i18n/LocaleProvider';
import { useSearchCopy } from '@/components/i18n/useSearchCopy';
import Link from 'next/link';
import { ArrowUpDown, ChevronRight } from 'lucide-react';

export type SearchSort = 'relevance' | 'price_asc' | 'price_desc' | 'rating';

interface SearchResultsHeaderProps {
  query: string;
  productsCount: number;
  companiesCount: number;
  reviewsCount: number;
  sort: SearchSort;
  showPriceSort?: boolean;
  onSortChange: (sort: SearchSort) => void;
}

export function SearchResultsHeader({
  query,
  productsCount,
  companiesCount,
  reviewsCount,
  sort,
  showPriceSort = true,
  onSortChange,
}: SearchResultsHeaderProps) {
  const t = useSearchCopy();
  const { enabled, locale } = useLocale();
  const fmt = (count: number) => count.toLocaleString(enabled ? locale : 'pt-BR');
  return (
    <div className="flex min-w-0 max-w-full flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {/* Breadcrumb Context */}
        <nav aria-label={t("Breadcrumb")} className="mb-1.5 flex min-w-0 max-w-full items-center gap-1.5 overflow-hidden text-xs text-slate-500">
          <Link href="/" className="transition-colors hover:text-blue-600">
            {t("Início")}
          </Link>
          <ChevronRight className="h-3 w-3 text-slate-400" aria-hidden="true" />
          <Link href="/search" className="transition-colors hover:text-blue-600">
            {t("Busca")}
          </Link>
          {query ? (
            <>
              <ChevronRight className="h-3 w-3 text-slate-400" aria-hidden="true" />
              <span className="min-w-0 max-w-[38vw] truncate font-medium text-slate-800 sm:max-w-[200px]">
                “{query}”
              </span>
            </>
          ) : null}
        </nav>

        <h2 className="break-words text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
          {query ? t('Resultados para “{query}”', { query }) : t('Todos os resultados')}
        </h2>
        <p className="mt-1 text-xs text-slate-600 sm:text-sm" aria-live="polite">
          {t(companiesCount === 1 ? '{count} empresa encontrada' : '{count} empresas encontradas', { count: fmt(companiesCount) })}{' '}
          <span aria-hidden="true">•</span>{' '}
          {t(productsCount === 1 ? '{count} produto encontrado' : '{count} produtos encontrados', { count: fmt(productsCount) })}{' '}
          <span aria-hidden="true">•</span>{' '}
          {t(reviewsCount === 1 ? '{count} avaliação' : '{count} avaliações', { count: fmt(reviewsCount) })}
        </p>
      </div>

      <label className="flex items-center gap-2 text-sm font-medium text-slate-600">
        <ArrowUpDown className="h-4 w-4" />
        <span className="sr-only sm:not-sr-only">{t("Ordenar por:")}</span>
        <select
          value={sort}
          onChange={(event) => onSortChange(event.target.value as SearchSort)}
          className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-[16px] font-semibold md:text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          aria-label={t("Ordenar resultados")}
        >
          <option value="relevance">{t("Relevância")}</option>
          <option value="rating">{t("Melhor avaliação")}</option>
          {showPriceSort ? <option value="price_asc">{t("Menor preço")}</option> : null}
          {showPriceSort ? <option value="price_desc">{t("Maior preço")}</option> : null}
        </select>
      </label>
    </div>
  );
}
