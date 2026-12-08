import { useEffect, useSyncExternalStore } from 'react';

export type CommunicationSurface =
  'none' | 'mobivolt' | 'p2p' | 'company_ai' | 'comparison' | 'embedded_chat' | 'filters_drawer' | 'quote_wizard' | 'product_media';
let activeSurface: CommunicationSurface = 'none';
const listeners = new Set<() => void>();
// A modal claim is scoped to its owner. A stale cleanup cannot release another
// modal's ownership. Legacy chat open/close continues to manage the base layer.
type ModalSurface = 'comparison' | 'filters_drawer' | 'quote_wizard' | 'product_media';
const claims = new Map<symbol, ModalSurface>();
const priorities: Record<ModalSurface, number> = { filters_drawer: 1, comparison: 2, product_media: 3, quote_wizard: 4 };
function effectiveSurface(): CommunicationSurface {
  let result: ModalSurface | undefined;
  for (const value of claims.values()) if (!result || priorities[value] >= priorities[result]) result = value;
  return result || activeSurface;
}
function notify() { listeners.forEach(listener => listener()); }
export function isBlockingMarketplaceSurface(surface: CommunicationSurface): boolean {
  return surface === 'comparison' || surface === 'filters_drawer' || surface === 'quote_wizard' || surface === 'product_media';
}

export const CommunicationSurfaceManager = {
  get active() {
    return effectiveSurface();
  },
  open(surface: Exclude<CommunicationSurface, 'none'>) {
    activeSurface = surface;
    listeners.forEach((listener) => listener());
  },
  close(surface: Exclude<CommunicationSurface, 'none'>) {
    if (activeSurface !== surface) return;
    activeSurface = 'none';
    listeners.forEach((listener) => listener());
  },
  claim(surface: ModalSurface) {
    const token = Symbol(surface);
    claims.set(token, surface);
    notify();
    return () => { if (claims.delete(token)) notify(); };
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function useCommunicationSurface(surface: Exclude<CommunicationSurface, 'none'>) {
  const active = useSyncExternalStore(
    CommunicationSurfaceManager.subscribe,
    () => CommunicationSurfaceManager.active,
    () => 'none' as CommunicationSurface
  );
  useEffect(() => () => CommunicationSurfaceManager.close(surface), [surface]);
  return {
    activeSurface: active,
    isActive: active === surface,
    isBlocked: active !== 'none' && active !== surface,
  };
}

export function isEmbeddedConversationSurface(
  pathname: string | null | undefined,
  searchParams?: { get: (key: string) => string | null } | URLSearchParams | null
): boolean {
  if (!pathname) return false;
  if (pathname === '/chat' || pathname.startsWith('/chat/')) return true;
  if (pathname.startsWith('/dashboard') || pathname.startsWith('/company-dashboard')) return true;
  if (pathname.startsWith('/review-dashboard/proposals')) {
    const view = searchParams?.get('view');
    if (view === 'conversation') return true;
  }
  return false;
}
