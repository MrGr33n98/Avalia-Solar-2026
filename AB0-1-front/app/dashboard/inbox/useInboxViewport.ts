'use client';
import { useCallback, useRef } from 'react';
export function useInboxViewport() {
  const cleanup = useRef<(() => void) | null>(null);
  return useCallback((root: HTMLDivElement | null) => {
    cleanup.current?.(); cleanup.current = null;
    if (!root || !window.visualViewport) return;
    const viewport = window.visualViewport;
    const update = () => {
      if (window.innerWidth < 1280 && Math.abs(viewport.scale - 1) < 0.01) root.style.setProperty('--inbox-viewport-height', Math.round(viewport.height) + 'px');
      else root.style.removeProperty('--inbox-viewport-height');
    };
    update(); viewport.addEventListener('resize', update); window.addEventListener('resize', update);
    cleanup.current = () => { viewport.removeEventListener('resize', update); window.removeEventListener('resize', update); root.style.removeProperty('--inbox-viewport-height'); };
  }, []);
}
