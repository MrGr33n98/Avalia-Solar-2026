'use client';

import React, { useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowRightLeft, Building2, Home, MessageCircle, Package, Search, User } from 'lucide-react';

import { useLocale } from '@/components/i18n/LocaleProvider';
import { formatNavigationCount } from '@/lib/i18n/navigation';
import { localeFromPath, internationalHome, publicNavigationPath } from '@/lib/i18n/routes';
import { useComparison } from '@/hooks/useComparison';
import { useAuth } from '@/contexts/AuthContext';
import { useVirtualKeyboard } from '@/hooks/useVirtualKeyboard';
import { useMobileNavNotifications } from '@/hooks/useMobileNavNotifications';
import { openComparisonModal } from '@/lib/floating-widget-events';
import { cn } from '@/lib/utils';
import { shouldHideMobileNav, MOBILE_NAV_HEIGHT } from './mobileNavTokens';

export default function MobileBottomNav() {
  const { messages, locale } = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  const { count } = useComparison();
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
  const originalPath = routeLocale ? pathname.slice(internationalHome(routeLocale).length) || '/' : pathname;
  const isHomeActive = originalPath === '/';
  const isCompaniesActive =
    (originalPath === '/companies' || originalPath?.startsWith('/companies/')) &&
    !originalPath?.startsWith('/companies/compare');
  const isProductsActive =
    (originalPath === '/products' || originalPath?.startsWith('/products/')) &&
    !originalPath?.startsWith('/products/compare');
  const isSearchActive = pathname === '/search' || pathname?.startsWith('/search/');
  const isCompareActive =
    originalPath === '/compare' ||
    originalPath?.startsWith('/compare/') ||
    originalPath?.startsWith('/products/compare');
  const isMessagesActive = pathname === '/messages' || pathname?.startsWith('/messages/');
  const isLoginActive = pathname === '/login' || pathname?.startsWith('/login');

  // Ações sem dead-actions
  const handleSearchClick = useCallback(() => {
    if (isSearchActive) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const searchInput = document.querySelector<HTMLInputElement>(
        'input[type="search"], input[name="q"], input[placeholder*="Buscar"]'
      );
      if (searchInput) {
        searchInput.focus();
      }
    } else {
      router.push('/search');
    }
  }, [isSearchActive, router]);

  const handleComparisonClick = useCallback(() => {
    if (count > 0) {
      openComparisonModal();
    } else {
      router.push('/compare');
    }
  }, [count, router]);

  const handleMessagesClick = useCallback(() => {
    if (isAuthenticated) {
      toggleChat('expanded');
    } else {
      router.push('/login');
    }
  }, [isAuthenticated, router, toggleChat]);

  // Ocultar em rotas específicas (dashboard, reviewer, chat, etc.)
  if (shouldHideMobileNav(pathname)) {
    return null;
  }

  const commonItemClass =
    'group relative flex h-full w-full min-w-0 flex-col items-center justify-center ' +
    'gap-1 py-1 outline-none transition-colors duration-200 ' +
    'focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:ring-offset-1 ' +
    'focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-900 rounded-xl';

  return (
    <nav
      role="navigation"
      aria-label={messages.mainNavigation}
      data-testid="mobile-bottom-nav"
      className={cn(
        'fixed inset-x-0 bottom-0 z-50 md:hidden',
        'bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl',
        'border-t border-slate-200/80 dark:border-slate-800',
        'shadow-[0_-4px_20px_-4px_rgba(15,23,42,0.08)] dark:shadow-[0_-4px_20px_-4px_rgba(0,0,0,0.4)]',
        'transition-transform duration-200 ease-out',
        isKeyboardOpen && 'translate-y-full opacity-0 pointer-events-none'
      )}
    >
      {/* Linha superior com gradiente sutil */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-slate-200 dark:via-slate-700 to-transparent"
      />

      {/* Grid de 6 colunas com altura fixa e compacta */}
      <div
        className="relative mx-auto grid max-w-md grid-cols-6 items-center px-1"
        style={{ height: `${MOBILE_NAV_HEIGHT}px` }}
      >
        {/* ======================================================
            1. INÍCIO
        ====================================================== */}
        <Link
          href={publicNavigationPath("/", routeLocale)}
          aria-current={isHomeActive ? 'page' : undefined}
          aria-label={messages.homeLabel}
          data-testid="mobile-nav-home"
          className={commonItemClass}
        >
          <Home
            className={cn(
              'h-5 w-5 transition-transform duration-150 group-active:scale-90',
              isHomeActive
                ? 'text-blue-600 dark:text-blue-400 stroke-[2.25]'
                : 'text-slate-500 dark:text-slate-400 stroke-[1.75] group-hover:text-slate-800 dark:group-hover:text-slate-200'
            )}
          />

          <span
            className={cn(
              'truncate text-[11px] leading-tight transition-colors',
              isHomeActive
                ? 'font-semibold text-blue-600 dark:text-blue-400'
                : 'font-medium text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-slate-200'
            )}
          >
            {messages.home}
          </span>

          {isHomeActive && (
            <span
              aria-hidden="true"
              className="absolute bottom-1 h-[2.5px] w-4 rounded-full bg-blue-600 dark:bg-blue-400"
            />
          )}
        </Link>

        {/* ======================================================
            2. EMPRESAS
        ====================================================== */}
        <Link
          href={publicNavigationPath("/companies", routeLocale)}
          prefetch={true}
          aria-current={isCompaniesActive ? 'page' : undefined}
          aria-label={messages.companiesLabel}
          data-testid="mobile-nav-companies"
          className={commonItemClass}
        >
          <Building2
            className={cn(
              'h-5 w-5 transition-transform duration-150 group-active:scale-90',
              isCompaniesActive
                ? 'text-blue-600 dark:text-blue-400 stroke-[2.25]'
                : 'text-slate-500 dark:text-slate-400 stroke-[1.75] group-hover:text-slate-800 dark:group-hover:text-slate-200'
            )}
          />

          <span
            className={cn(
              'truncate text-[11px] leading-tight transition-colors',
              isCompaniesActive
                ? 'font-semibold text-blue-600 dark:text-blue-400'
                : 'font-medium text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-slate-200'
            )}
          >
            {messages.companies}
          </span>

          {isCompaniesActive && (
            <span
              aria-hidden="true"
              className="absolute bottom-1 h-[2.5px] w-4 rounded-full bg-blue-600 dark:bg-blue-400"
            />
          )}
        </Link>

        {/* ======================================================
            3. PRODUTOS
        ====================================================== */}
        <Link
          href={publicNavigationPath('/products', routeLocale)}
          prefetch={true}
          aria-current={isProductsActive ? 'page' : undefined}
          aria-label={messages.productsLabel}
          data-testid="mobile-nav-products"
          className={commonItemClass}
        >
          <Package
            className={cn(
              'h-5 w-5 transition-transform duration-150 group-active:scale-90',
              isProductsActive
                ? 'text-blue-600 dark:text-blue-400 stroke-[2.25]'
                : 'text-slate-500 dark:text-slate-400 stroke-[1.75] group-hover:text-slate-800 dark:group-hover:text-slate-200'
            )}
          />

          <span
            className={cn(
              'truncate text-[11px] leading-tight transition-colors',
              isProductsActive
                ? 'font-semibold text-blue-600 dark:text-blue-400'
                : 'font-medium text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-slate-200'
            )}
          >
            {messages.products}
          </span>

          {isProductsActive && (
            <span
              aria-hidden="true"
              className="absolute bottom-1 h-[2.5px] w-4 rounded-full bg-blue-600 dark:bg-blue-400"
            />
          )}
        </Link>

        {/* ======================================================
            4. BUSCAR
        ====================================================== */}
        <button
          type="button"
          onClick={handleSearchClick}
          aria-label={messages.searchLabel}
          aria-current={isSearchActive ? 'page' : undefined}
          data-testid="mobile-nav-search"
          className={commonItemClass}
        >
          <Search
            className={cn(
              'h-5 w-5 transition-transform duration-150 group-active:scale-90',
              isSearchActive
                ? 'text-blue-600 dark:text-blue-400 stroke-[2.25]'
                : 'text-slate-500 dark:text-slate-400 stroke-[1.75] group-hover:text-slate-800 dark:group-hover:text-slate-200'
            )}
          />

          <span
            className={cn(
              'truncate text-[11px] leading-tight transition-colors',
              isSearchActive
                ? 'font-semibold text-blue-600 dark:text-blue-400'
                : 'font-medium text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-slate-200'
            )}
          >
            {messages.search}
          </span>

          {isSearchActive && (
            <span
              aria-hidden="true"
              className="absolute bottom-1 h-[2.5px] w-4 rounded-full bg-blue-600 dark:bg-blue-400"
            />
          )}
        </button>

        {/* ======================================================
            5. COMPARAR
        ====================================================== */}
        <button
          type="button"
          onClick={handleComparisonClick}
          aria-label={`${messages.compare}: ${formatNavigationCount(messages.selected, count, locale)}`}
          aria-current={isCompareActive ? 'page' : undefined}
          data-testid="mobile-nav-compare"
          className={commonItemClass}
        >
          <span className="relative flex h-5 w-5 items-center justify-center">
            <ArrowRightLeft
              className={cn(
                'h-5 w-5 transition-transform duration-150 group-active:scale-90',
                isCompareActive
                  ? 'text-blue-600 dark:text-blue-400 stroke-[2.25]'
                  : 'text-slate-500 dark:text-slate-400 stroke-[1.75] group-hover:text-slate-800 dark:group-hover:text-slate-200'
              )}
            />

            {count > 0 && (
              <span
                aria-live="polite"
                aria-label={formatNavigationCount(messages.selected, count, locale)}
                data-testid="compare-badge"
                className={cn(
                  'absolute -top-1 -right-2 z-10 flex h-4 min-w-4 px-1 items-center justify-center',
                  'rounded-full bg-blue-600 text-white text-[10px] font-bold leading-none',
                  'ring-2 ring-white dark:ring-slate-900 shadow-sm animate-in zoom-in-75 duration-200'
                )}
              >
                {count > 9 ? '9+' : count}
              </span>
            )}
          </span>

          <span
            className={cn(
              'truncate text-[11px] leading-tight transition-colors',
              isCompareActive
                ? 'font-semibold text-blue-600 dark:text-blue-400'
                : 'font-medium text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-slate-200'
            )}
          >
            {messages.compare}
          </span>

          {isCompareActive && (
            <span
              aria-hidden="true"
              className="absolute bottom-1 h-[2.5px] w-4 rounded-full bg-blue-600 dark:bg-blue-400"
            />
          )}
        </button>

        {/* ======================================================
            6. ENTRAR (DESLOGADO) / MENSAGENS (LOGADO)
        ====================================================== */}
        {isAuthenticated ? (
          <button
            type="button"
            onClick={handleMessagesClick}
            aria-label={
              unreadMessagesCount > 0
                ? locale === 'pt-BR'
                  ? `Mensagens: ${unreadMessagesCount} não lidas`
                  : `${messages.messages}: ${formatNavigationCount(messages.unread, unreadMessagesCount, locale)}`
                : messages.openMessages
            }
            aria-current={isMessagesActive ? 'page' : undefined}
            data-testid="mobile-nav-messages"
            className={commonItemClass}
          >
            <span className="relative flex h-5 w-5 items-center justify-center">
              <MessageCircle
                className={cn(
                  'h-5 w-5 transition-transform duration-150 group-active:scale-90',
                  isMessagesActive
                    ? 'text-blue-600 dark:text-blue-400 stroke-[2.25]'
                    : 'text-slate-500 dark:text-slate-400 stroke-[1.75] group-hover:text-slate-800 dark:group-hover:text-slate-200'
                )}
              />

              {unreadMessagesCount > 0 && (
                <span
                  aria-live="polite"
                  aria-label={formatNavigationCount(messages.unread, unreadMessagesCount, locale)}
                  data-testid="messages-badge"
                  className={cn(
                    'absolute -top-1 -right-2 z-10 flex h-4 min-w-4 px-1 items-center justify-center',
                    'rounded-full bg-blue-600 text-white text-[10px] font-bold leading-none',
                    'ring-2 ring-white dark:ring-slate-900 shadow-sm animate-in zoom-in-75 duration-200'
                  )}
                >
                  {unreadMessagesCount > 9 ? '9+' : unreadMessagesCount}
                </span>
              )}
            </span>

            <span
              className={cn(
                'truncate text-[11px] leading-tight transition-colors',
                isMessagesActive
                  ? 'font-semibold text-blue-600 dark:text-blue-400'
                  : 'font-medium text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-slate-200'
              )}
            >
              {messages.messages}
            </span>

            {isMessagesActive && (
              <span
                aria-hidden="true"
                className="absolute bottom-1 h-[2.5px] w-4 rounded-full bg-blue-600 dark:bg-blue-400"
              />
            )}
          </button>
        ) : (
          <Link
            href="/login"
            aria-current={isLoginActive ? 'page' : undefined}
            aria-label={messages.signInLabel}
            data-testid="mobile-nav-login"
            className={commonItemClass}
          >
            <User
              className={cn(
                'h-5 w-5 transition-transform duration-150 group-active:scale-90',
                isLoginActive
                  ? 'text-blue-600 dark:text-blue-400 stroke-[2.25]'
                  : 'text-slate-500 dark:text-slate-400 stroke-[1.75] group-hover:text-slate-800 dark:group-hover:text-slate-200'
              )}
            />

            <span
              className={cn(
                'truncate text-[11px] leading-tight transition-colors',
                isLoginActive
                  ? 'font-semibold text-blue-600 dark:text-blue-400'
                  : 'font-medium text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-slate-200'
              )}
            >
              {messages.signIn}
            </span>

            {isLoginActive && (
              <span
                aria-hidden="true"
                className="absolute bottom-1 h-[2.5px] w-4 rounded-full bg-blue-600 dark:bg-blue-400"
              />
            )}
          </Link>
        )}
      </div>

      {/* Safe Area Spacer: garante continuidade do fundo branco em dispositivos com Home Indicator sem comprimir a barra */}
      <div
        aria-hidden="true"
        className="h-[var(--safe-area-inset-bottom,0px)] w-full pointer-events-none"
      />
    </nav>
  );
}
