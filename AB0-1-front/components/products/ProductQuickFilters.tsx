'use client';

import { useLocale } from '@/components/i18n/LocaleProvider';
import { discoveryCopy } from '@/lib/i18n/discovery-copy';
import { Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ProductSpecFilterValue } from '@/hooks/useProducts';

export interface StructuredQuickFilter {
  key: string;
  label: string;
  specKey: string;
  specValue: string | boolean;
  isMulti?: boolean;
}

export const SOLAR_TECH_QUICK_FILTERS: readonly StructuredQuickFilter[] = [
  { key: 'topcon', label: 'TOPCon', specKey: 'cell_architectures', specValue: 'topcon', isMulti: true },
  { key: 'hjt', label: 'HJT', specKey: 'cell_architectures', specValue: 'hjt', isMulti: true },
  {
    key: 'back_contact',
    label: 'Back Contact',
    specKey: 'cell_architectures',
    specValue: 'back_contact',
    isMulti: true,
  },
  { key: 'bifacial', label: 'Bifacial', specKey: 'bifacial', specValue: true, isMulti: false },
  { key: 'n_type', label: 'N-Type', specKey: 'substrate_type', specValue: 'n_type', isMulti: false },
] as const;

export function isQuickFilterActive(
  activeSpecs: Record<string, ProductSpecFilterValue>,
  filter: StructuredQuickFilter
): boolean {
  const current = activeSpecs[filter.specKey];
  if (typeof filter.specValue === 'boolean') {
    return current === filter.specValue;
  }
  if (Array.isArray(current)) {
    return current.some((v) => String(v) === filter.specValue);
  }
  return current === filter.specValue;
}

export function toggleStructuredQuickFilter(
  activeSpecs: Record<string, ProductSpecFilterValue>,
  filter: StructuredQuickFilter
): Record<string, ProductSpecFilterValue> {
  const next: Record<string, ProductSpecFilterValue> = { ...activeSpecs };
  const active = isQuickFilterActive(activeSpecs, filter);

  if (typeof filter.specValue === 'boolean') {
    if (active) {
      delete next[filter.specKey];
    } else {
      next[filter.specKey] = filter.specValue;
    }
    return next;
  }

  if (filter.isMulti) {
    const current = next[filter.specKey];
    const currentList: string[] = Array.isArray(current)
      ? current.filter((v): v is string => typeof v === 'string')
      : typeof current === 'string' && current
        ? [current]
        : [];
    const updated = active
      ? currentList.filter((v) => v !== filter.specValue)
      : Array.from(new Set([...currentList, filter.specValue])).sort();
    if (updated.length === 0) {
      delete next[filter.specKey];
    } else if (updated.length === 1) {
      next[filter.specKey] = updated[0];
    } else {
      next[filter.specKey] = updated;
    }
    return next;
  }

  if (active) {
    delete next[filter.specKey];
  } else {
    next[filter.specKey] = filter.specValue;
  }
  return next;
}

interface ProductQuickFiltersProps {
  activeSpecs: Record<string, ProductSpecFilterValue>;
  onToggleSpecFilter: (filter: StructuredQuickFilter) => void;
}

/**
 * Compact technology quick-filter strip (Region 04 of Product Discovery V3 / W10).
 * Applies structured technical specification filters without overwriting the text search query.
 */
export function ProductQuickFilters({
  activeSpecs,
  onToggleSpecFilter,
}: ProductQuickFiltersProps) {
  const { locale } = useLocale();
  const copy = discoveryCopy(locale);
  return (
    <div
      data-testid="product-quick-filters"
      className="w-full border-b border-slate-200/70 bg-white/80"
    >
      <div className="mx-auto flex w-full max-w-[1440px] items-center gap-2 overflow-x-auto px-3 py-2 sm:px-6">
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <Sparkles className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
          {copy.technologies}
        </span>
        <div
          className="flex shrink-0 items-center gap-1.5"
          role="group"
          aria-label={copy.technologyFilters}
        >
          {SOLAR_TECH_QUICK_FILTERS.map((filter) => {
            const isActive = isQuickFilterActive(activeSpecs, filter);
            return (
              <button
                key={filter.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => onToggleSpecFilter(filter)}
                className={cn(
                  'inline-flex min-h-[34px] shrink-0 items-center rounded-full px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600',
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 hover:text-slate-950'
                )}
              >
                {filter.key === 'bifacial' ? copy.bifacial : filter.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
