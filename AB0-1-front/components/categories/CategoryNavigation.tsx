'use client';

import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { CATEGORY_NAVIGATION_COPY } from '@/lib/i18n/category-navigation-copy';
import type { CategoryNavCapability } from '@/lib/seo/category-schema';

export type CategoryNavigationItem = CategoryNavCapability;

export default function CategoryNavigation({ items, activeHref }: { items: CategoryNavigationItem[]; activeHref?: string }) {
  const { enabled, locale } = useLocale();
  const copy = CATEGORY_NAVIGATION_COPY[enabled ? locale : 'pt-BR'];

  return (
    <nav
      aria-label={copy.navigation}
      data-testid="category-navigation"
      className="no-scrollbar mx-auto flex w-full min-w-0 max-w-[1280px] gap-1.5 overflow-x-auto px-4 sm:px-6 md:gap-2"
    >
      {items.map(({ id, href }) => {
        const [shortLabel, fullLabel] = copy.labels[id];
        const active = href === activeHref;

        return (
          <Link
            key={href}
            href={href}
            aria-label={fullLabel}
            aria-current={active ? 'page' : undefined}
            className="flex h-11 min-h-11 min-w-11 w-auto basis-auto shrink-0 items-center justify-center whitespace-nowrap rounded-lg py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
          >
            <span
              aria-hidden="true"
              data-testid="category-navigation-surface"
              className={cn(
                'flex h-9 min-w-11 items-center justify-center rounded-lg border px-3 text-center text-[13px] font-semibold leading-tight motion-safe:transition-colors md:px-3.5',
                active
                  ? 'border-blue-900 bg-blue-900 text-white'
                  : 'border-slate-200 text-slate-700 hover:border-blue-300 hover:text-blue-700'
              )}
            >
              <span className="md:hidden">{shortLabel}</span>
              <span className="hidden md:inline">{fullLabel}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
