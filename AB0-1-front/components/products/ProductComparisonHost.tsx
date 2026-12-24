'use client';

import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { toast } from 'sonner';
import {
  trackProductComparison,
  trackProductSelection,
} from '@/lib/products/product-comparison-events';
import { COMPARISON_STORAGE_KEY, parseStoredComparisonIds } from '@/lib/comparison/comparison-storage';
import { CommunicationSurfaceManager } from '@/lib/communication-surface-manager';
import { localeFromPath, internationalHome, publicNavigationPath } from '@/lib/i18n/routes';
import { BannerSlot } from '@/components/banners/BannerSlot';
import { useProductComparison } from '@/contexts/ProductComparisonContext';
import { useCompareCopy } from '@/components/i18n/useCompareCopy';
import { ComparisonDock } from '@/components/compare/dock/ComparisonDock';
import { ComparisonShell } from '@/components/compare/modal/ComparisonShell';

function subscribeCompanies(callback: () => void) {
  window.addEventListener('avalia:comparison-updated', callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener('avalia:comparison-updated', callback);
    window.removeEventListener('storage', callback);
  };
}

function companySelectionCount() {
  try {
    return parseStoredComparisonIds(localStorage.getItem(COMPARISON_STORAGE_KEY)).length;
  } catch {
    return 0;
  }
}

const Panel = dynamic(() => import('./ProductComparisonPanel').then(mod => mod.ProductComparisonPanel), {
  ssr: false,
});

export default function ProductComparisonHost() {
  const state = useProductComparison();
  const pathname = usePathname();
  const { t } = useCompareCopy();
  const trigger = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);
  const [interacting, setInteracting] = useState(false);

  const surface = useSyncExternalStore(
    CommunicationSurfaceManager.subscribe,
    () => CommunicationSurfaceManager.active,
    () => 'none'
  );
  const companyCount = useSyncExternalStore(subscribeCompanies, companySelectionCount, () => 0);

  const open = state?.open ?? false;
  useEffect(() => {
    if (!open) return;
    restoreFocus.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return CommunicationSurfaceManager.claim('comparison');
  }, [open]);

  const uiState = state?.uiState ?? 'empty';
  const selectedCount = state?.items.length ?? 0;
  const minimize = state?.minimize;

  // Shared policy: only auto-minimize single-item dock after 8s of inactivity
  useEffect(() => {
    if (uiState !== 'compact' || interacting || open || selectedCount !== 1 || !minimize) return;
    const timer = window.setTimeout(() => minimize(), 8000);
    return () => window.clearTimeout(timer);
  }, [uiState, interacting, open, selectedCount, minimize]);

  const ids = useMemo(() => (state ? state.items.map(item => item.id) : []), [state]);

  const handleDockImpression = useCallback(() => {
    if (!ids.length) return;
    trackProductSelection('comparison_dock_impression', ids, undefined, {
      dock_state: uiState,
      placement: 'comparison_dock',
    });
  }, [ids, uiState]);

  if (!state || !state.items.length) return null;

  const { items, setOpen, dismiss, restore, remove, clear, setSelected, replace, setDockMode } = state;
  const categoryIds = items.map(item => Number(item.categoryId));
  const firstCategoryId = categoryIds[0];
  const categoryId = Number.isSafeInteger(firstCategoryId) && firstCategoryId > 0 &&
    categoryIds.every(id => id === firstCategoryId) ? firstCategoryId : undefined;
  const heterogeneous =
    items.length >= 2 &&
    new Set(items.map(item => item.categoryId).filter(Boolean)).size > 1;
  const locale = localeFromPath(pathname);
  const path =
    locale && pathname ? pathname.slice(internationalHome(locale).length) || '/' : pathname;
  const productRoute = path === '/products' || path?.startsWith('/products/');
  const showDock =
    path !== '/products/compare' &&
    surface === 'none' &&
    !open &&
    (productRoute || companyCount === 0 || uiState !== 'minimized');
  const catalogHref =
    publicNavigationPath('/products', locale) + (categoryId ? '?category_id=' + categoryId : '');

  const handleOpenCompare = () => {
    trackProductSelection('comparison_dock_clicked', ids, undefined, {
      dock_state: uiState,
      placement: 'comparison_dock',
    });
    setOpen(true);
  };

  const handleCloseModal = () => {
    trackProductComparison('comparison_modal_closed', ids, { dock_state: 'dismissed' });
    setOpen(false);
  };

  const handleMinimizeModal = () => {
    trackProductSelection('comparison_dock_minimized', ids, undefined, {
      dock_state: 'minimized',
    });
    state.minimize();
  };

  return (
    <>
      {showDock && (
        <ComparisonDock
          domain="product"
          items={items.map(item => ({
            id: item.id,
            name: item.name || String(item.id),
            imageUrl: item.imageUrl,
            brandName: item.brandName,
            brandLogoUrl: item.brandLogoUrl,
          }))}
          uiState={uiState}
          heterogeneous={heterogeneous}
          catalogHref={catalogHref}
          compareTriggerRef={trigger}
          onCompare={handleOpenCompare}
          onExpandToggle={() => {
            if (uiState !== 'expanded') {
              trackProductSelection('comparison_dock_expanded', ids, undefined, {
                dock_state: 'expanded',
              });
              setDockMode('expanded');
            } else {
              setDockMode('compact');
            }
          }}
          onMinimize={() => {
            trackProductSelection('comparison_dock_minimized', ids, undefined, {
              dock_state: 'minimized',
            });
            state.minimize();
          }}
          onRestore={restore}
          onDismiss={dismiss}
          onRemove={remove}
          onClear={() => {
            const snapshot = items.slice();
            clear();
            toast(t('Seleção limpa'), {
              action: { label: t('Desfazer'), onClick: () => state.restoreIfEmpty(snapshot) },
            });
          }}
          onImpression={handleDockImpression}
          onInteractChange={setInteracting}
          t={t}
        />
      )}

      <ComparisonShell
        open={open}
        onOpenChange={next => {
          if (!next) handleCloseModal();
          else setOpen(true);
        }}
        onMinimize={handleMinimizeModal}
        onClose={handleCloseModal}
        title={t('Comparar produtos')}
        description={t('Consulte os critérios técnicos lado a lado.')}
        selectionCount={items.length}
        minimizeLabel={t('Minimizar')}
        closeLabel={t('Fechar')}
        onCloseAutoFocus={event => {
          event.preventDefault();
          requestAnimationFrame(() => {
            if (CommunicationSurfaceManager.active !== 'none') return;
            const previous = restoreFocus.current;
            const target =
              previous?.isConnected && previous.getClientRects().length
                ? previous
                : document.querySelector<HTMLElement>('[data-testid="mobile-nav-compare"]') ||
                  document.querySelector<HTMLElement>('[data-testid="product-comparison-dock"] button');
            if (target instanceof HTMLElement && target.isConnected) target.focus();
          });
        }}
      >
        {open && (
          <Panel
            ids={ids}
            shellMode
            topBanner={
              <BannerSlot
                placement="compare_page_top"
                page="product_comparison"
                categoryId={categoryId}
                limit={1}
                className="mx-auto w-full min-w-0 max-w-[960px]"
                presentation="comparison-modal"
                fallback={
                  <section data-testid="comparison-institutional-banner" className="mx-auto flex w-full min-w-0 max-w-[960px] flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 sm:px-4">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{t('Institucional')}</p>
                      <p className="text-sm font-semibold text-slate-900">Avalia Solar</p>
                    </div>
                    <Link href={publicNavigationPath('/companies', locale)} onClick={() => setOpen(false)}
                      className="inline-flex min-h-[44px] max-w-full items-center rounded-lg border border-blue-200 bg-white px-3 text-xs font-semibold text-blue-700 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
                      {t('Encontrar fornecedores')}
                    </Link>
                  </section>
                }
                showDisclosure
                showLoadingSkeleton={false}
                lazy={false}
              />
            }
            onRemove={remove}
            onAdd={product =>
              setSelected(
                {
                  id: product.id,
                  name: product.name,
                  categoryId: product.category_id ?? product.category?.id,
                  imageUrl: product.image_url,
                  brandName: product.brand?.name,
                  brandLogoUrl: product.brand?.logo_url ?? undefined,
                },
                true
              )
            }
            onReplace={(id, product) => {
              replace(id, {
                id: product.id,
                name: product.name,
                categoryId: product.category_id ?? product.category?.id,
                imageUrl: product.image_url,
                brandName: product.brand?.name,
                brandLogoUrl: product.brand?.logo_url ?? undefined,
              });
              trackProductSelection(
                'product_comparison_replaced',
                ids.map(existing => (existing === id ? product.id : existing)),
                product.id
              );
            }}
            onRequestQuote={() => setOpen(false)}
          />
        )}
      </ComparisonShell>
    </>
  );
}
