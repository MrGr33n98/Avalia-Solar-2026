'use client';

import { FormEvent } from 'react';
import { Search, X } from 'lucide-react';
import { MARKETPLACE_UI } from '@/lib/products/marketplace-ui';
import { BannerSlot } from '@/components/banners/BannerSlot';

interface ProductsHeaderProps {
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  onSearchSubmit?: (value: string) => void;
  activeCategoryName?: string;
  totalCount?: number;
  categoryId?: number;
}

/**
 * Modular Product Discovery Hero (V3: RC01).
 * Preserves the institutional Avalia Solar #0A1E3F identity while placing a functional,
 * keyboard-accessible search bar directly in the discovery hero (1440px container).
 */
export function ProductsHeader({
  searchQuery = '',
  onSearchChange,
  onSearchSubmit,
  activeCategoryName,
  totalCount,
  categoryId,
}: ProductsHeaderProps) {
  const title =
    activeCategoryName && activeCategoryName !== 'Todas as categorias'
      ? activeCategoryName
      : 'Descubra equipamentos solares';

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearchSubmit?.(searchQuery.trim());
  };

  return (
    <section
      data-testid="products-discovery-hero"
      className="relative w-full overflow-hidden bg-gradient-to-br from-[#0A1E3F] via-[#0F2952] to-[#0A1E3F] text-white"
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-3 px-3 py-5 sm:gap-4 sm:px-6 sm:py-7">
        <div className="flex flex-col gap-1.5 sm:max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-300">
              Catálogo técnico
            </span>
            {typeof totalCount === 'number' && totalCount > 0 && (
              <span className="text-[12px] font-medium tabular-nums text-slate-300">
                {totalCount.toLocaleString('pt-BR')} equipamentos disponíveis
              </span>
            )}
          </div>
          <h1 className={MARKETPLACE_UI.pageTitle + ' tracking-tight text-white'}>{title}</h1>
          <p className="text-[13px] leading-[18px] text-slate-300 sm:text-[14px] sm:leading-[20px]">
            Compare especificações reais, eficiência, potência e datasheets oficiais de fabricantes solares.
          </p>
        </div>

        {onSearchChange && (
          <form
            role="search"
            onSubmit={handleSubmit}
            className="flex w-full max-w-[820px] items-center gap-2 rounded-xl bg-white p-1.5 shadow-[0_12px_30px_-10px_rgba(0,0,0,0.45)]"
          >
            <div className="relative flex min-w-0 flex-1 items-center">
              <Search
                className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={event => onSearchChange(event.target.value)}
                placeholder="Buscar marca, modelo, potência (Wp/kW) ou tecnologia..."
                aria-label="Buscar equipamentos solares"
                className="h-[44px] w-full rounded-lg bg-transparent pl-9 pr-9 text-[16px] text-slate-900 placeholder:text-slate-400 focus:outline-none sm:h-[46px] sm:text-[14px]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Limpar busca"
                  className="absolute right-1 flex h-9 w-9 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="h-[44px] shrink-0 rounded-lg bg-blue-600 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:h-[46px] sm:px-5 sm:text-[14px]"
            >
              Buscar
            </button>
          </form>
        )}

        {/* Contextual Campaign Surface (renders only when an active campaign exists) */}
        <BannerSlot
          placement="products_hero"
          page="products"
          categoryId={categoryId}
          limit={1}
          className="w-full"
          showDisclosure
          showLoadingSkeleton={false}
          lazy={false}
        />
      </div>
    </section>
  );
}
