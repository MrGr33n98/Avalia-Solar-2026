'use client';

import { useProductImage } from '@/hooks/useProductImage';
import { useCompareCopy } from '@/components/i18n/useCompareCopy';
import { MARKETPLACE_UI } from '@/lib/products/marketplace-ui';
import { Building2, Package } from 'lucide-react';

export function ProductThumbnail({
  product,
  className = '',
}: {
  product: { id: number; name: string; image_url?: string | null; image_urls?: string[] | null };
  className?: string;
}) {
  const { src, onError } = useProductImage(product);
  const { t } = useCompareCopy();
  return (
    <span
      className={
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-50/90 ' +
        className
      }
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={product.name}
          loading="lazy"
          decoding="async"
          onError={onError}
          className="h-full w-full object-contain p-1"
        />
      ) : (
        <span role="img" aria-label={t('Imagem indisponível')} className="text-slate-400">
          <Package size={22} aria-hidden="true" />
        </span>
      )}
    </span>
  );
}

export function ProductBrandIdentity({
  brand,
  fallbackName,
  showFallback = false,
}: {
  brand?: { name: string; logo_url?: string | null; initials?: string } | null;
  fallbackName?: string | null;
  showFallback?: boolean;
}) {
  const { t } = useCompareCopy();
  const resolvedName = brand?.name?.trim() || fallbackName?.trim() || '';
  const { src, onError } = useProductImage({
    id: resolvedName,
    image_url: brand?.name ? brand?.logo_url : undefined,
  });

  if (!resolvedName && !showFallback) return null;

  if (!resolvedName) {
    return (
      <span className={'flex min-w-0 items-center gap-1.5 text-slate-500 ' + MARKETPLACE_UI.metadata}>
        <span
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-400 sm:h-6 sm:w-6"
          aria-hidden="true"
        >
          <Building2 className="h-3 w-3" />
        </span>
        <span className="truncate">{t('Fabricante não informado')}</span>
      </span>
    );
  }

  const initials =
    brand?.initials ||
    resolvedName
      .split(/\s+/)
      .slice(0, 2)
      .map(part => part[0])
      .join('')
      .toUpperCase();

  return (
    <span className={'flex min-w-0 items-center gap-1.5 text-slate-600 ' + MARKETPLACE_UI.metadata}>
      <span
        className="flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-white text-[10px] font-semibold text-slate-700 sm:h-6 sm:w-6"
        aria-hidden="true"
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            onError={onError}
            className="h-full w-full object-contain p-0.5"
          />
        ) : (
          initials
        )}
      </span>
      <span className="truncate font-medium">{resolvedName}</span>
    </span>
  );
}
