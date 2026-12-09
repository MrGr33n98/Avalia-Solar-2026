'use client';

import { Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

export const SOLAR_TECH_QUICK_FILTERS = [
  { key: 'TOPCon', label: 'TOPCon' },
  { key: 'HJT', label: 'HJT' },
  { key: 'Back Contact', label: 'Back Contact' },
  { key: 'Bifacial', label: 'Bifacial' },
  { key: 'N-Type', label: 'N-Type' },
] as const;

interface ProductQuickFiltersProps {
  activeQuery: string;
  onSelectTag: (tag: string) => void;
}

/**
 * Compact technology quick-filter strip (Region 04 of Product Discovery V3).
 */
export function ProductQuickFilters({ activeQuery, onSelectTag }: ProductQuickFiltersProps) {
  const normalized = activeQuery.trim().toLowerCase();

  return (
    <div
      data-testid="product-quick-filters"
      className="w-full border-b border-slate-200/70 bg-white/80"
    >
      <div className="mx-auto flex w-full max-w-[1440px] items-center gap-2 overflow-x-auto px-3 py-2 sm:px-6">
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <Sparkles className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
          Tecnologias
        </span>
        <div className="flex shrink-0 items-center gap-1.5" role="group" aria-label="Filtros rápidos de tecnologia">
          {SOLAR_TECH_QUICK_FILTERS.map(tag => {
            const isActive = normalized === tag.key.toLowerCase();
            return (
              <button
                key={tag.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectTag(isActive ? '' : tag.key)}
                className={cn(
                  'inline-flex min-h-[34px] shrink-0 items-center rounded-full px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600',
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 hover:text-slate-950'
                )}
              >
                {tag.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

