'use client';

import { useDashboardCopy } from '@/components/i18n/useDashboardCopy';
import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { cn } from '@/lib/utils';
import { useVirtualKeyboard } from '@/hooks/useVirtualKeyboard';
import { Menu } from 'lucide-react';
import {
  mobileBottomNavItems,
  mobileDrawerItems,
  resolveActiveNavId,
  resolveNavHref,
} from '../reviewerNavigation';

const ReviewerNavigationDrawer = dynamic(() => import('@/components/navigation/MobileCategoriesDrawer').then((mod) => mod.MobileCategoriesDrawer), { ssr: false });

export function ReviewerMobileNav() {
  const { t } = useDashboardCopy();
  const pathname = usePathname();
  // useSearchParams reage a mudanças só de query (G-NAV-03); window.location não reagia.
  const searchParams = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMounted, setDrawerMounted] = useState(false);
  const activeId = resolveActiveNavId(pathname, searchParams);
  const { isKeyboardOpen } = useVirtualKeyboard();
  const moreTrigger = useRef<HTMLButtonElement>(null);
  const itemCount = mobileBottomNavItems.length + 1;
  const moreActive = drawerOpen || mobileDrawerItems.some(item => item.id === activeId);
  const activeIndex = moreActive ? itemCount - 1 : mobileBottomNavItems.findIndex(item => item.id === activeId);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen || typeof window.matchMedia !== 'function') return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => {
      if (desktop.matches) setDrawerOpen(false);
    };
    closeOnDesktop();
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [drawerOpen]);

  return (
    <>
      {/* Bottom navigation bar */}
      <nav
        className={cn(
          'glass-surface fixed inset-x-3 bottom-[calc(12px+var(--safe-area-inset-bottom,0px))] z-50 mx-auto h-16 max-w-[300px] rounded-full p-1.5 lg:hidden',
          'border border-white/70 bg-white/[0.72] backdrop-blur-[18px] backdrop-saturate-[1.8]',
          'shadow-[inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-1px_0_rgba(15,23,42,0.06),0_10px_30px_rgba(15,23,42,0.16)] dark:border-white/10 dark:bg-slate-900/[0.72] dark:shadow-[0_10px_30px_rgba(0,0,0,0.45)]',
          'transition-[transform,opacity] duration-200 motion-reduce:transition-none',
          isKeyboardOpen && 'translate-y-full opacity-0 pointer-events-none'
        )}
        aria-label={t("Navegação do painel")}
        data-testid="reviewer-glass-nav"
        aria-hidden={isKeyboardOpen || undefined}
      >
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-5 top-px h-5 rounded-full bg-white/35 dark:bg-white/[0.06]" />
        <div className="relative grid h-full" style={{ gridTemplateColumns: `repeat(${itemCount}, minmax(0, 1fr))` }}>
          {activeIndex >= 0 && (
            <span aria-hidden="true" data-testid="reviewer-nav-lens"
              className="pointer-events-none absolute inset-y-0 rounded-full border border-white/85 bg-primary/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_8px_rgba(15,23,42,0.08)] dark:border-white/15 dark:bg-primary/25 transition-[left] duration-300 ease-out motion-reduce:transition-none"
              style={{ width: `${100 / itemCount}%`, left: `${activeIndex * 100 / itemCount}%` }}
            />
          )}
          {mobileBottomNavItems.map((item) => {
            const Icon = item.icon;
            const targetHref = resolveNavHref(item, searchParams);
            const active = activeId === item.id;

            const labelText = t(item.shortLabel || item.label);

            return (
              <Link
                key={item.id}
                href={targetHref}
                tabIndex={isKeyboardOpen ? -1 : undefined}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative z-10 flex flex-col items-center justify-center min-w-0 min-h-[44px] rounded-full py-1 transition-colors group focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'text-primary font-semibold'
                    : 'text-muted-foreground hover:text-foreground font-medium'
                )}
              >

                {/* Caixa dimensional rígida para os ícones ficarem no mesmo centro vertical */}
                <div className="relative flex h-6 w-6 items-center justify-center">
                  <Icon
                    aria-hidden="true"
                    className={cn(
                      'h-5 w-5 transition-transform duration-150',
                      active
                        ? 'stroke-[2.2] scale-105'
                        : 'stroke-[1.6] group-hover:scale-105'
                    )}
                  />
                </div>

                <span className="mt-0.5 max-w-full px-0.5 break-words text-center text-xs leading-4">
                  {labelText}
                </span>
              </Link>
            );
          })}

          <button
            type="button"
            ref={moreTrigger}
            onClick={() => {
              setDrawerMounted(true);
              setDrawerOpen(true);
            }}
            tabIndex={isKeyboardOpen ? -1 : undefined}
            aria-expanded={drawerOpen}
            aria-current={!drawerOpen && moreActive ? "page" : undefined}
            aria-haspopup="dialog"
            aria-controls={drawerOpen ? "reviewer-navigation-drawer" : undefined}
            className={cn(
              'relative z-10 flex flex-col items-center justify-center min-w-0 min-h-[44px] rounded-full py-1 transition-colors group focus-visible:ring-2 focus-visible:ring-ring',
              moreActive
                ? 'text-primary font-semibold'
                : 'text-muted-foreground hover:text-foreground font-medium'
            )}
          >

            <div className="flex h-6 w-6 items-center justify-center">
              <Menu
                aria-hidden="true"
                className={cn(
                  'h-5 w-5 transition-transform duration-150',
                  moreActive ? 'stroke-[2.2] scale-105' : 'stroke-[1.6] group-hover:scale-105'
                )}
              />
            </div>
            <span className="mt-0.5 whitespace-nowrap text-xs leading-4">
              {t("Menu")}
            </span>
          </button>
        </div>
      </nav>

      {drawerMounted && (
        <ReviewerNavigationDrawer
          id="reviewer-navigation-drawer"
          reviewerMore
          isOpen={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            moreTrigger.current?.focus();
          }}
        />
      )}
    </>
  );
}
