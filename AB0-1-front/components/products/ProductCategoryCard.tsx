import * as React from 'react';
import Image from 'next/image';

import { cn } from '@/lib/utils';
import type { ResolvedQuickProductCategory } from '@/lib/products/quick-product-categories';

interface ProductCategoryCardProps {
  category: ResolvedQuickProductCategory;
  selected: boolean;
  onSelect: (category: ResolvedQuickProductCategory) => void;
}

export function ProductCategoryCard({
  category,
  selected,
  onSelect,
}: ProductCategoryCardProps) {
  const [imageFailed, setImageFailed] = React.useState(false);
  const available = category.categoryId !== null;
  const countLabel =
    category.count === null
      ? 'Indisponível'
      : `${category.count} ${category.count === 1 ? 'produto' : 'produtos'}`;

  return (
    <button
      type="button"
      title={category.name}
      data-testid={`product-category-${category.key}`}
      aria-label={`${category.name}: ${countLabel}`}
      aria-pressed={selected}
      disabled={!available}
      onClick={() => onSelect(category)}
      className={cn(
        'flex min-h-[64px] w-full items-center gap-1.5 rounded-lg border',
        'border-slate-200 bg-white px-1.5 py-1.5 text-left shadow-none',
        'transition-colors focus-visible:outline-none focus-visible:ring-2',
        'focus-visible:ring-blue-600 focus-visible:ring-offset-2',
        'md:min-h-[72px] md:px-2 lg:min-h-[76px]',
        available
          ? 'cursor-pointer hover:border-blue-300 hover:bg-blue-50/30'
          : 'cursor-not-allowed opacity-65',
        selected && 'border-blue-600 bg-blue-50 ring-1 ring-blue-600/20'
      )}
    >
      {imageFailed ? (
        <span
          aria-hidden="true"
          data-testid="product-category-image-fallback"
          className="h-8 w-8 shrink-0 rounded-lg bg-slate-100 md:h-10 md:w-10"
        />
      ) : (
        <Image
          src={category.imageSrc}
          width={48}
          height={48}
          alt=""
          aria-hidden="true"
          unoptimized={category.imageSrc.endsWith('.svg')}
          onError={() => setImageFailed(true)}
          className="h-8 w-8 shrink-0 object-contain md:h-10 md:w-10"
        />
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span
        className={cn(
          'block min-w-0 text-[11px]',
          'font-semibold leading-[1.1] text-slate-900 md:text-xs',
          selected && 'text-blue-700'
        )}
      >
        <span className="[overflow-wrap:anywhere]">{category.label}</span>
      </span>
      <span className="text-[10px] font-medium leading-tight text-slate-500 md:text-[11px]">
        {countLabel}
      </span>
      </span>
    </button>
  );
}
