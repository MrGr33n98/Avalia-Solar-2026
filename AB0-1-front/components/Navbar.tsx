'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, User as UserIcon, Bell, MessageSquare, Search } from 'lucide-react';

import LanguageSwitcher from '@/components/i18n/LanguageSwitcher';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { localeFromPath, publicNavigationPath } from '@/lib/i18n/routes';
import { BrandLogo } from '@/components/brand/BrandLogo';
import LocationSearch from '@/components/LocationSearch';
import NavbarSearch from '@/components/NavbarSearch';
// Desabilitado temporariamente acima da navbar (reservado para AS Watch)
// import CompanyRegistrationTicker from '@/components/CompanyRegistrationTicker';
import { UserAvatarDropdown } from '@/components/navigation/UserAvatarDropdown';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { useNotificationStore } from '@/store/notificationStore';
import { preloadCategoriesTree } from '@/hooks/useCategoriesTree';
import { preloadProductNavigation } from '@/hooks/useProductNavigation';

const CompanySwitcher = dynamic(
  () => import('./company/CompanySwitcher').then((mod) => ({ default: mod.CompanySwitcher })),
  {
    ssr: false,
    loading: () => (
      <div className="h-9 w-40 animate-pulse rounded-lg border border-black/5 bg-black/5" />
    ),
  }
);

const loadCategoriesMegaMenu = () =>
  import('./categories/CategoriesMegaMenu').then((mod) => mod.CategoriesMegaMenu);

const CategoriesMegaMenu = dynamic(loadCategoriesMegaMenu, {
  ssr: false,
  loading: () => null,
});

const loadProductsMegaMenu = () =>
  import('./products/ProductsMegaMenu').then((mod) => mod.ProductsMegaMenu);

const ProductsMegaMenu = dynamic(loadProductsMegaMenu, {
  ssr: false,
  loading: () => null,
});

const MobileCategoriesDrawer = dynamic(
  () => import('./navigation/MobileCategoriesDrawer').then((mod) => mod.MobileCategoriesDrawer),
  { ssr: false, loading: () => null }
);

// "Como funciona" saiu da navegação primária desktop e segue acessível no rodapé (Suporte).
const primaryLinks = [
  { label: 'companies', href: '/companies' },
  { label: 'content', href: '/blog' },
] as const;

export default function Navbar() {
  const { messages, enabled, locale } = useLocale();
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isMegaMenuOpen, setIsMegaMenuOpen] = useState(false);
  const [megaMenuMounted, setMegaMenuMounted] = useState(false);
  const [mobileDrawerMounted, setMobileDrawerMounted] = useState(false);
  const megaMenuRef = useRef<HTMLDivElement | null>(null);
  const megaMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [isProductsMenuOpen, setIsProductsMenuOpen] = useState(false);
  const [productsMenuMounted, setProductsMenuMounted] = useState(false);
  const productsMenuRef = useRef<HTMLDivElement | null>(null);
  const productsMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const { user, isAuthenticated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const reviewerMobileShell = isAuthenticated && user?.role === 'review' && !!pathname?.startsWith('/review-dashboard');
  const publicPath = (path: string) => publicNavigationPath(path, localeFromPath(pathname));
  const categoriesMegaMenuId = 'categories-mega-menu';
  const productsMegaMenuId = 'products-mega-menu';
  const mobileCategoriesDrawerId = 'mobile-categories-drawer';

  const {
    unreadCount,
    unreadMessagesCount,
    fetchUnreadCount,
    fetchUnreadMessagesCount,
    toggleChat,
  } = useNotificationStore();

  useEffect(() => {
    if (isAuthenticated) {
      fetchUnreadCount();
      fetchUnreadMessagesCount();
    }
  }, [isAuthenticated, fetchUnreadCount, fetchUnreadMessagesCount]);

  const handleLocationSelect = (location: { state: string; city?: string }) => {
    if (pathname !== '/' && !pathname?.startsWith('/companies')) {
      const params = new URLSearchParams();
      if (location.state) params.set('state', location.state);
      if (location.city) params.set('city', location.city);
      router.push(`/companies?${params.toString()}`);
    }
  };

  const handleSearch = (query: string) => {
    router.push(`/search?q=${encodeURIComponent(query)}&sort=rating&page=1`);
  };

  const prewarmMegaMenu = useCallback(() => {
    if (!megaMenuMounted) setMegaMenuMounted(true);
    void loadCategoriesMegaMenu();
    void preloadCategoriesTree();
  }, [megaMenuMounted]);

  const openMegaMenu = () => {
    prewarmMegaMenu();
    setIsProductsMenuOpen(false);
    setIsMegaMenuOpen(true);
  };

  const closeMegaMenu = useCallback(() => {
    setIsMegaMenuOpen(false);
    megaMenuTriggerRef.current?.focus();
  }, []);

  const toggleMegaMenu = () => {
    prewarmMegaMenu();
    setIsProductsMenuOpen(false);
    setIsMegaMenuOpen((current) => !current);
  };

  const prewarmProductsMenu = useCallback(() => {
    if (!productsMenuMounted) setProductsMenuMounted(true);
    void loadProductsMegaMenu();
    preloadProductNavigation();
  }, [productsMenuMounted]);

  const openProductsMenu = () => {
    prewarmProductsMenu();
    setIsMegaMenuOpen(false);
    setIsProductsMenuOpen(true);
  };

  const toggleProductsMenu = () => {
    prewarmProductsMenu();
    setIsMegaMenuOpen(false);
    setIsProductsMenuOpen((current) => !current);
  };

  const closeProductsMenu = useCallback(() => {
    setIsProductsMenuOpen(false);
    productsMenuTriggerRef.current?.focus();
  }, []);

  const dismissProductsMenu = useCallback(() => setIsProductsMenuOpen(false), []);

  const openMobileDrawer = () => {
    if (!mobileDrawerMounted) setMobileDrawerMounted(true);
    setIsMobileDrawerOpen(true);
  };

  useEffect(() => {
    if (!isMegaMenuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (megaMenuRef.current && !megaMenuRef.current.contains(event.target as Node)) {
        setIsMegaMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMegaMenuOpen]);

  useEffect(() => {
    if (!isProductsMenuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (productsMenuRef.current && !productsMenuRef.current.contains(event.target as Node)) {
        setIsProductsMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isProductsMenuOpen]);

  // Troca de rota fecha os menus desktop.
  useEffect(() => {
    setIsMegaMenuOpen(false);
    setIsProductsMenuOpen(false);
  }, [pathname]);

  if (pathname?.startsWith('/f/')) return null;
  if (pathname?.startsWith('/dashboard')) return null;

  return (
    <nav className="sticky top-0 z-[1000] border-b border-brand-borderSoft bg-white pt-[var(--safe-area-inset-top)] max-w-full overflow-x-clip">
      {/* Ticker empresarial desabilitado temporariamente acima da navbar (espaço reservado para AS Watch). */}
      <div
        data-testid="site-header-content"
        className={cn(
          'mx-auto flex h-[56px] min-w-0 items-center gap-1.5 px-3 sm:px-4 dashboard:px-4 xl:h-[60px] xl:gap-3 2xl:gap-4',
          // The Home alone shares the 1330px / 16px content grid with its hero and ribbons.
          pathname === '/' ? 'max-w-[1330px] md:px-4' : 'max-w-[1500px] xl:px-6'
        )}
      >
        <Link
          href={publicPath("/")}
          aria-label={locale === "pt-BR" ? "Home Avalia Solar" : `${messages.home} Avalia Solar`}
          className="flex shrink-0 items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2"
        >
          <BrandLogo className={cn("h-7 sm:h-8 dashboard:h-7 xl:h-[30px]", enabled && "h-6 sm:h-8 dashboard:h-7")} priority={pathname === '/'} />
        </Link>

        <div className="hidden min-w-0 flex-1 items-center gap-2 dashboard:flex xl:gap-3 2xl:gap-4">
          <NavbarSearch
            className="w-[180px] min-w-[150px] dashboard:w-[190px] xl:w-[260px] 2xl:w-[340px]"
            inputClassName="border-brand-border bg-slate-50"
            placeholder={messages.searchPlaceholder}
            onSearch={handleSearch}
          />

          <div className="w-[130px] shrink-0 dashboard:w-[140px] xl:w-[170px] 2xl:w-[200px]">
            <LocationSearch
              className="w-full border-brand-border bg-slate-50"
              onLocationSelect={handleLocationSelect}
            />
          </div>

          <div
            className="ml-auto flex h-full shrink-0 items-center gap-0.5 xl:gap-1"
            aria-label={messages.mainNavigation}
          >
            <Link
              href={publicPath(primaryLinks[0].href)}
              prefetch={true}
              className="inline-flex h-[38px] xl:h-[40px] items-center whitespace-nowrap rounded-md px-1.5 xl:px-2.5 text-xs xl:text-[13px] font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
            >
              {messages[primaryLinks[0].label]}
            </Link>

            <div
              ref={megaMenuRef}
              className="static"
              onPointerEnter={prewarmMegaMenu}
              onMouseEnter={openMegaMenu}
              onMouseLeave={() => setIsMegaMenuOpen(false)}
            >
              <Button
                ref={megaMenuTriggerRef}
                type="button"
                variant="ghost"
                className={cn(
                  'h-[38px] xl:h-[40px] whitespace-nowrap rounded-md px-1.5 xl:px-2.5 text-xs xl:text-[13px] font-semibold text-slate-700 hover:bg-slate-50 hover:text-brand-blue',
                  isMegaMenuOpen && 'bg-slate-50 text-brand-blue'
                )}
                onClick={toggleMegaMenu}
                onFocus={prewarmMegaMenu}
                aria-expanded={isMegaMenuOpen}
                aria-controls={megaMenuMounted ? categoriesMegaMenuId : undefined}
                aria-haspopup="dialog"
              >
                {messages.categories}
                <ChevronDown
                  className={cn(
                    'ml-1 h-3.5 w-3.5 transition-transform',
                    isMegaMenuOpen && 'rotate-180'
                  )}
                  aria-hidden="true"
                />
              </Button>

              {megaMenuMounted ? (
                <CategoriesMegaMenu
                  id={categoriesMegaMenuId}
                  isOpen={isMegaMenuOpen}
                  onClose={closeMegaMenu}
                />
              ) : null}
            </div>

            <div
              ref={productsMenuRef}
              className="relative"
              onPointerEnter={prewarmProductsMenu}
              onMouseEnter={openProductsMenu}
              onMouseLeave={dismissProductsMenu}
            >
              <Button
                ref={productsMenuTriggerRef}
                type="button"
                variant="ghost"
                data-testid="navbar-products-trigger"
                className={cn(
                  'h-[38px] xl:h-[40px] whitespace-nowrap rounded-md px-1.5 xl:px-2.5 text-xs xl:text-[13px] font-semibold text-slate-700 hover:bg-slate-50 hover:text-brand-blue',
                  isProductsMenuOpen && 'bg-slate-50 text-brand-blue'
                )}
                onClick={toggleProductsMenu}
                onFocus={prewarmProductsMenu}
                aria-expanded={isProductsMenuOpen}
                aria-controls={productsMenuMounted ? productsMegaMenuId : undefined}
              >
                {messages.products}
                <ChevronDown
                  className={cn(
                    'ml-1 h-3.5 w-3.5 transition-transform',
                    isProductsMenuOpen && 'rotate-180'
                  )}
                  aria-hidden="true"
                />
              </Button>

              {productsMenuMounted ? (
                <ProductsMegaMenu
                  id={productsMegaMenuId}
                  isOpen={isProductsMenuOpen}
                  onClose={closeProductsMenu}
                  onNavigate={dismissProductsMenu}
                />
              ) : null}
            </div>

            {primaryLinks.slice(1).map((link) => (
              <Link
                key={link.href}
                href={publicPath(link.href)}
                className="inline-flex h-[38px] xl:h-[40px] items-center whitespace-nowrap rounded-md px-1.5 xl:px-2.5 text-xs xl:text-[13px] font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
              >
                {messages[link.label]}
              </Link>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-1 xl:gap-1.5 border-l border-brand-borderSoft pl-2 xl:pl-3">
            {!isAuthenticated ? (
              <>
                <Button
                  asChild
                  variant="ghost"
                  className="h-[38px] xl:h-[40px] rounded-md px-2 xl:px-2.5 text-xs xl:text-[13px] font-semibold text-slate-700"
                >
                  <Link href="/login">
                    <UserIcon className="mr-1 h-3.5 w-3.5 xl:h-4 xl:w-4" aria-hidden="true" />
                    {messages.signIn}
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="h-[38px] xl:h-[40px] rounded-md border-blue-300 px-2 xl:px-3 text-[11px] xl:text-xs font-semibold text-blue-700 shadow-none"
                >
                  <Link href="/register" rel="nofollow">{messages.forCompanies}</Link>
                </Button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                {user?.role !== 'review' ? (
                  <CompanySwitcher className="hidden h-9 w-40 lg:block" />
                ) : null}

                <button
                  className="relative rounded-full bg-slate-100 p-2 text-slate-600 transition-colors hover:bg-blue-50 hover:text-blue-600"
                  aria-label={messages.messages}
                  onClick={() => toggleChat()}
                >
                  <div className="relative">
                    <MessageSquare className="h-5 w-5 text-slate-800" />
                    {unreadMessagesCount > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-bold text-white shadow-md ring-1 ring-white">
                        {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
                      </span>
                    )}
                  </div>
                </button>

                {/* Notification Icon */}
                <Link
                  href={
                    user?.role === 'review'
                      ? '/review-dashboard/notifications'
                      : '/dashboard/notifications'
                  }
                  prefetch={false}
                  className="relative flex items-center justify-center p-2 text-slate-700 transition-colors hover:bg-slate-100 hover:text-blue-600 rounded-lg focus:outline-none"
                  aria-label={messages.notifications}
                >
                  <div className="relative">
                    <Bell className="h-5 w-5 text-slate-800" />
                    {unreadCount > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-bold text-white shadow-md ring-1 ring-white">
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </span>
                    )}
                  </div>
                </Link>

                <UserAvatarDropdown />
              </div>
            )}
          </div>
        </div>

        {/* Mobile Search Input Pill (estilo OLX / Marketplace) */}
        <div className={cn("flex flex-1 min-w-0 items-center px-1.5 sm:px-2 dashboard:hidden", reviewerMobileShell && "justify-end")}>
          <Link
            href="/search"
            aria-label={messages.mobileSearch}
            className={cn("flex h-9 w-full items-center gap-2 rounded-full border border-slate-200 bg-slate-50/90 px-3 text-xs text-slate-500 shadow-2xs transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500", reviewerMobileShell && "max-lg:h-11 max-lg:w-11 max-lg:justify-center max-lg:px-0")}
          >
            <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span className={cn("truncate", reviewerMobileShell && "max-lg:sr-only")}>{messages.mobileSearch}</span>
          </Link>
        </div>

        {/* Reviewer profile popover is also available in mobile/PWA.
            Other account roles retain their existing global navigation. */}
        {isAuthenticated && user?.role === 'review' && pathname?.startsWith('/review-dashboard') && (
          <div className="hidden shrink-0 items-center lg:flex dashboard:hidden">
            <UserAvatarDropdown compact />
          </div>
        )}

        <LanguageSwitcher compact />

        {/* Mobile Hamburger Menu Button */}
        <div className={cn("flex shrink-0 items-center dashboard:hidden", reviewerMobileShell && "max-lg:hidden")}>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={openMobileDrawer}
            aria-label={isMobileDrawerOpen ? messages.closeMenu : messages.openMenu}
            aria-expanded={isMobileDrawerOpen}
            aria-controls={mobileDrawerMounted ? mobileCategoriesDrawerId : undefined}
            className="h-9 w-9 shrink-0 rounded-lg border-slate-200 bg-white text-slate-700 shadow-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {mobileDrawerMounted ? (
        <MobileCategoriesDrawer
          id={mobileCategoriesDrawerId}
          isOpen={isMobileDrawerOpen}
          onClose={() => setIsMobileDrawerOpen(false)}
        />
      ) : null}
    </nav>
  );
}
