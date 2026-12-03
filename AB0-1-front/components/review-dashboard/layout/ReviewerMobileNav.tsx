'use client';

import { useDashboardCopy } from '@/components/i18n/useDashboardCopy';
import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { cn } from '@/lib/utils';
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

  return (
    <>
      {/* Bottom navigation bar */}
      <nav
        className={cn(
          'fixed bottom-0 left-0 right-0 z-50 border-t border-border/70 bg-card/95 backdrop-blur-md lg:hidden',
          'pb-[max(0px,env(safe-area-inset-bottom,0px))]'
        )}
        aria-label={t("Navegação do painel")}
      >
        <div className="flex h-14 items-center justify-around px-1">
          {mobileBottomNavItems.map((item) => {
            const Icon = item.icon;
            const targetHref = resolveNavHref(item, searchParams);
            const active = activeId === item.id;

            const labelText = t(item.shortLabel || item.label);

            return (
              <Link
                key={item.id}
                href={targetHref}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex flex-col items-center justify-center flex-1 py-1 min-w-[44px] min-h-[44px] transition-colors group',
                  active
                    ? 'text-primary font-semibold'
                    : 'text-muted-foreground hover:text-foreground font-medium'
                )}
              >
                {/* Indicador de aba ativa no topo */}
                {active && (
                  <span
                    className="absolute top-0 h-0.5 w-6 rounded-full bg-primary"
                    aria-hidden="true"
                  />
                )}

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

                <span className="mt-0.5 max-w-[64px] truncate whitespace-nowrap text-[11px] leading-tight">
                  {labelText}
                </span>
              </Link>
            );
          })}

          {/* The drawer is hidden when only two review tabs are present. */}
          {mobileDrawerItems.length > 0 && <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-expanded={drawerOpen}
            aria-haspopup="dialog"
            className={cn(
              'relative flex flex-col items-center justify-center flex-1 py-1 min-w-[48px] min-h-[44px] transition-colors group',
              drawerOpen
                ? 'text-primary font-semibold'
                : 'text-muted-foreground hover:text-foreground font-medium'
            )}
          >
            {drawerOpen && (
              <span
                className="absolute top-0 h-0.5 w-6 rounded-full bg-primary"
                aria-hidden="true"
              />
            )}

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
