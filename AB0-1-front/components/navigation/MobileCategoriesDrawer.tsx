'use client';

import React, { useEffect, useId, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  BookOpen,
  Building2,
  ChevronRight,
  ChevronDown,
  Compass,
  UserRound,
  BriefcaseBusiness,
  Grid2X2,
  HelpCircle,
  Info,
  LogOut,
  Megaphone,
  Package,
  PlayCircle,
  RefreshCw,
  Search,
  X,
  Zap,
} from 'lucide-react';

import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { useCategoriesTree, type CategoryTreeNode } from '@/hooks/useCategoriesTree';
import { normalizeCategoryKey } from '@/lib/categoryIcons';
import { getFullImageUrl } from '@/utils/image';
import { CategoryMotionIcon } from '../categories/CategoryMotionIcon';
import { useAuth } from '@/contexts/AuthContext';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { DRAWER_COPY } from '@/lib/i18n/drawer-copy';
import { localizeCategoryContent } from '@/lib/i18n/home-copy';
import { NAVIGATION_MESSAGES, type Locale } from '@/lib/i18n/navigation';
import { localeFromPath, publicNavigationPath } from '@/lib/i18n/routes';
import { dashboardText } from '@/lib/i18n/dashboard-copy';
import { canAccessReviewDashboard } from '@/lib/auth/role-access';
import { reviewerNavItems, mobileDrawerItems } from '@/components/review-dashboard/reviewerNavigation';
import { cn } from '@/lib/utils';

type MobileMenuView = 'main' | 'categories';
type ReviewerMenuGroup = 'account' | 'explore' | 'business' | 'help';

const MOBILE_NAV_ICON_SIZE = 20;
const MOBILE_NAV_ICON_WRAPPER_CLASS = 'flex h-6 w-6 shrink-0 items-center justify-center';
const MOBILE_NAV_ICON_CLASS = 'h-5 w-5 shrink-0';
const MOBILE_NAV_CHEVRON_CLASS = 'h-[18px] w-[18px] shrink-0 text-slate-400';
const MOBILE_NAV_ITEM_CLASS =
  'flex min-h-11 items-center gap-3 rounded-xl px-2 text-[15px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

interface MobileCategoriesDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  id?: string;
  reviewerMore?: boolean;
  onCloseAutoFocus?: (event: Event) => void;
}

function getCategoryHref(category: CategoryTreeNode) {
  return `/categories/${category.seo_url || category.slug}`;
}

function normalizeText(value: string) {
  return normalizeCategoryKey(value).replace(/-/g, ' ');
}

function localizeCategoryName(category: CategoryTreeNode, locale: Locale): string {
  return localizeCategoryContent(locale, {
    name: category.name,
    slug: category.slug,
    seo_url: category.seo_url,
  }).name;
}

function matchesCategoryQuery(category: CategoryTreeNode, normalizedQuery: string, locale: Locale) {
  const rawMatch = normalizeText(category.name).includes(normalizedQuery);
  if (rawMatch) return true;
  if (locale === 'pt-BR') return false;
  const localized = localizeCategoryName(category, locale);
  return (
    normalizeText(localized).includes(normalizedQuery) ||
    localized.toLowerCase().includes(normalizedQuery)
  );
}

function filterMainCategories(categories: CategoryTreeNode[], query: string, locale: Locale) {
  const trimmed = query.trim();
  const normalizedQuery = normalizeText(trimmed) || trimmed.toLowerCase();
  if (!normalizedQuery) return categories;

  return categories.filter((category) => {
    const categoryMatches = matchesCategoryQuery(category, normalizedQuery, locale);
    const childMatches = category.children?.some((child) =>
      matchesCategoryQuery(child, normalizedQuery, locale)
    );
    return categoryMatches || childMatches;
  });
}

function filterSubcategories(category: CategoryTreeNode, query: string, locale: Locale) {
  const trimmed = query.trim();
  const normalizedQuery = normalizeText(trimmed) || trimmed.toLowerCase();
  const children = category.children || [];
  if (!normalizedQuery) return children;

  return children.filter((child) => matchesCategoryQuery(child, normalizedQuery, locale));
}

export const MobileCategoriesDrawer: React.FC<MobileCategoriesDrawerProps> = ({
  isOpen,
  onClose,
  id = 'mobile-categories-drawer',
  reviewerMore = false,
  onCloseAutoFocus,
}) => {
  const { user, isAuthenticated, logout } = useAuth();
  const router = useRouter();
  const { enabled, locale } = useLocale();
  const activeLocale: Locale = enabled ? locale : 'pt-BR';
  const copy = DRAWER_COPY[activeLocale];
  const messages = NAVIGATION_MESSAGES[activeLocale];
  const pathname = usePathname();
  const currentLocale = localeFromPath(pathname);
  const publicPath = (path: string) => publicNavigationPath(path, currentLocale);
  const { categories, loading, error } = useCategoriesTree();
  const [view, setView] = useState<MobileMenuView>('main');
  const [selectedCategory, setSelectedCategory] = useState<CategoryTreeNode | null>(null);
  const [query, setQuery] = useState('');
  const [expandedGroup, setExpandedGroup] = useState<ReviewerMenuGroup | null>('account');

  useEffect(() => {
    if (!isOpen) {
      setView('main');
      setSelectedCategory(null);
      setQuery('');
      setExpandedGroup('account');
    }
  }, [isOpen]);

  const handleViewAllCategories = () => {
    closeDrawer();
    router.push(publicPath('/categories'));
  };

  const visibleCategories = useMemo(
    () => filterMainCategories(categories, query, activeLocale),
    [categories, query, activeLocale]
  );

  const visibleSubcategories = useMemo(
    () => (selectedCategory ? filterSubcategories(selectedCategory, query, activeLocale) : []),
    [selectedCategory, query, activeLocale]
  );

  const selectedCategoryLabel = selectedCategory
    ? localizeCategoryName(selectedCategory, activeLocale)
    : null;

  const closeDrawer = () => {
    onClose();
    setView('main');
    setSelectedCategory(null);
    setQuery('');
  };

  const openCategory = (category: CategoryTreeNode) => {
    setSelectedCategory(category);
    setQuery('');
  };

  const openCategories = () => {
    setView('categories');
    setSelectedCategory(null);
    setQuery('');
  };

  const goBack = () => {
    if (selectedCategory) {
      setSelectedCategory(null);
    } else {
      setView('main');
    }
    setQuery('');
  };

  const handleLogout = async () => {
    await logout();
    closeDrawer();
    if (reviewerMore) router.push('/login');
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && closeDrawer()}>
      <SheetContent
        id={id}
        side="left"
        aria-describedby={undefined}
        onCloseAutoFocus={onCloseAutoFocus}
        overlayClassName="glass-scrim bg-slate-950/30 backdrop-blur-[8px] backdrop-saturate-[1.4]"
        className={cn("bottom-0 top-0 flex h-dvh max-h-dvh w-[min(320px,84vw)] max-w-[calc(100vw-48px)] flex-col gap-0 rounded-r-2xl border-r border-border/70 bg-card p-0 shadow-[8px_0_24px_rgba(15,23,42,0.12)] sm:w-[320px] [&>button]:hidden motion-reduce:animate-none", reviewerMore && "data-[state=open]:duration-200 data-[state=closed]:duration-200")}
      >
        {(!reviewerMore || view !== 'main') && (
          <SheetTitle className="sr-only">{view === 'categories' ? selectedCategoryLabel || messages.categories : messages.mainNavigation}</SheetTitle>
        )}
        <header className={cn("shrink-0 border-b border-border/70 px-4 pt-[max(0.75rem,var(--safe-area-inset-top))]", reviewerMore ? "pb-2" : "pb-3")}>
          <div className="flex min-h-10 items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {view === 'categories' && (
                <button
                  type="button"
                  onClick={goBack}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-950 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500"
                  aria-label={selectedCategory ? copy.backCategories : copy.backMain}
                >
                  <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
              {view === 'main' ? (
                reviewerMore ? <SheetTitle className="text-base font-semibold">{dashboardText(process.env.NEXT_PUBLIC_I18N_DASHBOARD_PREVIEW === 'true' ? activeLocale : 'pt-BR', 'Menu')}</SheetTitle> : <BrandLogo className="h-7" sizes="120px" />
              ) : (
                <h2 className="truncate text-lg font-semibold tracking-tight text-slate-950">
                  {selectedCategoryLabel || messages.categories}
                </h2>
              )}
            </div>

            <button
              type="button"
              onClick={closeDrawer}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-neutral-900 transition-colors hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500"
              aria-label={messages.closeMenu}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {reviewerMore && view === 'categories' && selectedCategoryLabel && (
            <nav aria-label={messages.mainNavigation} className="mt-2 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
              <span className="shrink-0">{messages.categories}</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span aria-current="page" className="min-w-0 truncate">{selectedCategoryLabel}</span>
            </nav>
          )}
          {view === 'categories' && (
            <label className="mt-4 flex h-11 items-center gap-2.5 rounded-xl border border-neutral-300 bg-white px-3.5 text-neutral-500 focus-within:border-neutral-900 focus-within:ring-2 focus-within:ring-neutral-500/20">
              <Search className="h-[18px] w-[18px] shrink-0 text-slate-950" aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={
                  selectedCategoryLabel
                    ? copy.searchIn.replace('{name}', () => selectedCategoryLabel)
                    : copy.searchCategories
                }
                aria-label={
                  selectedCategoryLabel
                    ? copy.searchIn.replace('{name}', () => selectedCategoryLabel)
                    : copy.searchCategories
                }
                className="min-w-0 flex-1 bg-transparent text-sm font-medium text-slate-950 outline-none placeholder:text-slate-400"
              />
            </label>
          )}
        </header>

        <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain px-4", reviewerMore ? "pb-[calc(12px+var(--safe-area-inset-bottom,0px))] pt-3" : "pb-24 pt-4")}>
          {view === 'main' ? (
            <MainMenu
              user={user}
              isAuthenticated={isAuthenticated}
              onClose={closeDrawer}
              onOpenCategories={openCategories}
              onLogout={handleLogout}
              publicPath={publicPath}
              locale={activeLocale}
              pathname={pathname}
              reviewerMore={reviewerMore}
              expandedGroup={expandedGroup}
              onExpandGroup={setExpandedGroup}
            />
          ) : loading ? (
            <LoadingList />
          ) : error && categories.length === 0 ? (
            <ErrorState locale={activeLocale} />
          ) : selectedCategory ? (
            <SubcategoryView
              category={selectedCategory}
              subcategories={visibleSubcategories}
              onClose={closeDrawer}
              locale={activeLocale}
            />
          ) : (
            <MainCategoriesView
              categories={visibleCategories}
              onOpenCategory={openCategory}
              onClose={closeDrawer}
              locale={activeLocale}
            />
          )}
        </div>

        {view === 'categories' && (
          <div className="shrink-0 border-t border-neutral-200 bg-[#fafafa] px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3">
            <button
              type="button"
              onClick={handleViewAllCategories}
              className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-br from-neutral-900 to-neutral-700 text-sm font-semibold text-white shadow-[0_4px_12px_rgba(0,0,0,0.12)] transition-colors hover:from-black hover:to-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500"
            >
              <Grid2X2 className="h-[18px] w-[18px]" aria-hidden="true" />
              {isAuthenticated ? copy.viewAll : copy.signInCategories}
            </button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};
function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'US';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function isPathActive(pathname: string, href: string) {
  const clean = href.split('#')[0].split('?')[0];
  if (!clean || clean === '/') return false;
  return pathname === clean || pathname.startsWith(`${clean}/`);
}

function DrawerLink({
  href,
  label,
  icon: Icon,
  onClose,
  active = false,
}: {
  href: string;
  label: string;
  icon: React.ElementType;
  onClose: () => void;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      onClick={onClose}
      aria-current={active ? 'page' : undefined}
      className={cn(
        MOBILE_NAV_ITEM_CLASS,
        active ? 'bg-primary/10 font-semibold text-primary' : 'text-slate-900 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800'
      )}
    >
      <span className={MOBILE_NAV_ICON_WRAPPER_CLASS} aria-hidden="true">
        <Icon
          className={cn(MOBILE_NAV_ICON_CLASS, active ? 'text-primary' : 'text-slate-600 dark:text-slate-300')}
          size={MOBILE_NAV_ICON_SIZE}
          strokeWidth={active ? 2.1 : 1.8}
        />
      </span>
      <span className="min-w-0 flex-1 break-words leading-5">{label}</span>
    </Link>
  );
}

function DrawerSectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-2 pb-1 pt-4 text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
      {children}
    </p>
  );
}

function ReviewerAccordionSection({ group, label, icon: Icon, expanded, onToggle, children }: {
  group: ReviewerMenuGroup;
  label: string;
  icon: React.ElementType;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const panelId = useId();
  return (
    <section className="min-w-0">
      <h3>
        <button type="button" data-testid={`reviewer-menu-group-${group}`} aria-expanded={expanded} aria-controls={panelId} onClick={onToggle}
          className={cn('flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', expanded ? 'bg-primary/10 text-primary' : 'text-foreground hover:bg-muted')}>
          <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 break-words">{label}</span>
          <ChevronDown className={cn('h-4 w-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none', expanded && 'rotate-180')} aria-hidden="true" />
        </button>
      </h3>
      <div id={panelId} hidden={!expanded} className="ml-3 mt-1 border-l border-border/70 pl-2">
        {children}
      </div>
    </section>
  );
}

function MainMenu({
  user,
  isAuthenticated,
  onClose,
  onOpenCategories,
  onLogout,
  publicPath,
  locale,
  pathname,
  reviewerMore = false,
  expandedGroup,
  onExpandGroup,
}: {
  user: ReturnType<typeof useAuth>['user'];
  isAuthenticated: boolean;
  onClose: () => void;
  onOpenCategories: () => void;
  onLogout: () => Promise<void>;
  publicPath: (path: string) => string;
  locale: Locale;
  pathname: string;
  reviewerMore?: boolean;
  expandedGroup: ReviewerMenuGroup | null;
  onExpandGroup: (group: ReviewerMenuGroup | null) => void;
}) {
  const copy = DRAWER_COPY[locale];
  const messages = NAVIGATION_MESSAGES[locale];
  const current = pathname || '/';

  // Início e Comparar ficam na barra inferior; o menu leva ao restante.
  const exploreLinks = [
    { href: publicPath('/companies'), label: messages.companies, icon: Building2 },
    { href: publicPath('/products'), label: messages.products, icon: Package },
  ];

  // Reutiliza o registry, mas Mensagens pertence à barra inferior pública.
  const isReviewerArea = !!user && canAccessReviewDashboard(user.role);
  const accountLinks = isReviewerArea
    ? (reviewerMore ? mobileDrawerItems : reviewerNavItems.filter((item) => item.id !== 'chat')).map((item) => ({
        href: !reviewerMore && item.id === 'favorites' ? '/favorites' : item.href,
        label: dashboardText(reviewerMore && process.env.NEXT_PUBLIC_I18N_DASHBOARD_PREVIEW !== 'true' ? 'pt-BR' : locale, item.label),
        icon: item.icon,
      }))
    : user?.role === 'company'
      ? [{ href: '/dashboard', label: copy.dashboard, icon: Zap }]
      : [];
  const panelHref = user?.role === 'company' ? '/dashboard' : '/review-dashboard';

  const helpLinks = [
    { href: '/#como-funciona', label: messages.howItWorks, icon: PlayCircle },
    { href: publicPath('/blog'), label: messages.content, icon: BookOpen },
    { href: '/help', label: copy.help, icon: HelpCircle },
    { href: '/about', label: copy.about, icon: Info },
  ];

  const logoutButton = (
    <button type="button" onClick={() => void onLogout()} data-testid="mobile-drawer-logout"
      className={cn(MOBILE_NAV_ITEM_CLASS, 'w-full text-left text-danger hover:bg-danger/10')}>
      <span className={MOBILE_NAV_ICON_WRAPPER_CLASS} aria-hidden="true">
        <LogOut className={MOBILE_NAV_ICON_CLASS} size={MOBILE_NAV_ICON_SIZE} strokeWidth={1.8} />
      </span>
      <span className="min-w-0 flex-1">{copy.logout}</span>
    </button>
  );
  const accountSection = isAuthenticated ? (
    <>
      <DrawerSectionLabel>{copy.account}</DrawerSectionLabel>
      <nav aria-label={copy.account}>
        {accountLinks.map((link) => <DrawerLink key={link.href} {...link} active={isPathActive(current, link.href)} onClose={onClose} />)}
        {logoutButton}
      </nav>
    </>
  ) : null;
  const exploreSection = (
    <nav aria-label={copy.explore}>
        {exploreLinks.map((link) => (
          <DrawerLink key={link.href} {...link} active={isPathActive(current, link.href)} onClose={onClose} />
        ))}
        <button
          type="button"
          onClick={onOpenCategories}
          aria-haspopup="true"
          data-testid="mobile-drawer-categories"
          className={cn(MOBILE_NAV_ITEM_CLASS, 'w-full text-left text-slate-900 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800')}
        >
          <span className={MOBILE_NAV_ICON_WRAPPER_CLASS} aria-hidden="true">
            <Grid2X2 className={cn(MOBILE_NAV_ICON_CLASS, 'text-slate-600 dark:text-slate-300')} size={MOBILE_NAV_ICON_SIZE} strokeWidth={1.8} />
          </span>
          <span className="min-w-0 flex-1">{messages.categories}</span>
          <ChevronRight className={MOBILE_NAV_CHEVRON_CLASS} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </nav>
  );
  const businessSection = (
    <Link
        href="/pricing"
        onClick={onClose}
        data-testid="mobile-drawer-advertise"
        className="flex items-center gap-3 rounded-xl border border-highlight/40 bg-highlight/10 p-3 transition-colors hover:bg-highlight/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Megaphone className="h-5 w-5 shrink-0 text-warning" strokeWidth={1.8} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-slate-950 dark:text-white">{copy.advertisePlans}</span>
          <span className="block text-[13px] text-slate-600 dark:text-slate-300">{copy.advertiseHint}</span>
        </span>
      </Link>
  );
  const helpSection = (
    <nav aria-label={copy.helpAbout}>
        {helpLinks.map((link) => (
          <DrawerLink key={link.href} {...link} active={isPathActive(current, link.href)} onClose={onClose} />
        ))}
      </nav>
  );

  return (
    <div data-testid="mobile-main-menu" className="pb-4">
      {reviewerMore ? null : isAuthenticated && user ? (
        <Link
          href={panelHref}
          onClick={onClose}
          data-testid="mobile-drawer-user"
          className="mb-1 flex items-center gap-3 rounded-xl border border-border/70 p-2.5 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-slate-800"
        >
          {user.avatar_url ? (
            <Image
              src={getFullImageUrl(user.avatar_url)}
              alt=""
              width={40}
              height={40}
              unoptimized
              className="h-10 w-10 rounded-full border border-border object-cover"
            />
          ) : (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
              {initialsFromName(user.name)}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-semibold text-slate-950 dark:text-white">{user.name}</span>
            <span className="block truncate text-[13px] font-medium text-primary">{copy.viewPanel}</span>
          </span>
          <ChevronRight className={MOBILE_NAV_CHEVRON_CLASS} aria-hidden="true" />
        </Link>
      ) : (
        <div className="mb-1">
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{copy.guestIntro}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button
              asChild
              className="h-11 rounded-xl bg-primary px-2 text-sm font-semibold text-primary-foreground shadow-none hover:bg-primary/90"
            >
              <Link href="/login" onClick={onClose}>
                {copy.signIn}
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-11 rounded-xl border-slate-300 bg-white px-2 text-sm font-semibold text-slate-900 shadow-none hover:bg-slate-50"
            >
              <Link href="/register" onClick={onClose}>
                {copy.register}
              </Link>
            </Button>
          </div>
        </div>
      )}

      {reviewerMore ? (
        <div className="space-y-1">
          {isAuthenticated && user && (
            <div className="mb-3 flex items-center gap-3 border-b border-border/70 pb-3">
              {user.avatar_url ? (
                <Image src={getFullImageUrl(user.avatar_url)} alt="" width={40} height={40} unoptimized className="h-10 w-10 shrink-0 rounded-full border border-border object-cover" />
              ) : (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">{initialsFromName(user.name)}</span>
              )}
              <span className="min-w-0 break-words text-sm font-semibold text-foreground">{user.name}</span>
            </div>
          )}
          {isAuthenticated && (
            <ReviewerAccordionSection group="account" label={copy.account} icon={UserRound} expanded={expandedGroup === 'account'} onToggle={() => onExpandGroup(expandedGroup === 'account' ? null : 'account')}>
              <nav aria-label={copy.account}>
                {accountLinks.map((link) => <DrawerLink key={link.href} {...link} active={isPathActive(current, link.href)} onClose={onClose} />)}
              </nav>
            </ReviewerAccordionSection>
          )}
          <ReviewerAccordionSection group="explore" label={copy.explore} icon={Compass} expanded={expandedGroup === 'explore'} onToggle={() => onExpandGroup(expandedGroup === 'explore' ? null : 'explore')}>
            {exploreSection}
          </ReviewerAccordionSection>
          <ReviewerAccordionSection group="business" label={messages.forCompanies} icon={BriefcaseBusiness} expanded={expandedGroup === 'business'} onToggle={() => onExpandGroup(expandedGroup === 'business' ? null : 'business')}>
            {businessSection}
          </ReviewerAccordionSection>
          <ReviewerAccordionSection group="help" label={copy.helpAbout} icon={HelpCircle} expanded={expandedGroup === 'help'} onToggle={() => onExpandGroup(expandedGroup === 'help' ? null : 'help')}>
            {helpSection}
          </ReviewerAccordionSection>
          {isAuthenticated && <div className="mt-3 border-t border-border/70 pt-2">{logoutButton}</div>}
        </div>
      ) : (
        <>
          <DrawerSectionLabel>{copy.explore}</DrawerSectionLabel>
          {exploreSection}
          {accountSection}
          <DrawerSectionLabel>{messages.forCompanies}</DrawerSectionLabel>
          {businessSection}
          <DrawerSectionLabel>{copy.helpAbout}</DrawerSectionLabel>
          {helpSection}
        </>
      )}
    </div>
  );
}

function LoadingList() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 5 }).map((_, index) => (
        <div
          key={index}
          className="flex h-[68px] items-center gap-3 rounded-2xl border border-neutral-200 bg-white px-3 shadow-[0_2px_8px_rgba(0,0,0,0.03)]"
        >
          <Skeleton className="h-11 w-11 rounded-2xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-[18px] w-[18px] rounded-full" />
        </div>
      ))}
    </div>
  );
}

function ErrorState({ locale }: { locale: Locale }) {
  const copy = DRAWER_COPY[locale];
  return (
    <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
      <div className="mb-4 rounded-2xl border border-neutral-200 bg-[#f0f0f0] p-4 text-neutral-700">
        <Zap className="h-8 w-8" aria-hidden="true" />
      </div>
      <h3 className="mb-2 text-lg font-semibold text-slate-950">{copy.maintenance}</h3>
      <p className="mb-6 text-sm leading-relaxed text-slate-500">
        {copy.maintenanceBody}
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-neutral-300 bg-white px-6 text-sm font-semibold text-neutral-700 transition-colors hover:bg-[#f0f0f0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500"
      >
        <RefreshCw className="h-4 w-4 text-neutral-700" aria-hidden="true" />
        {copy.reload}
      </button>
    </div>
  );
}

function MainCategoriesView({
  categories,
  onOpenCategory,
  onClose,
  locale,
}: {
  categories: CategoryTreeNode[];
  onOpenCategory: (category: CategoryTreeNode) => void;
  onClose: () => void;
  locale: Locale;
}) {
  return (
    <div className="border-t border-slate-200">
      {categories.map((category) => {
        const hasChildren = category.children && category.children.length > 0;
        const displayName = localizeCategoryName(category, locale);

        const content = (
          <>
            <CategoryIcon
              name={category.name}
              slug={category.slug || category.seo_url}
              size="md"
            />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-semibold leading-tight text-slate-950">
                {displayName}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          </>
        );

        const cardClassName =
          'flex min-h-[58px] w-full items-center gap-3.5 border-b border-slate-100 bg-white px-2.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500';

        if (hasChildren) {
          return (
            <button
              key={category.id}
              type="button"
              onClick={() => onOpenCategory(category)}
              className={cardClassName}
            >
              {content}
            </button>
          );
        }

        return (
          <Link
            key={category.id}
            href={getCategoryHref(category)}
            onClick={onClose}
            className={cardClassName}
          >
            {content}
          </Link>
        );
      })}
    </div>
  );
}

function SubcategoryView({
  category,
  subcategories,
  onClose,
  locale,
}: {
  category: CategoryTreeNode;
  subcategories: CategoryTreeNode[];
  onClose: () => void;
  locale: Locale;
}) {
  const copy = DRAWER_COPY[locale];
  const categoryDisplayName = localizeCategoryName(category, locale);

  return (
    <div className="border-t border-slate-200">
      <Link
        href={getCategoryHref(category)}
        onClick={onClose}
        className="flex min-h-[64px] items-center gap-3.5 rounded-2xl border border-neutral-200 bg-[#f0f0f0] px-3 text-neutral-900 shadow-[0_2px_8px_rgba(0,0,0,0.03)] transition-colors hover:border-neutral-300 hover:bg-white"
      >
        <span
          className={
            MOBILE_NAV_ICON_WRAPPER_CLASS +
            ' rounded-2xl border border-neutral-200 bg-white text-neutral-700 shadow-[0_2px_8px_rgba(0,0,0,0.03)]'
          }
        >
          <Grid2X2
            className={MOBILE_NAV_ICON_CLASS}
            size={MOBILE_NAV_ICON_SIZE}
            strokeWidth={1.8}
            aria-hidden="true"
          />
        </span>
        <p className="min-w-0 flex-1 text-[15px] font-medium leading-tight">
          {copy.viewIn.replace('{name}', () => categoryDisplayName)}
        </p>
        <ChevronRight className={MOBILE_NAV_CHEVRON_CLASS} strokeWidth={1.75} aria-hidden="true" />
      </Link>

      {subcategories.map((subcategory) => {
        const subDisplayName = localizeCategoryName(subcategory, locale);
        return (
          <Link
            key={subcategory.id}
            href={getCategoryHref(subcategory)}
            onClick={onClose}
            className="flex min-h-[56px] items-center gap-3.5 border-b border-slate-100 bg-white px-2.5 transition-colors hover:bg-slate-50"
          >
            <CategoryIcon
              name={subcategory.name}
              slug={subcategory.slug || subcategory.seo_url}
              parentSlug={category.slug || category.seo_url}
              size="sm"
            />
            <p className="line-clamp-2 min-w-0 flex-1 text-sm font-medium leading-snug text-slate-950">
              {subDisplayName}
            </p>
            <ChevronRight
              className={MOBILE_NAV_CHEVRON_CLASS}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </Link>
        );
      })}
    </div>
  );
}

function CategoryIcon({
  name,
  slug,
  parentSlug,
  size = 'md',
}: {
  name: string;
  slug?: string | null;
  parentSlug?: string | null;
  size?: 'sm' | 'md';
}) {
  const isSmall = size === 'sm';
  const boxClasses = isSmall
    ? 'h-7 w-7 rounded-lg border border-slate-200 bg-white p-0.5'
    : 'h-8 w-8 rounded-lg border border-slate-200 bg-white p-1';
  const iconPixelSize = isSmall ? 22 : 24;

  return (
    <span
      className={`relative flex ${boxClasses} shrink-0 items-center justify-center overflow-hidden shadow-sm`}
      aria-hidden="true"
    >
      <CategoryMotionIcon
        slug={slug}
        name={name}
        parentSlug={parentSlug}
        size={iconPixelSize}
        motionMode="interactive"
      />
    </span>
  );
}
