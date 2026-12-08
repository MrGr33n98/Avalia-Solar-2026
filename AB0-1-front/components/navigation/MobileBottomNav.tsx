'use client';

import React, { useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowRightLeft, Compass, Home, MessageCircle, User, type LucideIcon } from 'lucide-react';

import { useLocale } from '@/components/i18n/LocaleProvider';
import { formatNavigationCount } from '@/lib/i18n/navigation';
import { localeFromPath, internationalHome, publicNavigationPath } from '@/lib/i18n/routes';
import { useComparison } from '@/hooks/useComparison';
import { useProductComparison } from '@/contexts/ProductComparisonContext';
import { useAuth } from '@/contexts/AuthContext';
import { useVirtualKeyboard } from '@/hooks/useVirtualKeyboard';
import { useMobileNavNotifications } from '@/hooks/useMobileNavNotifications';
import { openComparisonModal } from '@/lib/floating-widget-events';
import { CommunicationSurfaceManager, isBlockingMarketplaceSurface } from '@/lib/communication-surface-manager';
import { cn } from '@/lib/utils';
import { shouldHideMobileNav, MOBILE_NAV_HEIGHT } from './mobileNavTokens';

type NavItem = {
  id: 'home' | 'explore' | 'compare' | 'messages' | 'login';
  label: string;
  ariaLabel: string;
  icon: LucideIcon;
  active: boolean;
  href?: string;
  onClick?: () => void;
  badge?: { count: number; label: string; testId: string };
};

function formatBadge(count: number) {
  return count > 9 ? '9+' : String(count);
}

/**
 * Barra inferior pública (PWA): 4 destinos em uma pílula de vidro flutuante.
 * Empresas, Produtos e a busca vivem em "Explorar" (/search com abas) e no menu ☰.
 */
export default function MobileBottomNav() {
  const { messages, locale } = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  const { count } = useComparison();
  const activeSurface = React.useSyncExternalStore(CommunicationSurfaceManager.subscribe, () => CommunicationSurfaceManager.active, () => 'none' as const);
  const productComparison = useProductComparison();
  const { isAuthenticated } = useAuth();
  const { isKeyboardOpen } = useVirtualKeyboard();
  const { unreadMessagesCount, toggleChat } = useMobileNavNotifications();

  // Pré-carrega o chunk do modal de comparação no mobile para abertura instantânea
  React.useEffect(() => {
    if (count > 0) {
      void import('@/components/CompanyComparisonModal');
    }
  }, [count]);

  // Estados ativos
  const routeLocale = localeFromPath(pathname);
  const originalPath = routeLocale
    ? pathname.slice(internationalHome(routeLocale).length) || '/'
    : pathname;
  const productCount = productComparison?.items.length ?? 0;
  const productSurface = originalPath === '/products' || originalPath?.startsWith('/products/');
  const productDockSurface = originalPath === '/' || /^\/(products|companies|categories|search)(\/|$)/.test(originalPath || '');
  const preferProducts = Boolean(productComparison && productDockSurface && (productSurface || (productCount > 0 && (count === 0 || productComparison.dockMode !== 'minimized'))));
  const comparisonCount = preferProducts ? productCount : count;
  const isHomeActive = originalPath === '/';
  const isCompareActive =
    originalPath === '/compare' ||
    originalPath?.startsWith('/compare/') ||
    originalPath?.startsWith('/products/compare') ||
    originalPath?.startsWith('/companies/compare');
  const isSearchActive = originalPath === '/search' || originalPath?.startsWith('/search/');
  const isCategoryActive = originalPath === '/categories' || originalPath?.startsWith('/categories/');
  const isExploreActive =
    !isCompareActive &&
    (isSearchActive || isCategoryActive ||
      originalPath === '/companies' ||
      originalPath?.startsWith('/companies/') ||
      originalPath === '/products' ||
      originalPath?.startsWith('/products/'));
  const isMessagesActive = pathname === '/messages' || pathname?.startsWith('/messages/');
  const isLoginActive = pathname === '/login' || pathname?.startsWith('/login');

  // Ações sem dead-actions
  const handleExploreClick = useCallback(() => {
    if (isSearchActive) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const searchInput = document.querySelector<HTMLInputElement>(
        'input[type="search"], input[name="q"], input[placeholder*="Buscar"]'
      );
      searchInput?.focus();
    } else {
      router.push('/search');
    }
  }, [isSearchActive, router]);

  const handleComparisonClick = useCallback(() => {
    if (preferProducts && productComparison) {
      if (productCount >= 2) productComparison.setOpen(true);
      else if (productCount === 1) productComparison.setDockMode('expanded');
      else router.push(publicNavigationPath('/products', routeLocale));
      return;
    }
    if (count > 0) openComparisonModal();
    else router.push('/compare');
  }, [count, router, preferProducts, productComparison, productCount, routeLocale]);

  const handleMessagesClick = useCallback(() => {
    if (isAuthenticated) {
      toggleChat('expanded');
    } else {
      router.push('/login');
    }
  }, [isAuthenticated, router, toggleChat]);

  // Ocultar em rotas específicas (dashboard, reviewer, chat, etc.)
  if (shouldHideMobileNav(pathname) || isBlockingMarketplaceSurface(activeSurface)) {
    return null;
  }

  const items: NavItem[] = [
    {
      id: 'home',
      label: messages.home,
      ariaLabel: messages.homeLabel,
      icon: Home,
      active: isHomeActive,
      href: publicNavigationPath('/', routeLocale),
    },
    {
      id: 'explore',
      label: messages.explore,
      ariaLabel: messages.exploreLabel,
      icon: Compass,
      active: isExploreActive,
      onClick: handleExploreClick,
    },
    {
      id: 'compare',
      label: messages.compare,
      ariaLabel: `${messages.compare}: ${formatNavigationCount(messages.selected, comparisonCount, locale)}`,
      icon: ArrowRightLeft,
      active: isCompareActive,
      onClick: handleComparisonClick,
      badge:
        comparisonCount > 0
          ? {
              count: comparisonCount,
              label: formatNavigationCount(messages.selected, comparisonCount, locale),
              testId: 'compare-badge',
            }
          : undefined,
    },
    isAuthenticated
      ? {
          id: 'messages',
          label: messages.messages,
          ariaLabel:
            unreadMessagesCount > 0
              ? locale === 'pt-BR'
                ? `Mensagens: ${unreadMessagesCount} não lidas`
                : `${messages.messages}: ${formatNavigationCount(messages.unread, unreadMessagesCount, locale)}`
              : messages.openMessages,
          icon: MessageCircle,
          active: isMessagesActive,
          onClick: handleMessagesClick,
          badge:
            unreadMessagesCount > 0
              ? {
                  count: unreadMessagesCount,
                  label: formatNavigationCount(messages.unread, unreadMessagesCount, locale),
                  testId: 'messages-badge',
                }
              : undefined,
        }
      : {
          id: 'login',
          label: messages.signIn,
          ariaLabel: messages.signInLabel,
          icon: User,
          active: isLoginActive,
          href: '/login',
        },
  ];

  const activeIndex = items.findIndex((item) => item.active);

  return (
    <nav
      role="navigation"
      aria-label={messages.mainNavigation}
      data-testid="mobile-bottom-nav"
      className={cn(
        'glass-surface fixed inset-x-3 bottom-[calc(12px+var(--safe-area-inset-bottom,0px))] z-50 mx-auto max-w-md rounded-full p-1.5 md:hidden',
        'border border-white/70 bg-white/[0.72] backdrop-blur-[18px] backdrop-saturate-[1.8]',
        'shadow-[inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-1px_0_rgba(15,23,42,0.06),0_10px_30px_rgba(15,23,42,0.16)]',
        'dark:border-white/10 dark:bg-slate-900/[0.72] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_30px_rgba(0,0,0,0.45)]',
        'transition-[transform,opacity] duration-200 ease-out',
        isKeyboardOpen && 'translate-y-full opacity-0 pointer-events-none'
      )}
      style={{ height: `${MOBILE_NAV_HEIGHT}px` }}
    >
      {/* Brilho superior do vidro */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-5 top-px h-5 rounded-full bg-white/35 dark:bg-white/[0.06]"
      />

      <div className="relative grid h-full grid-cols-4">
        {/* Lente de vidro que desliza até o item ativo */}
        {activeIndex >= 0 && (
          <span
            aria-hidden="true"
            data-testid="mobile-nav-lens"
            className={cn(
              'absolute inset-y-0 w-1/4 rounded-full border border-white/85 bg-primary/[0.12]',
              'shadow-[inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-2px_6px_rgba(37,99,235,0.10),0_2px_8px_rgba(15,23,42,0.08)]',
              'dark:border-white/15 dark:bg-primary/25',
              'transition-[left] duration-[380ms] ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none'
            )}
            style={{ left: `${activeIndex * 25}%` }}
          />
        )}

        {items.map((item) => {
          const Icon = item.icon;
          const content = (
            <>
              <span className="relative flex h-[22px] w-[22px] items-center justify-center">
                <Icon
                  aria-hidden="true"
                  className={cn(
                    'h-[22px] w-[22px] transition-transform duration-150 group-active:scale-90',
                    item.active ? 'stroke-[2.2]' : 'stroke-[1.8]'
                  )}
                />
                {item.badge && (
                  <span
                    aria-live="polite"
                    aria-label={item.badge.label}
                    data-testid={item.badge.testId}
                    className="absolute -right-2.5 -top-1.5 z-10 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-primary px-1 text-[11px] font-bold leading-none text-primary-foreground dark:border-slate-900"
                  >
                    {formatBadge(item.badge.count)}
                  </span>
                )}
              </span>
              <span className="max-w-full truncate text-xs leading-tight">{item.label}</span>
            </>
          );

          const className = cn(
            'group relative z-10 flex h-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-1 outline-none transition-colors duration-200',
            'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0',
            item.active
              ? 'font-semibold text-primary'
              : 'font-medium text-slate-700 hover:text-foreground dark:text-slate-300'
          );

          return item.href ? (
            <Link
              key={item.id}
              href={item.href}
              aria-current={item.active ? 'page' : undefined}
              aria-label={item.ariaLabel}
              data-testid={`mobile-nav-${item.id}`}
              className={className}
            >
              {content}
            </Link>
          ) : (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? 'page' : undefined}
              aria-label={item.ariaLabel}
              data-testid={`mobile-nav-${item.id}`}
              className={className}
            >
              {content}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
