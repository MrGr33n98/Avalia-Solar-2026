'use client';

import Link from 'next/link';
import { ArrowLeftRight, ExternalLink, X } from 'lucide-react';
import type { Product } from '@/lib/api';
import { buildProductPath } from '@/lib/slug';
import { FavoriteButton } from '@/components/favorites/FavoriteButton';
import { ProductBrandIdentity, ProductThumbnail } from '@/components/products/ProductVisualIdentity';
import { MARKETPLACE_UI } from '@/lib/products/marketplace-ui';

function formatPriceBRL(price: unknown): string | null {
  const numeric = typeof price === 'number' ? price : typeof price === 'string' ? Number(price) : NaN;
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  try {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      maximumFractionDigits: 0,
    }).format(numeric);
  } catch {
    return null;
  }
}

interface ProductComparisonCardProps {
  product: Product;
  hasCriteria: boolean;
  coverage?: { reported: number; total: number };
  onReplace?: (id: number) => void;
  onRemove?: (id: number) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

/**
 * Compact horizontal Product Identity Card (V4.1: M04, M05, M06, M07, M08).
 * Places thumbnail beside brand/name/SKU/price for >= 35% height reduction on WebApp
 * while maintaining 44x44 touch targets and zero overlap with the thumbnail.
 */
export function ProductComparisonCard({
  product,
  hasCriteria,
  coverage,
  onReplace,
  onRemove,
  t,
}: ProductComparisonCardProps) {
  const formattedPrice = formatPriceBRL(product.price);

  return (
    <div
      className={
        'flex min-w-0 flex-col justify-between p-2 sm:p-3 ' +
        (hasCriteria ? 'border-l border-slate-200/80' : '')
      }
    >
      {/* Top micro-toolbar: zero overlap with thumbnail */}
      <div className="mb-1 flex min-w-0 flex-col items-start gap-0.5 lg:flex-row lg:items-center lg:justify-between">
        <span
          className={
            'inline-flex max-w-full shrink-0 break-words rounded-full px-2 py-0.5 text-[11px] font-medium ' +
            (coverage && coverage.reported > 0
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-slate-100 text-slate-600')
          }
        >
          {coverage && coverage.total > 0 && coverage.reported > 0
            ? t('{reported}/{total} specs', {
                reported: coverage.reported,
                total: coverage.total,
              })
            : t('Ficha técnica pendente')}
        </span>

        <div className="flex w-full flex-wrap items-center lg:w-auto">
          <FavoriteButton
            favoritableType="Product"
            favoritableId={product.id}
            source="product_comparison"
            className="h-[44px] w-[44px] text-slate-500"
          />
          {onReplace && (
            <button
              type="button"
              onClick={() => onReplace(product.id)}
              aria-label={t('Substituir {name}', { name: product.name })}
              title={t('Substituir')}
              className="flex h-[44px] w-[44px] items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <ArrowLeftRight className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          )}
          {onRemove && (
            <button
              type="button"
              onClick={() => onRemove(product.id)}
              aria-label={t('Remover {name}', { name: product.name })}
              title={t('Remover')}
              className="flex h-[44px] w-[44px] items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <X className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Horizontal compact identity (M04, M05, M06, M07) */}
      <div className="flex min-w-0 flex-col items-center gap-1 lg:flex-row lg:items-start lg:gap-2.5">
        <ProductThumbnail
          product={product}
          className="h-[48px] w-[48px] shrink-0 sm:h-[56px] sm:w-[56px]"
        />
        <div className="w-full min-w-0 flex-1">
          <ProductBrandIdentity
            brand={product.brand}
            fallbackName={product.company?.name}
            showFallback
          />
          <p
            title={product.name}
            className="mt-0.5 line-clamp-3 break-words text-[12px] font-semibold leading-[18px] text-slate-950 sm:text-[14px] sm:leading-[20px]"
          >
            {product.name}
          </p>
          {product.sku && (
            <p title={product.sku} className="truncate text-[11px] leading-[16px] text-slate-500">
              {product.sku}
            </p>
          )}
          <div className="mt-1 flex flex-wrap items-center justify-between gap-1.5">
            {formattedPrice && (
              <p className={MARKETPLACE_UI.price + ' text-slate-950'}>{formattedPrice}</p>
            )}
            <Link
              className="inline-flex min-h-[44px] items-center gap-0.5 text-[12px] font-medium text-blue-700 hover:underline"
              href={buildProductPath(product.id, product.name)}
            >
              <span>{t('Ver produto')}</span>
              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

