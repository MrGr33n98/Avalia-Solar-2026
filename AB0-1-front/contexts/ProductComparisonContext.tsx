'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { localeFromPath, internationalHome } from '@/lib/i18n/routes';
import { changeComparisonSelection, replaceComparisonProduct, parseComparisonSelection, PRODUCT_COMPARISON_STORAGE_KEY, type ComparisonProduct } from '@/lib/products/comparison-selection';

const ProductComparisonHost = dynamic(() => import('@/components/products/ProductComparisonHost'), { ssr: false, loading: () => null });

export type ProductDockMode = 'minimized' | 'compact' | 'expanded';
type ComparisonState = {
  dockMode: ProductDockMode;
  setDockMode: (mode: ProductDockMode) => void;
  items: ComparisonProduct[];
  ready: boolean;
  setSelected: (product: ComparisonProduct, checked: boolean) => void;
  replace: (id: number, product: ComparisonProduct) => void;
  remove: (id: number) => void;
  clear: () => void;
  restoreIfEmpty: (snapshot: ComparisonProduct[]) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
};
const Context = createContext<ComparisonState | null>(null);

export function useProductComparison() {
  return useContext(Context);
}

export function ProductComparisonProvider({ children, enabled = process.env.NEXT_PUBLIC_PRODUCT_COMPARISON_MODAL_V1 === 'true' }: { children: ReactNode; enabled?: boolean }) {
  const pathname = usePathname();
  const [items, setItems] = useState<ComparisonProduct[]>([]);
  const [ready, setReady] = useState(false);
  const [open, setOpenState] = useState(false);
  const [dockMode, setDockMode] = useState<ProductDockMode>('minimized');

  useEffect(() => {
    if (!enabled) return;
    try { setItems(parseComparisonSelection(sessionStorage.getItem(PRODUCT_COMPARISON_STORAGE_KEY))); } catch { /* storage can be unavailable */ }
    setReady(true);
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !ready) return;
    try { sessionStorage.setItem(PRODUCT_COMPARISON_STORAGE_KEY, JSON.stringify(items)); } catch { /* in-memory selection remains available */ }
  }, [enabled, ready, items]);

  useEffect(() => { setOpenState(false); setDockMode('minimized'); }, [pathname]);
  useEffect(() => { if (items.length < 2) setOpenState(false); }, [items.length]);

  const setSelected = useCallback((product: ComparisonProduct, checked: boolean) => {
    setItems(previous => changeComparisonSelection(previous, product, checked));
    if (checked) setDockMode('compact');
  }, []);
  const replace = useCallback((id: number, product: ComparisonProduct) => setItems(previous => replaceComparisonProduct(previous, id, product)), []);
  const remove = useCallback((id: number) => setItems(previous => previous.filter(item => item.id !== id)), []);
  const clear = useCallback(() => { setItems([]); setOpenState(false); setDockMode('minimized'); }, []);
  const restoreIfEmpty = useCallback((snapshot: ComparisonProduct[]) => {
    setItems(previous => previous.length ? previous : parseComparisonSelection(JSON.stringify(snapshot)));
  }, []);
  const setOpen = useCallback((next: boolean) => { setOpenState(next && items.length >= 2); if (!next) setDockMode('minimized'); }, [items.length]);
  const value = useMemo(() => ({ items, ready, setSelected, replace, remove, clear, restoreIfEmpty, open, setOpen, dockMode, setDockMode }), [items, ready, setSelected, replace, remove, clear, open, setOpen, dockMode]);
  const routeLocale = localeFromPath(pathname);
  const path = routeLocale && pathname ? pathname.slice(internationalHome(routeLocale).length) || '/' : pathname;
  const publicSurface = /^\/(products|companies|categories|search)(\/|$)/.test(path || '') || path === '/';
  return <Context.Provider value={enabled ? value : null}>
    {children}
    {enabled && ready && publicSurface && items.length > 0 && <ProductComparisonHost />}
  </Context.Provider>;
}
