'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { HomeFeaturedChip } from './HomeFeaturedChip';
import type { Category } from '@/lib/api';
import { CATEGORY_ICON_MANIFEST } from '@/lib/categories/category-icon-manifest';
import {
  resolveHomeCategoryItem,
  type ResolvedHomeCategoryItem,
} from '@/lib/categories/resolve-home-category-link';
import { useHomeCopy } from '@/components/i18n/useHomeCopy';

export const SOLUTION_CODES = ['A11', 'A09', 'B02', 'A06', 'A01', 'A10', 'G01', 'A08'] as const;

export const SOLUTIONS = SOLUTION_CODES.map((code) => CATEGORY_ICON_MANIFEST[code]).filter(Boolean);

export interface HomeSolutionsRailProps {
  categories?: Category[];
  className?: string;
}

export function HomeSolutionsRail({ categories = [], className }: HomeSolutionsRailProps) {
  const { t, localizeCategory } = useHomeCopy();
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = React.useState(false);
  const [canScrollRight, setCanScrollRight] = React.useState(false);

  const items = React.useMemo(() => {
    return SOLUTIONS.map((solution) => resolveHomeCategoryItem(solution, categories)).filter(
      (item): item is ResolvedHomeCategoryItem => Boolean(item)
    );
  }, [categories]);

  const checkScroll = React.useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  React.useEffect(() => {
    checkScroll();
    const el = scrollContainerRef.current;
    if (!el) return;
    el.addEventListener('scroll', checkScroll, { passive: true });
    window.addEventListener('resize', checkScroll);
    return () => {
      el.removeEventListener('scroll', checkScroll);
      window.removeEventListener('resize', checkScroll);
    };
  }, [checkScroll, items]);

  const scroll = (direction: 'left' | 'right') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distance = direction === 'left' ? -320 : 320;
    el.scrollBy({ left: distance, behavior: 'smooth' });
  };

  if (!items.length) {
    return null;
  }

  return (
    <section aria-labelledby="home-solutions-title" className={className}>
      <div className="mb-2 flex items-center justify-between">
        <h2 id="home-solutions-title" className="text-base font-bold text-slate-900 sm:text-lg">
          {t('Tipos de solução')}
        </h2>
      </div>

      <div className="relative">
        {canScrollLeft ? (
          <button
            type="button"
            onClick={() => scroll('left')}
            aria-label={t('Ver soluções anteriores')}
            className="absolute -left-2 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-md hover:bg-slate-50 md:flex"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        ) : null}

        <div
          ref={scrollContainerRef}
          role="region"
          aria-label={t('Tipos de solução')}
          tabIndex={0}
          className="flex w-full min-w-0 snap-x snap-proximity items-center gap-2 overflow-x-auto pb-1 no-scrollbar focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {items.map((solution) => (
            <HomeFeaturedChip
              key={solution.id}
              href={solution.href}
              name={localizeCategory({ name: solution.name, slug: solution.slug }).name}
              slug={solution.slug}
              visualKey={solution.visualKey}
              iconUrl={solution.iconUrl}
            />
          ))}
        </div>

        {canScrollRight ? (
          <button
            type="button"
            onClick={() => scroll('right')}
            aria-label={t('Ver próximas soluções')}
            className="absolute -right-2 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-md hover:bg-slate-50 md:flex"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </section>
  );
}

export default HomeSolutionsRail;
