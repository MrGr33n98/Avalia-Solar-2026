import * as React from 'react';
import Image from 'next/image';

import { useLocale } from '@/components/i18n/LocaleProvider';
import { discoveryCopy } from '@/lib/i18n/discovery-copy';
import { useCatalogUi } from '@/components/i18n/useCatalogUi';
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
  const labels = useCatalogUi();
  const { locale } = useLocale();
  const categoryLabels = {
    paineis: [labels.railPanels, labels.railPanels],
    inversores: [labels.railInverters, labels.railInverters],
    baterias: [labels.railBatteries, labels.railBatteries],
    estruturas: [labels.railMounting, labels.railMountingFull],
    carregadores: [labels.railChargers, labels.railChargersFull],
    cabos: [labels.railCables, labels.railCablesFull],
    microinversores: [labels.railMicroinverters, labels.railMicroinverters],
    kits: [labels.railKits, labels.railKits],
  } as const;
  const [label, name] = categoryLabels[category.key];
  const available = category.categoryId !== null;
  const countLabel =
    category.count === null
      ? (available ? discoveryCopy(locale).countUnknown : labels.railUnavailable)
      : (category.count === 1 ? labels.railCountOne : labels.railCountMany)
          .replace('{count}', new Intl.NumberFormat(locale).format(category.count));

  return (
    <button
      type="button"
      title={name}
      data-testid={`product-category-${category.key}`}
      aria-label={`${name}: ${countLabel}`}
      aria-pressed={selected}
      disabled={!available}
      onClick={() => onSelect(category)}
      className={cn(
        'flex min-h-[56px] w-full items-center gap-2 rounded-lg border',
        'border-transparent bg-slate-50 px-2 py-1.5 text-left shadow-none',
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
          className="h-9 w-9 shrink-0 rounded-lg bg-slate-100 md:h-11 md:w-11"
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
          className="h-9 w-9 shrink-0 object-contain md:h-11 md:w-11"
        />
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span
        className={cn(
          'block min-w-0 break-words text-[12px]',
          'font-semibold leading-tight text-slate-900 md:text-[12px]',
          selected && 'text-blue-700'
        )}
      >
        {label}
      </span>
      <span className="block min-w-0 truncate text-[10px] font-medium leading-tight text-slate-500 md:text-[11px]">
        {countLabel}
      </span>
      </span>
    </button>
  );
}
