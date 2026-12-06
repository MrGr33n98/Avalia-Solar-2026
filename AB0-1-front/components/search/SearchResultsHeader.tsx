'use client';

import { useLocale } from '@/components/i18n/LocaleProvider';
import { useSearchCopy } from '@/components/i18n/useSearchCopy';
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { SearchTab } from './SearchTabs';
import { ArrowUpDown, ChevronRight } from 'lucide-react';

export type SearchSort = 'relevance' | 'price_asc' | 'price_desc' | 'rating';

interface SearchResultsHeaderProps {
  query: string;
  productsCount: number;
  companiesCount: number;
  reviewsCount: number;
  sort: SearchSort;
  showPriceSort?: boolean;
  activeTab?: SearchTab;
  tabs?: ReactNode;
  filtersControl?: ReactNode;
  onSortChange: (sort: SearchSort) => void;
}

export function SearchResultsHeader({
  query,
  productsCount,
  companiesCount,
  reviewsCount,
  sort,
  showPriceSort = true,
  activeTab = 'all',
  tabs,
  filtersControl,
  onSortChange,
}: SearchResultsHeaderProps) {
  const t = useSearchCopy();
  const { enabled, locale } = useLocale();
  const fmt = (count: number) => count.toLocaleString(enabled ? locale : 'pt-BR');
  const summaries = [
    { tab: 'companies', count: companiesCount, label: t(companiesCount === 1 ? '{count} empresa encontrada' : '{count} empresas encontradas', { count: fmt(companiesCount) }) },
    { tab: 'products', count: productsCount, label: t(productsCount === 1 ? '{count} produto encontrado' : '{count} produtos encontrados', { count: fmt(productsCount) }) },
    { tab: 'reviews', count: reviewsCount, label: t(reviewsCount === 1 ? '{count} avaliação' : '{count} avaliações', { count: fmt(reviewsCount) }) },
  ];
  const summary = summaries
    .filter((item) => activeTab === 'all' ? item.count > 0 : item.tab === activeTab)
    .map((item) => item.label)
    .join(' • ');

  return (
    <div className="flex min-w-0 max-w-full flex-col gap-2">
      <div className="min-w-0">
        {/* Breadcrumb Context */}
        <nav aria-label={t("Breadcrumb")} className="mb-1 flex min-w-0 max-w-full items-center gap-1.5 overflow-hidden text-xs text-slate-500">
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
      </div>
      {tabs}
      <div className="flex min-w-0 items-center gap-2" data-testid="search-results-toolbar">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-300 bg-white px-2 text-slate-600 lg:flex-none">
          <ArrowUpDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="sr-only">{t("Ordenar por:")}</span>
        <select
          value={sort}
          onChange={(event) => onSortChange(event.target.value as SearchSort)}
          className="h-11 min-w-0 w-full bg-transparent pr-1 text-[16px] font-semibold md:text-sm text-slate-700 outline-none focus-visible:ring-2 focus-visible:ring-blue-500 lg:w-auto"
          aria-label={t("Ordenar resultados")}
        >
          <option value="relevance">{t("Relevância")}</option>
          <option value="rating">{t("Melhor avaliação")}</option>
          {showPriceSort ? <option value="price_asc">{t("Menor preço")}</option> : null}
          {showPriceSort ? <option value="price_desc">{t("Maior preço")}</option> : null}
        </select>
        </label>
        {filtersControl}
      </div>
      <p className="text-xs text-slate-600 sm:text-sm" aria-live="polite">
        {summary || t('Nenhum resultado encontrado')}
      </p>
    </div>
  );
}
