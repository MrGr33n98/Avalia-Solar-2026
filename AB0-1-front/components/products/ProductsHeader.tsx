'use client';

import { FormEvent } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { discoveryCopy, discoveryCount } from '@/lib/i18n/discovery-copy';
import { BannerSlot } from '@/components/banners/BannerSlot';

interface ProductsHeaderProps {
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  onSearchSubmit?: (value: string) => void;
  activeCategoryName?: string;
  totalCount?: number;
  categoryId?: number;
  compact?: boolean;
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
  compact = false,
}: ProductsHeaderProps) {
  const { locale } = useLocale();
  const copy = discoveryCopy(locale);
  const title = activeCategoryName || copy.title;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearchSubmit?.(searchQuery.trim());
  };

  return (
    <>
    <section
      data-testid="products-discovery-hero"
      lang={locale}
      className={cn("relative isolate w-full overflow-hidden bg-gradient-to-br from-[#0A1E3F] via-[#12355a] to-[#0A1E3F] text-white", compact ? "min-h-[144px]" : "min-h-[248px] lg:min-h-[300px]")}
    >
      {!compact && <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div className="absolute inset-0 opacity-50" style={{ background: "radial-gradient(ellipse at 85% 45%, #416e91 0%, transparent 58%)" }} />
        <div className="absolute -right-12 top-0 h-full w-[45%] opacity-20 [background-image:linear-gradient(90deg,#94b7ce_1px,transparent_1px),linear-gradient(#94b7ce_1px,transparent_1px)] [background-size:40px_40px] [mask-image:linear-gradient(to_right,transparent,black)]" />
      </div>}
      {!compact && <div className="absolute inset-0 pointer-events-none">
        <BannerSlot placement="products_hero" page="products" categoryId={categoryId}
          limit={1} priority lazy={false} showLoadingSkeleton={false} creativeSurface="background" />
      </div>}
      <div className={cn("pointer-events-none relative z-10 mx-auto flex w-full max-w-[1440px] flex-col justify-center gap-3 px-4 sm:px-6", compact ? "py-4" : "min-h-[248px] pb-[76px] pt-5 lg:min-h-[300px] lg:py-8")}>
        <div className={cn("flex min-w-0 flex-col gap-2", !compact && "lg:max-w-[56%]")}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-amber-300">
              {copy.eyebrow}
            </span>
            {typeof totalCount === 'number' && totalCount > 0 && (
              <span className="text-[12px] font-medium tabular-nums text-slate-300">
                {discoveryCount(locale, totalCount)}
              </span>
            )}
          </div>
          <h1 className={cn('font-semibold leading-tight tracking-tight text-white', compact ? 'text-xl sm:text-2xl' : 'text-[26px] lg:text-[36px]')}>{title}</h1>
          <p className="text-[13px] leading-[18px] text-slate-300 sm:text-[14px] sm:leading-[20px]">
            {copy.description}
          </p>
        </div>

        {onSearchChange && (
          <form
            role="search"
            onSubmit={handleSubmit}
            className={cn("pointer-events-auto flex w-full min-w-0 items-center gap-1 rounded-lg bg-white p-[3px] shadow-sm", compact ? "max-w-[680px]" : "max-w-[680px] lg:w-[56%]")}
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
                placeholder={copy.placeholder}
                aria-label={copy.searchLabel}
                className={`h-[44px] w-full min-w-0 rounded-md bg-transparent pl-[32px] text-[16px] text-slate-900 placeholder:text-slate-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 ${searchQuery ? "pr-[44px]" : "pr-[4px]"}`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label={copy.clear}
                  className="absolute right-0 flex h-[44px] w-[44px] items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="h-[44px] shrink-0 rounded-md bg-blue-600 px-[10px] text-[13px] font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:h-[46px] sm:px-5 sm:text-[14px]"
            >
              {copy.search}
            </button>
          </form>
        )}

      </div>
    </section>
    {!compact && <BannerSlot placement="products_hero" page="products" categoryId={categoryId}
      limit={1} showDisclosure showLoadingSkeleton={false} lazy={false} creativeSurface="legacy" />}
    </>
  );
}
