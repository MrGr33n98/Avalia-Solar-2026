'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { localeFromPath, internationalHome } from '@/lib/i18n/routes';
import {
  changeComparisonSelection,
  replaceComparisonProduct,
  parseComparisonSelection,
  PRODUCT_COMPARISON_STORAGE_KEY,
  type ComparisonProduct,
} from '@/lib/products/comparison-selection';
import {
  INITIAL_COMPARISON_SNAPSHOT,
  transitionComparisonState,
  type ComparisonUiState,
} from '@/components/compare/core/comparison-state-machine';

const ProductComparisonHost = dynamic(() => import('@/components/products/ProductComparisonHost'), {
  ssr: false,
  loading: () => null,
});

export type ProductDockMode = 'minimized' | 'compact' | 'expanded';

type ComparisonState = {
  uiState: ComparisonUiState;
  dockMode: ProductDockMode;
  setDockMode: (mode: ProductDockMode) => void;
  minimize: () => void;
  dismiss: () => void;
  restore: () => void;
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

export function ProductComparisonProvider({
  children,
  enabled = process.env.NEXT_PUBLIC_PRODUCT_COMPARISON_MODAL_V1 === 'true',
}: {
  children: ReactNode;
  enabled?: boolean;
}) {
  const pathname = usePathname();
  const [items, setItems] = useState<ComparisonProduct[]>([]);
  const [ready, setReady] = useState(false);
  const [machine, dispatch] = useReducer(transitionComparisonState, INITIAL_COMPARISON_SNAPSHOT);

  useEffect(() => {
    if (!enabled) return;
    try {
      const parsed = parseComparisonSelection(sessionStorage.getItem(PRODUCT_COMPARISON_STORAGE_KEY));
      setItems(parsed);
      if (parsed.length > 0) {
        dispatch({ type: 'MINIMIZE' });
        dispatch({ type: 'SELECT_ITEM', count: parsed.length });
        dispatch({ type: 'MINIMIZE' });
      }
    } catch {
      /* storage can be unavailable */
    }
    setReady(true);
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !ready) return;
    try {
      sessionStorage.setItem(PRODUCT_COMPARISON_STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* in-memory selection remains available */
    }
  }, [enabled, ready, items]);

  // Preserve selection on route changes without reopening modal involuntarily (AC07, AC09)
  useEffect(() => {
    if (machine.state === 'modal_open') {
      dispatch({ type: 'MINIMIZE_MODAL' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    if (items.length === 0) {
      dispatch({ type: 'CLEAR' });
    } else if (items.length < 2 && machine.state === 'modal_open') {
      dispatch({ type: 'REMOVE_ITEM', count: items.length });
    }
  }, [items.length, machine.state]);

  const setSelected = useCallback((product: ComparisonProduct, checked: boolean) => {
    setItems(previous => {
      const next = changeComparisonSelection(previous, product, checked);
      if (checked) {
        dispatch({ type: 'SELECT_ITEM', count: next.length });
      } else {
        dispatch({ type: 'REMOVE_ITEM', count: next.length });
      }
      return next;
    });
  }, []);

  const replace = useCallback((id: number, product: ComparisonProduct) => {
    setItems(previous => replaceComparisonProduct(previous, id, product));
  }, []);

  const remove = useCallback((id: number) => {
    setItems(previous => {
      const next = previous.filter(item => item.id !== id);
      dispatch({ type: 'REMOVE_ITEM', count: next.length });
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setItems([]);
    dispatch({ type: 'CLEAR' });
  }, []);

  const restoreIfEmpty = useCallback((snapshot: ComparisonProduct[]) => {
    setItems(previous => {
      if (previous.length) return previous;
      const restored = parseComparisonSelection(JSON.stringify(snapshot));
      if (restored.length > 0) dispatch({ type: 'RESTORE', count: restored.length });
      return restored;
    });
  }, []);

  const setOpen = useCallback(
    (next: boolean) => {
      if (next) {
        dispatch({ type: 'OPEN_MODAL', count: items.length });
      } else {
        dispatch({ type: 'CLOSE_MODAL' });
      }
    },
    [items.length]
  );

  const minimize = useCallback(() => {
    dispatch({ type: machine.state === 'modal_open' ? 'MINIMIZE_MODAL' : 'MINIMIZE' });
  }, [machine.state]);

  const dismiss = useCallback(() => {
    dispatch({ type: 'DISMISS' });
  }, []);

  const restore = useCallback(() => {
    dispatch({ type: 'RESTORE', count: items.length });
  }, [items.length]);

  const setDockMode = useCallback(
    (mode: ProductDockMode) => {
      if (mode === 'expanded') dispatch({ type: 'EXPAND_DOCK' });
      else if (mode === 'compact') dispatch({ type: 'RESTORE', count: items.length });
      else dispatch({ type: 'MINIMIZE' });
    },
    [items.length]
  );

  const open = machine.state === 'modal_open';
  const dockMode: ProductDockMode =
    machine.state === 'expanded'
      ? 'expanded'
      : machine.state === 'compact'
        ? 'compact'
        : 'minimized';

  const value = useMemo(
    () => ({
      uiState: machine.state,
      dockMode,
      setDockMode,
      minimize,
      dismiss,
      restore,
      items,
      ready,
      setSelected,
      replace,
      remove,
      clear,
      restoreIfEmpty,
      open,
      setOpen,
    }),
    [
      machine.state,
      dockMode,
      setDockMode,
      minimize,
      dismiss,
      restore,
      items,
      ready,
      setSelected,
      replace,
      remove,
      clear,
      restoreIfEmpty,
      open,
      setOpen,
    ]
  );

  const routeLocale = localeFromPath(pathname);
  const path =
    routeLocale && pathname ? pathname.slice(internationalHome(routeLocale).length) || '/' : pathname;
  const publicSurface = /^\/(products|companies|categories|search)(\/|$)/.test(path || '') || path === '/';

  return (
    <Context.Provider value={enabled ? value : null}>
      {children}
      {enabled && ready && publicSurface && items.length > 0 && <ProductComparisonHost />}
    </Context.Provider>
  );
}
