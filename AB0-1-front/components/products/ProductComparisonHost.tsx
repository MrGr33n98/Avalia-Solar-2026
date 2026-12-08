'use client';

import { useEffect, useRef, useSyncExternalStore, useState } from 'react';
import { ChevronDown, ChevronUp, X, Plus } from 'lucide-react';
import { MARKETPLACE_UI } from '@/lib/products/marketplace-ui';
import { trackProductSelection } from '@/lib/products/product-comparison-events';
import { ProductThumbnail, ProductBrandIdentity } from './ProductVisualIdentity';
import { COMPARISON_STORAGE_KEY, parseStoredComparisonIds } from '@/lib/comparison/comparison-storage';
import { CommunicationSurfaceManager } from '@/lib/communication-surface-manager';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { localeFromPath, internationalHome, publicNavigationPath } from '@/lib/i18n/routes';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { BannerSlot } from '@/components/banners/BannerSlot';
import { useProductComparison } from '@/contexts/ProductComparisonContext';
import { toast } from 'sonner';
import { useCompareCopy } from '@/components/i18n/useCompareCopy';

function subscribeCompanies(callback: () => void) {
  window.addEventListener('avalia:comparison-updated', callback);
  window.addEventListener('storage', callback);
  return () => { window.removeEventListener('avalia:comparison-updated', callback); window.removeEventListener('storage', callback); };
}
function companySelectionCount() {
  try { return parseStoredComparisonIds(localStorage.getItem(COMPARISON_STORAGE_KEY)).length; } catch { return 0; }
}

const Panel = dynamic(() => import('./ProductComparisonPanel').then(mod => mod.ProductComparisonPanel), { ssr: false });

export default function ProductComparisonHost() {
  const state = useProductComparison();
  const pathname = usePathname();
  const { t } = useCompareCopy();
  const trigger = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);
  const [interacting, setInteracting] = useState(false);
  const surface = useSyncExternalStore(CommunicationSurfaceManager.subscribe, () => CommunicationSurfaceManager.active, () => 'none');
  const companyCount = useSyncExternalStore(subscribeCompanies, companySelectionCount, () => 0);
  const open = state?.open ?? false;
  useEffect(() => {
    if (!open) return;
    restoreFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return CommunicationSurfaceManager.claim('comparison');
  }, [open]);
  const mode = state?.dockMode;
  const selectedCount = state?.items.length ?? 0;
  const setMode = state?.setDockMode;
  useEffect(() => {
    if (mode !== 'compact' || interacting || open || selectedCount === 0 || selectedCount >= 2 || !setMode) return;
    const timer = window.setTimeout(() => setMode('minimized'), 5000);
    return () => window.clearTimeout(timer);
  }, [mode, interacting, open, selectedCount, setMode]);
  if (!state || !state.items.length) return null;
  const { items, setOpen, remove, clear, setSelected, replace, dockMode, setDockMode } = state;
  const ids = items.map(item => item.id);
  const categoryId = items.every(item => item.categoryId === items[0].categoryId) ? items[0].categoryId : undefined;
  const locale = localeFromPath(pathname);
  const path = locale && pathname ? pathname.slice(internationalHome(locale).length) || '/' : pathname;
  const productRoute = path === '/products' || path?.startsWith('/products/');
  const showDock = productRoute || companyCount === 0 || dockMode !== 'minimized';
  const catalogHref = publicNavigationPath('/products', locale) + (categoryId ? '?category_id=' + categoryId : '');
  return <>
    {path !== '/products/compare' && showDock && !open && surface === 'none' && <aside aria-label={t('Comparar produtos')} data-testid="product-comparison-dock"
      data-dock-mode={dockMode}
      onPointerEnter={() => setInteracting(true)} onPointerLeave={() => setInteracting(false)}
      onFocusCapture={() => setInteracting(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setInteracting(false); }}
      className={(dockMode === 'minimized' ? 'hidden md:block p-0 ' : 'p-[8px] ') + "fixed left-3 right-[5rem] bottom-[calc(var(--mobile-nav-height,76px)+var(--safe-area-inset-bottom,0px)+12px)] z-[60] mx-auto max-w-xl md:inset-x-3 md:bottom-6 " + MARKETPLACE_UI.dockSurface}>
      {dockMode === 'minimized' ? <button type="button" className="flex h-11 w-full items-center justify-between gap-2 px-2 text-xs font-semibold" onClick={() => setDockMode('compact')}>
        <span>{t('{count} de 4 produtos', { count: items.length })}</span><ChevronUp className="h-4 w-4" aria-hidden="true" />
      </button> : <>
        <div className="flex min-w-0 items-center gap-1">
          <div className="flex shrink-0 -space-x-1" aria-hidden="true">
            {items.slice(0, 2).map((item, index) => <ProductThumbnail key={item.id} product={{ id: item.id, name: item.name, image_url: item.imageUrl }} className={MARKETPLACE_UI.thumbnail + " border border-white " + (index > 0 ? "hidden min-[430px]:flex" : "")} />)}
          </div>
          <button type="button" className="flex h-11 min-w-0 flex-1 items-center gap-1 text-left text-xs font-semibold" aria-expanded={dockMode === 'expanded'} aria-label={t('Gerenciar seleção')} onClick={() => { if (dockMode !== 'expanded') trackProductSelection('comparison_dock_expanded', ids); setDockMode(dockMode === 'expanded' ? 'compact' : 'expanded'); }}><span aria-live="polite" className="min-w-0">{items.length}/4</span><ChevronUp className="h-3 w-3 shrink-0" aria-hidden="true" /></button>
          {items.length >= 2 ? <button ref={trigger} type="button" className="h-[44px] shrink-0 rounded-lg bg-blue-600 px-2 text-[12px] font-semibold text-white" onClick={() => setOpen(true)}>{t('Comparar')}</button> :
            <Link href={catalogHref} aria-label={t('Explorar produtos')} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border"><Plus className="h-4 w-4" aria-hidden="true" /></Link>}
          <button type="button" className="flex h-[44px] w-[44px] shrink-0 items-center justify-center text-slate-600" aria-label={t('Minimizar')} onClick={() => { trackProductSelection('comparison_dock_minimized', ids); setDockMode('minimized'); }}><ChevronDown className="h-4 w-4" aria-hidden="true" /></button>
        </div>
        {dockMode === 'expanded' && <div className="mt-2 border-t pt-2">
          <div className="grid max-h-[144px] grid-cols-1 sm:grid-cols-2 gap-2 overflow-y-auto overscroll-contain">
            {items.map(item => <div key={item.id} className="flex min-w-0 items-center gap-1 rounded-lg border p-1">
              <ProductThumbnail product={{ id: item.id, name: item.name, image_url: item.imageUrl }} className="h-9 w-9" />
              <div className="min-w-0 flex-1"><ProductBrandIdentity brand={item.brandName ? { name: item.brandName, logo_url: item.brandLogoUrl } : undefined} /><p className="truncate text-xs font-medium">{item.name || String(item.id)}</p></div>
              <button type="button" className="flex h-11 w-11 shrink-0 items-center justify-center" onClick={() => remove(item.id)} aria-label={t('Remover {name}', { name: item.name || String(item.id) })}><X className="h-4 w-4" aria-hidden="true" /></button>
            </div>)}
          </div>
          <div className="mt-1 flex items-center justify-between gap-2"><button type="button" className="h-11 px-2 text-xs text-slate-600" onClick={() => { const snapshot = items.slice(); clear(); toast(t('Seleção limpa'), { action: { label: t('Desfazer'), onClick: () => state.restoreIfEmpty(snapshot) } }); }}>{t('Limpar')}</button><Link href={catalogHref} className="flex h-11 items-center px-2 text-xs font-semibold text-blue-700">{t('Explorar produtos')}</Link></div>
        </div>}
      </>}
    </aside>}
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        hideCloseButton
        className="flex h-[100dvh] max-h-[100dvh] w-full max-w-[1280px] flex-col gap-0 overflow-hidden rounded-none border-0 bg-white p-0 pl-0 pr-0 pt-0 pb-0 sm:h-auto sm:max-h-[90dvh] sm:rounded-2xl sm:border sm:border-slate-200/80 sm:pl-0 sm:pr-0"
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
        <header className="flex min-h-[52px] shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-3 pt-[max(8px,var(--sat))] pb-2 sm:px-6 sm:py-3">
          <div className="min-w-0 flex-1">
            <DialogTitle className={"truncate text-slate-950 " + MARKETPLACE_UI.modalTitle}>
              {t('Comparar produtos')}
            </DialogTitle>
            <DialogDescription className="sr-only sm:not-sr-only sm:mt-0.5 sm:text-xs sm:text-slate-500">
              {t('Consulte os critérios técnicos lado a lado.')}
            </DialogDescription>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => {
                trackProductSelection('comparison_dock_minimized', ids);
                setDockMode('minimized');
                setOpen(false);
              }}
              aria-label={t('Minimizar')}
              title={t('Minimizar')}
              className="flex h-[44px] w-[44px] items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <ChevronDown className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t('Fechar')}
              title={t('Fechar')}
              className="flex h-[44px] w-[44px] items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </header>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {open && (
            <Panel
              ids={ids}
              shellMode
              topBanner={
                <BannerSlot
                  placement="compare_page_top"
                  page="product_comparison"
                  categoryId={categoryId}
                  limit={3}
                  className="mx-auto w-full max-w-[1050px]"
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
        </div>
      </DialogContent>
    </Dialog>
  </>;
}
