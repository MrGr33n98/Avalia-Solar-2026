'use client';

import { useRef } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { localeFromPath, internationalHome, publicNavigationPath } from '@/lib/i18n/routes';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { BannerSlot } from '@/components/banners/BannerSlot';
import { useProductComparison } from '@/contexts/ProductComparisonContext';
import { useCompareCopy } from '@/components/i18n/useCompareCopy';

const Panel = dynamic(() => import('./ProductComparisonPanel').then(mod => mod.ProductComparisonPanel), { ssr: false });

export default function ProductComparisonHost() {
  const state = useProductComparison();
  const pathname = usePathname();
  const { t } = useCompareCopy();
  const trigger = useRef<HTMLButtonElement>(null);
  if (!state || !state.items.length) return null;
  const { items, open, setOpen, remove, clear, setSelected } = state;
  const ids = items.map(item => item.id);
  const categoryId = items.every(item => item.categoryId === items[0].categoryId) ? items[0].categoryId : undefined;
  const locale = localeFromPath(pathname);
  const path = locale && pathname ? pathname.slice(internationalHome(locale).length) || '/' : pathname;
  const catalogHref = publicNavigationPath('/products', locale) + (categoryId ? '?category_id=' + categoryId : '');
  return <>
    {path !== '/products/compare' && <aside aria-label={t('Comparar produtos')} data-testid="product-comparison-dock"
      className="fixed left-3 right-[5rem] bottom-[calc(var(--mobile-nav-height,4rem)+env(safe-area-inset-bottom)+16px)] z-[60] mx-auto max-w-xl rounded-xl border bg-white/95 px-2 py-2 shadow-lg backdrop-blur md:inset-x-3 md:bottom-6 md:px-3">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span aria-live="polite" className="flex-1 text-xs font-semibold">{t('{count} de 4 produtos', { count: items.length })}</span>
        <Button size="sm" variant="ghost" onClick={clear}>{t('Limpar')}</Button>
        {items.length < 2
          ? <Button asChild size="sm" variant="outline"><Link href={catalogHref}>{t('Explorar produtos')}</Link></Button>
          : <Button ref={trigger} size="sm" onClick={() => setOpen(true)}>{t('Comparar produtos')}</Button>}
      </div>
      <div className="flex flex-wrap gap-1 pt-1">
        {items.map(item => <Button key={item.id} size="sm" variant="outline" className="max-w-[45%] min-w-0" onClick={() => remove(item.id)} aria-label={t('Remover {name}', { name: item.name || String(item.id) })}><span className="truncate">{item.name || String(item.id)}</span><span aria-hidden="true">×</span></Button>)}
      </div>
    </aside>}
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent hideCloseButton className="flex h-[100dvh] max-h-[100dvh] w-full max-w-[1280px] flex-col overflow-y-auto p-3 sm:h-auto sm:max-h-[90dvh] sm:p-4"
        onCloseAutoFocus={event => { if (trigger.current) { event.preventDefault(); trigger.current.focus(); } }}>
        {open && <BannerSlot placement="compare_page_top" page="product_comparison" categoryId={categoryId} limit={3} showDisclosure showLoadingSkeleton={false} lazy={false} />}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-white py-2">
          <div><DialogTitle>{t('Comparar produtos')}</DialogTitle><DialogDescription>{t('Consulte os critérios técnicos lado a lado.')}</DialogDescription></div>
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>{t('Fechar')}</Button>
        </div>
        {open && <Panel ids={ids} onRemove={remove} onAdd={product => setSelected({ id: product.id, name: product.name, categoryId: product.category_id ?? product.category?.id }, true)} onRequestQuote={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  </>;
}
