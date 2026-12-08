'use client';

import { useEffect, useRef, type RefObject } from 'react';
import Link from 'next/link';
import { ArrowLeftRight, ChevronDown, ChevronUp, Minus, Plus, X } from 'lucide-react';
import { ProductBrandIdentity, ProductThumbnail } from '@/components/products/ProductVisualIdentity';
import {
  COMPARISON_DOCK_TOKENS,
  getComparisonDockCopy,
  type ComparisonDomain,
} from '../core/comparison-tokens';
import type { ComparisonUiState } from '../core/comparison-state-machine';
import { cn } from '@/lib/utils';

export interface ComparisonDockItem {
  id: number;
  name: string;
  imageUrl?: string | null;
  brandName?: string | null;
  brandLogoUrl?: string | null;
}

interface ComparisonDockProps {
  domain: ComparisonDomain;
  items: ComparisonDockItem[];
  maxItems?: number;
  uiState: ComparisonUiState;
  family?: string;
  heterogeneous?: boolean;
  catalogHref: string;
  compareTriggerRef?: RefObject<HTMLButtonElement>;
  onCompare: () => void;
  onExpandToggle: () => void;
  onMinimize: () => void;
  onRestore: () => void;
  onDismiss: () => void;
  onRemove: (id: number) => void;
  onClear: () => void;
  onImpression?: () => void;
  onInteractChange?: (interacting: boolean) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

/**
 * Unified Comparison Dock V4.1 (WebApp + PWA).
 * Implements dynamic copy, dual thumbnails on mobile (>=360px), prominent blue CTA,
 * single expand/collapse toggle, distinct minimize vs dismiss actions,
 * and IntersectionObserver-qualified impression tracking.
 */
export function ComparisonDock({
  domain,
  items,
  maxItems = 4,
  uiState,
  family,
  heterogeneous = false,
  catalogHref,
  compareTriggerRef,
  onCompare,
  onExpandToggle,
  onMinimize,
  onRestore,
  onDismiss,
  onRemove,
  onClear,
  onImpression,
  onInteractChange,
  t,
}: ComparisonDockProps) {
  const dockRef = useRef<HTMLElement>(null);
  const impressionSignatureRef = useRef<string>('');
  const count = items.length;
  const copy = getComparisonDockCopy({ domain, count, family, heterogeneous });
  const canCompare = count >= 2;

  useEffect(() => {
    if (
      !onImpression ||
      count === 0 ||
      (uiState !== 'compact' && uiState !== 'expanded' && uiState !== 'minimized')
    ) {
      return;
    }
    const signature = `${domain}:${uiState}:${items.map(i => i.id).join(',')}`;
    if (impressionSignatureRef.current === signature) return;

    const el = dockRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === 'undefined') {
      impressionSignatureRef.current = signature;
      onImpression();
      return;
    }

    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.5)) {
          impressionSignatureRef.current = signature;
          onImpression();
          observer.disconnect();
        }
      },
      { threshold: 0.5 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [domain, uiState, items, count, onImpression]);

  if (count === 0 || uiState === 'empty' || uiState === 'dismissed' || uiState === 'suspended' || uiState === 'modal_open' || uiState === 'full_page') {
    return null;
  }

  if (uiState === 'minimized') {
    return (
      <aside
        ref={dockRef}
        aria-label={t('Comparar produtos')}
        data-testid="product-comparison-dock"
        data-dock-mode="minimized"
        className={cn(
          'fixed bottom-[calc(var(--mobile-nav-height,76px)+var(--safe-area-inset-bottom,0px)+10px)] right-3 z-[60] md:bottom-6 md:right-6',
          COMPARISON_DOCK_TOKENS.minimizedSurface
        )}
      >
        <button
          type="button"
          onClick={onRestore}
          className="flex h-[44px] items-center gap-2 px-3.5 text-[13px] font-semibold text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-full"
          aria-label={t('Restaurar comparação')}
        >
          <ArrowLeftRight className="h-4 w-4 text-blue-600" aria-hidden="true" />
          <span className="tabular-nums">{t(copy.minimizedLabel)}</span>
          <ChevronUp className="h-4 w-4 text-slate-500" aria-hidden="true" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      ref={dockRef}
      aria-label={t('Comparar produtos')}
      data-testid="product-comparison-dock"
      data-dock-mode={uiState}
      onPointerEnter={() => onInteractChange?.(true)}
      onPointerLeave={() => onInteractChange?.(false)}
      onFocusCapture={() => onInteractChange?.(true)}
      onBlurCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          onInteractChange?.(false);
        }
      }}
      className={cn(
        'fixed inset-x-3 bottom-[calc(var(--mobile-nav-height,76px)+var(--safe-area-inset-bottom,0px)+10px)] z-[60] mx-auto w-auto max-w-[640px] p-2 sm:p-3 md:inset-x-6 md:bottom-6',
        COMPARISON_DOCK_TOKENS.surface
      )}
    >
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        {/* Dual thumbnails visible on mobile >= 360px (D03, D08) */}
        <div className="flex shrink-0 -space-x-2" aria-hidden="true">
          {items.slice(0, 2).map((item, index) => (
            <ProductThumbnail
              key={item.id}
              product={{ id: item.id, name: item.name, image_url: item.imageUrl }}
              className={cn(
                'h-[36px] w-[36px] rounded-xl border-2 border-white shadow-sm sm:h-[42px] sm:w-[42px]',
                index === 1 && 'hidden min-[360px]:flex'
              )}
            />
          ))}
          {count > 2 && (
            <span className="hidden h-[36px] w-[36px] items-center justify-center rounded-xl border-2 border-white bg-slate-100 text-[11px] font-bold text-slate-700 shadow-sm sm:flex sm:h-[42px] sm:w-[42px]">
              +{count - 2}
            </span>
          )}
        </div>

        {/* Dynamic contextual title + benefit subtitle + single expand trigger (D02, D05, D06, D07) */}
        <button
          type="button"
          onClick={onExpandToggle}
          aria-expanded={uiState === 'expanded'}
          aria-label={t('Gerenciar seleção')}
          className="flex min-h-[44px] min-w-0 flex-1 flex-col justify-center rounded-lg px-1 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <span
              aria-live="polite"
              className="truncate text-[13px] font-semibold leading-[18px] text-slate-950 sm:text-[15px] sm:leading-[20px]"
            >
              {t(copy.title)}
            </span>
            <span className="hidden shrink-0 rounded-full bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-blue-700 sm:inline-flex">
              {count}/{maxItems}
            </span>
            {uiState === 'expanded' ? (
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            )}
          </span>
          <span className="truncate text-[11px] leading-[15px] text-slate-500 sm:text-[12px] sm:leading-[16px]">
            {t(copy.subtitle)}
          </span>
        </button>

        {/* Primary institutional blue CTA (D01, D04) */}
        <div className="flex shrink-0 items-center gap-1">
          {canCompare ? (
            <button
              ref={compareTriggerRef}
              type="button"
              onClick={onCompare}
              className={COMPARISON_DOCK_TOKENS.primaryCta}
            >
              <ArrowLeftRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t(copy.ctaLabel)}</span>
            </button>
          ) : (
            <Link href={catalogHref} className={COMPARISON_DOCK_TOKENS.primaryCta}>
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t(copy.ctaLabel)}</span>
            </Link>
          )}

          {/* Distinct Minimize vs Dismiss controls */}
          <button
            type="button"
            onClick={onMinimize}
            aria-label={t('Minimizar')}
            title={t('Minimizar')}
            className={COMPARISON_DOCK_TOKENS.iconButton}
          >
            <Minus className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={t('Fechar barra de comparação')}
            title={t('Fechar')}
            className={cn(COMPARISON_DOCK_TOKENS.iconButton, 'hidden sm:flex')}
          >
            <X className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Expanded management drawer */}
      {uiState === 'expanded' && (
        <div className="mt-2.5 border-t border-slate-200/80 pt-2.5">
          <div className="grid max-h-[168px] grid-cols-1 gap-2 overflow-y-auto overscroll-contain sm:grid-cols-2">
            {items.map(item => (
              <div
                key={item.id}
                className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-1.5"
              >
                <ProductThumbnail
                  product={{ id: item.id, name: item.name, image_url: item.imageUrl }}
                  className="h-10 w-10"
                />
                <div className="min-w-0 flex-1">
                  <ProductBrandIdentity
                    brand={
                      item.brandName
                        ? { name: item.brandName, logo_url: item.brandLogoUrl }
                        : undefined
                    }
                  />
                  <p className="truncate text-xs font-semibold text-slate-900">
                    {item.name || String(item.id)}
                  </p>
                </div>
                <button
                  type="button"
                  className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                  onClick={() => onRemove(item.id)}
                  aria-label={t('Remover {name}', { name: item.name || String(item.id) })}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <button
              type="button"
              className="min-h-[44px] rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              onClick={onClear}
            >
              {t('Limpar')}
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="min-h-[44px] rounded-lg px-2.5 text-xs font-medium text-slate-500 hover:bg-slate-100 sm:hidden"
                onClick={onDismiss}
              >
                {t('Ocultar')}
              </button>
              <Link
                href={catalogHref}
                className="flex min-h-[44px] items-center rounded-lg px-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
              >
                {t('Explorar produtos')}
              </Link>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}

