'use client';

import type { ReactNode } from 'react';
import { useProductImage } from '@/hooks/useProductImage';
import { useCompareCopy } from '@/components/i18n/useCompareCopy';
import { MARKETPLACE_UI } from '@/lib/products/marketplace-ui';
import { resolveProductIllustrativeFallback } from '@/lib/products/solar-panel-visual-engine';
import type { ProductSpecification } from '@/lib/api';
import { Building2, Package } from 'lucide-react';
import { cn } from '@/lib/utils';

export function ProductThumbnail({
  product,
  className = '',
}: {
  product: {
    id: number;
    name: string;
    image_url?: string | null;
    image_urls?: string[] | null;
    specs?: ProductSpecification[] | null;
    categories?: Array<{ name?: string | null; seo_url?: string | null }> | null;
    category?: { name?: string | null; seo_url?: string | null } | null;
    product_type?: string | null;
  };
  className?: string;
}) {
  const { src: officialSrc, onError } = useProductImage(product);
  const illustrative = !officialSrc ? resolveProductIllustrativeFallback(product) : null;
  const resolvedSrc = officialSrc || illustrative?.src || '';
  const { t } = useCompareCopy();
  return (
    <span
      className={
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-50/90 ' +
        className
      }
    >
      {resolvedSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={resolvedSrc}
          alt={illustrative ? illustrative.alt : product.name}
          loading="lazy"
          decoding="async"
          onError={officialSrc ? onError : undefined}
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

/**
 * Brand Identity V2 horizontal header for ProductCard (W7).
 * - Fixed 44px height, horizontal brand logo left (104x26 desktop / 80x22 PWA), action slot right.
 * - Never uses a circular logo container and never substitutes supplier logos automatically.
 */
export function ProductBrandHeader({
  brand,
  action,
  compact = false,
  className = '',
}: {
  brand?: { name: string; logo_url?: string | null; initials?: string } | null;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}) {
  const brandName = brand?.name?.trim() || '';
  const { src, onError } = useProductImage({
    id: brandName || 'brand-placeholder',
    image_url: brandName ? brand?.logo_url : undefined,
  });

  return (
    <div
      data-testid="product-brand-header"
      className={cn(
        'flex h-11 w-full items-center justify-between gap-2 border-b border-slate-100 bg-white px-2.5 sm:px-3',
        className
      )}
    >
      <div className="flex min-w-0 flex-1 items-center">
        {compact ? (
          <ProductBrandIdentity brand={brand} showFallback />
        ) : src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={brandName}
            loading="lazy"
            decoding="async"
            onError={onError}
            className="h-[22px] max-w-[80px] w-auto object-contain object-left sm:h-[26px] sm:max-w-[104px]"
          />
        ) : brandName ? (
          <span className="truncate text-xs font-semibold tracking-tight text-slate-800 sm:text-[13px]">
            {brandName}
          </span>
        ) : (
          <span className="truncate text-[11px] font-medium text-slate-400">
            Marca em curadoria
          </span>
        )}
      </div>
      {action ? <div className="flex shrink-0 items-center">{action}</div> : null}
    </div>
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
