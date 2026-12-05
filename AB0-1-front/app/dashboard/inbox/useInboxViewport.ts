'use client';
import { useEffect, type RefObject } from 'react';
export function useInboxViewport(ref: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const viewport = window.visualViewport;
    const root = ref.current;
    if (!root || !viewport) return;
    const update = () => {
      if (window.innerWidth < 1280 && Math.abs(viewport.scale - 1) < 0.01) root.style.setProperty('--inbox-viewport-height', Math.round(viewport.height) + 'px');
      else root.style.removeProperty('--inbox-viewport-height');
    };
    update();
    viewport.addEventListener('resize', update);
    window.addEventListener('resize', update);
    return () => { viewport.removeEventListener('resize', update); window.removeEventListener('resize', update); root.style.removeProperty('--inbox-viewport-height'); };
  }, [ref]);
}
