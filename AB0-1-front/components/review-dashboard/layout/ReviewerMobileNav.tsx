'use client';

import { useDashboardCopy } from '@/components/i18n/useDashboardCopy';
import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { cn } from '@/lib/utils';
import { useVirtualKeyboard } from '@/hooks/useVirtualKeyboard';
import { MoreHorizontal, X } from 'lucide-react';
import {
  mobileBottomNavItems,
  mobileDrawerItems,
  resolveActiveNavId,
  resolveNavHref,
} from '../reviewerNavigation';

export function ReviewerMobileNav() {
  const { t } = useDashboardCopy();
  const pathname = usePathname();
  // useSearchParams reage a mudanças só de query (G-NAV-03); window.location não reagia.
  const searchParams = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const activeId = resolveActiveNavId(pathname, searchParams);
  const { isKeyboardOpen } = useVirtualKeyboard();
  const hasMore = mobileDrawerItems.length > 0;
  const itemCount = mobileBottomNavItems.length + Number(hasMore);
  const activeIndex = drawerOpen ? itemCount - 1 : mobileBottomNavItems.findIndex(item => item.id === activeId);

  return (
    <>
      {/* Bottom navigation bar */}
      <nav
        className={cn(
          'glass-surface fixed inset-x-3 bottom-[calc(12px+var(--safe-area-inset-bottom,0px))] z-50 mx-auto h-16 max-w-md rounded-full p-1.5 lg:hidden',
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
                    className={cn(
                      'h-5 w-5 transition-transform duration-150',
                      active
                        ? 'stroke-[2.2] scale-105'
                        : 'stroke-[1.6] group-hover:scale-105'
                    )}
                  />
                </div>

                <span className="mt-0.5 max-w-full px-0.5 truncate whitespace-nowrap text-[11px] leading-tight">
                  {labelText}
                </span>
              </Link>
            );
          })}

          {/* The drawer is hidden when only two review tabs are present. */}
          {hasMore && <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            tabIndex={isKeyboardOpen ? -1 : undefined}
            aria-expanded={drawerOpen}
            aria-haspopup="dialog"
            className={cn(
              'relative z-10 flex flex-col items-center justify-center min-w-0 min-h-[44px] rounded-full py-1 transition-colors group focus-visible:ring-2 focus-visible:ring-ring',
              drawerOpen
                ? 'text-primary font-semibold'
                : 'text-muted-foreground hover:text-foreground font-medium'
            )}
          >

            <div className="flex h-6 w-6 items-center justify-center">
              <MoreHorizontal
                className={cn(
                  'h-5 w-5 transition-transform duration-150',
                  drawerOpen ? 'stroke-[2.2] scale-105' : 'stroke-[1.6] group-hover:scale-105'
                )}
              />
            </div>
            <span className="mt-0.5 whitespace-nowrap text-[11px] leading-tight">
              {t("Mais")}
            </span>
          </button>}
        </div>
      </nav>

      {/* Drawer overlay */}
      {drawerOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[60] bg-black/40 lg:hidden"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      {/* Drawer */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("Mais opções")}
        className={cn(
          'fixed bottom-0 left-0 right-0 z-[70] rounded-t-2xl border-t border-border/70 bg-card transition-[transform,visibility] duration-300 motion-reduce:transition-none lg:hidden',
          'pb-[var(--safe-area-inset-bottom)]',
          drawerOpen ? 'visible translate-y-0' : 'invisible translate-y-full'
        )}
      >
        <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
          <span className="text-sm font-semibold text-foreground">{t("Mais opções")}</span>
          <button
            onClick={() => setDrawerOpen(false)}
            className="min-h-11 min-w-11 rounded-lg p-2 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            aria-label={t("Fechar menu")}
          >
            <X className="h-5 w-5 text-muted-foreground" />
          </button>
        </div>

        <nav className="px-3 py-2" aria-label={t("Mais opções do painel")}>
          <ul className="space-y-0.5">
            {mobileDrawerItems.map((item) => {
              const Icon = item.icon;
              const active = activeId === item.id;
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={cn(
                      'flex min-h-11 items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors',
                      active ? 'bg-primary/10 text-primary' : 'text-foreground hover:bg-muted'
                    )}
                  >
                    <Icon className={cn('h-5 w-5', active ? 'text-primary' : 'text-muted-foreground')} aria-hidden="true" />
                    <span>{t(item.label)}</span>
                    {item.badge === 'dot' && (
                      <span className="ml-auto h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </>
  );
}
