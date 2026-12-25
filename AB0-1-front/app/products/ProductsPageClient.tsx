'use client';

import { useState, useMemo, useEffect, useRef, Suspense, useTransition } from 'react';
import { useCompareCopy } from '@/components/i18n/useCompareCopy';
import { TECHNICAL_FAMILIES, enabledTechnicalFamily } from '@/lib/products/technical-discovery';
import { useCatalogUi } from '@/components/i18n/useCatalogUi';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { discoveryCopy } from '@/lib/i18n/discovery-copy';
import { localeFromPath, publicNavigationPath } from '@/lib/i18n/routes';
import { resolveQuickProductCategories } from '@/lib/products/quick-product-categories';
import type {
  InitialProducts,
  InitialProductsResult,
  SsrCatalogErrorKind,
} from '@/lib/server/performance/products';
import { ProductSpecFilterValue, useProducts } from '@/hooks/useProducts';
import type { ProductCategoryFilter } from '@/hooks/useProducts';
import { encodeTechnicalFilters, decodeTechnicalFilters } from '@/lib/products/technical-filter-query';
import ProductCard from '@/components/ProductCard';
import { ProductGridErrorBoundary } from '@/components/products/ProductGridErrorBoundary';
import { Skeleton } from '@/components/ui/skeleton';
import { ProductsHeader } from '@/components/products/ProductsHeader';
import { ProductsFilters, type FilterState, type FilterValue } from '@/components/products/ProductsFilters';
import { ProductCategoryRail } from '@/components/products/ProductCategoryRail';
import {
  ProductQuickFilters,
  toggleStructuredQuickFilter,
} from '@/components/products/ProductQuickFilters';
import { CompactPagination } from '@/components/products/CompactPagination';
import { BrandSelector, brandIds } from '@/components/products/BrandSelector';
import { ProductViewToggle } from '@/components/products/ProductViewToggle';
import { BannerSlot } from '@/components/banners/BannerSlot';
import { Button } from '@/components/ui/button';
import { Filter, Building2, ChevronRight, RefreshCw, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { usePageTracking } from '@/hooks/usePageTracking';
import { useDebounce } from '@/hooks/useDebounce';
import Link from 'next/link';
import { track } from '@/lib/analytics/lazy';
import { CommunicationSurfaceManager } from '@/lib/communication-surface-manager';
import { readCatalogReturn, writeCatalogReturn, clearCatalogReturn, sameCatalogLocation } from '@/lib/products/catalog-return';
import { MARKETPLACE_UI } from '@/lib/products/marketplace-ui';
import { useFirstDataVisible } from '@/lib/analytics/first-data-visible';

function categoryTechnicalFamily(categories: ProductCategoryFilter[], categoryId: string, allFamilies: boolean, panelPilot: boolean) {
  const category = resolveQuickProductCategories(categories).find(item => item.categoryId !== null && String(item.categoryId) === categoryId);
  const family = category?.key === 'paineis' ? 'solar.painel' : category?.key === 'inversores' ? 'solar.inversor' : category?.key === 'baterias' ? 'solar.bateria' : null;
  return enabledTechnicalFamily(family, allFamilies, panelPilot);
}

interface ProductsPageClientProps {
  initialData: InitialProducts | null;
  initialSearchParamsKey: string;
  initialSsrStatus?: InitialProductsResult['status'];
  initialSsrErrorKind?: SsrCatalogErrorKind | null;
}

function ProductsPageContent({
  initialData,
  initialSearchParamsKey,
  initialSsrStatus,
  initialSsrErrorKind,
}: ProductsPageClientProps) {
  // GTM Page Tracking
  usePageTracking({
    type: 'other',
    title: 'Produtos - Avalia Solar',
  });

  const { locale } = useLocale();
  const labels = useCatalogUi();
  const { t } = useCompareCopy(true);
  const copy = discoveryCopy(locale);
  const pathname = usePathname();
  const routeLocale = localeFromPath(pathname);
  const catalogPath = publicNavigationPath('/products', routeLocale);
  const catalogLocale = process.env.NEXT_PUBLIC_I18N_CONTENT_PREVIEW === 'true' && locale !== 'pt-BR' ? locale : undefined;
  const searchParams = useSearchParams();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const hydratedInitial = !catalogLocale && initialSearchParamsKey === searchParams.toString() ? initialData : null;

  // Pagination State
  const [currentPage, setCurrentPage] = useState(() => {
    const page = Number(searchParams.get('page'));
    return Number.isSafeInteger(page) && page > 0 ? page : 1;
  });
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid'); // Grade compacta como padrão; lista continua disponível
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  useEffect(() => { if (mobileFiltersOpen) return CommunicationSurfaceManager.claim('filters_drawer'); }, [mobileFiltersOpen]);
  const itemsPerPage = 12;
  const technicalPilotEnabled = process.env.NEXT_PUBLIC_SOLAR_PANEL_FILTER_V2 === 'true';
  const allFamiliesEnabled = process.env.NEXT_PUBLIC_PRODUCT_TECHNICAL_FILTERS_V3 === 'true';
  const [technicalFamily, setTechnicalFamily] = useState(() => enabledTechnicalFamily(searchParams.get('product_type'), allFamiliesEnabled, technicalPilotEnabled));
  const requestedFamily = searchParams.get('product_type');
  const hasRequestedSpecs = Array.from(searchParams.keys()).some(key => key.startsWith('specs['));
  const unsupportedTechnicalLink = Boolean((requestedFamily || hasRequestedSpecs) && !enabledTechnicalFamily(requestedFamily, allFamiliesEnabled, technicalPilotEnabled));
  // Filter States — initialised from URL for shareability / back-navigation
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('search') || '');
  const [searchSubmitted, setSearchSubmitted] = useState(() => Boolean(searchParams.get('search')?.trim()));
  const [filters, setFilters] = useState({
    category: searchParams.get('category_id') || searchParams.get('category') || 'all',
    company: searchParams.get('company_id') || searchParams.get('company') || 'all',
    brand: searchParams.get('brand_id') || 'all',
    priceRange: [
      Number(searchParams.get('price_min') || 0),
      Number(searchParams.get('price_max') || 0)
    ] as [number, number],
    sort: searchParams.get('sort') || 'relevance',
    specs: (technicalFamily ? decodeTechnicalFilters(new URLSearchParams(searchParams.toString())) : {}) as Record<string, ProductSpecFilterValue>,
    minRating: ['2','3','4','5'].includes(searchParams.get('supplier_min_rating') || '') ? searchParams.get('supplier_min_rating')! : 'all',
    onlyVerified: searchParams.get('supplier_verified') === 'true',
  });

  // Debounce price range to avoid hammering the URL on every slider tick
  const debouncedPriceRange = useDebounce(filters.priceRange, 300);

  // Debounce search query for backend calls
  const debouncedSearchQuery = useDebounce(searchQuery, 400);

  const hasActiveSpecFilters = useMemo(
    () => Object.values(filters.specs || {}).some((value) => value !== undefined && value !== null && value !== '' && value !== 'all'),
    [filters.specs]
  );

  const technicalState = useDebounce(useMemo(() => ({ family: technicalFamily, query: technicalFamily ? encodeTechnicalFilters(filters.specs).toString() : '' }), [technicalFamily, filters.specs]), 300);
  const technicalQuery = technicalState.family === technicalFamily ? technicalState.query : '';
  // Build backend params — search/category/sort delegated to backend
  const hookParams = useMemo(() => ({
    q: debouncedSearchQuery || undefined,
    ...(catalogLocale ? { locale: catalogLocale } : {}),
    category_id: filters.category !== 'all' ? Number(filters.category) : undefined,
    company_id: filters.company !== 'all' ? Number(filters.company) : undefined,
    brand_id: filters.brand !== 'all' ? (filters.brand.includes(',') ? filters.brand : Number(filters.brand)) : undefined,
    supplier_verified: filters.onlyVerified || undefined,
    supplier_min_rating: filters.minRating !== 'all' ? Number(filters.minRating) : undefined,
    price_min: debouncedPriceRange[0] > 0 ? debouncedPriceRange[0] : undefined,
    price_max: debouncedPriceRange[1] > 0 ? debouncedPriceRange[1] : undefined,
    sort: filters.sort !== 'relevance' ? filters.sort : undefined,
    page: currentPage,
    per_page: itemsPerPage,
    include_specs: true,
    product_type: technicalFamily || undefined,
    technicalQuery: technicalFamily ? technicalQuery : undefined,
  }), [catalogLocale, debouncedSearchQuery, filters.category, filters.company, filters.brand, filters.sort, filters.onlyVerified, filters.minRating, debouncedPriceRange, currentPage, itemsPerPage, technicalFamily, technicalQuery]);

  const brandFacetContext = useMemo(() => {
    if (process.env.NEXT_PUBLIC_PRODUCT_BRAND_FACETS_V2 !== 'true') return undefined;
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(hookParams)) {
      if (value !== undefined && value !== null && !['page', 'per_page', 'sort', 'include_specs', 'technicalQuery'].includes(key)) params.set(key, String(value));
    }
    new URLSearchParams(hookParams.technicalQuery || '').forEach((value, key) => { if (key.startsWith('specs[')) params.append(key, value); });
    return params.toString();
  }, [hookParams]);

  const {
    products,
    filtersMeta,
    categoriesMeta,
    companiesMeta,
    brandsMeta,
    priceRangeMeta,
    loading,
    error,
    errorKind,
    filtersLoading,
    filtersError,
    isStale,
    hasLoadedOnce,
    retry,
    retryFilters,
    total,
    totalPages
  } = useProducts(hookParams, hydratedInitial);

  // A category-only deep link should use its supported technical family, but never
  // override an explicit family or bypass rollout flags.
  useEffect(() => {
    if (technicalFamily || requestedFamily || filters.category === 'all') return;
    const family = categoryTechnicalFamily(categoriesMeta, filters.category, allFamiliesEnabled, technicalPilotEnabled);
    if (family) setTechnicalFamily(family);
  }, [categoriesMeta, filters.category, technicalFamily, requestedFamily, allFamiliesEnabled, technicalPilotEnabled]);

  // Never expose global template metadata or another family's duplicate keys.
  // Without the family API, legacy filtering only affected the current page.
  const contextualSpecFilters = useMemo(() => technicalFamily
    ? filtersMeta.filter(spec => spec.product_type === technicalFamily)
    : [], [filtersMeta, technicalFamily]);

  useFirstDataVisible('/products', products.length, 'products_first_card_painted');
  useEffect(() => {
    if (loading || isPending || error) return;
    const saved = readCatalogReturn();
    if (!saved?.pending || !sameCatalogLocation(saved.href, window.location.pathname + window.location.search)) return;
    setViewMode(saved.view);
    const timer = requestAnimationFrame(() => {
      const frame = requestAnimationFrame(() => { window.scrollTo({ top: saved.y, behavior: 'auto' }); clearCatalogReturn(); });
      restoreFrame.current = frame;
    });
    return () => { cancelAnimationFrame(timer); if (restoreFrame.current !== null) cancelAnimationFrame(restoreFrame.current); };
  }, [loading, isPending, error, searchParams]);
  const restoreFrame = useRef<number | null>(null);

  // GAP-11: telemetria de sucesso só dispara quando não há erro e houve carga válida.
  useEffect(() => {
    if (!loading && !error && hasLoadedOnce) {
      track('search_results_loaded', {
        has_search: Boolean(debouncedSearchQuery),
        results_count: total,
        stale_fallback: isStale,
      });
    }
  }, [loading, error, hasLoadedOnce, debouncedSearchQuery, total, isStale]);

  // Telemetria dedicada de falha do catálogo (não contamina métricas de sucesso).
  const lastTrackedErrorRef = useRef<string | null>(null);
  useEffect(() => {
    if (loading) return;
    if (!error) {
      lastTrackedErrorRef.current = null;
      return;
    }
    const fingerprint = `${errorKind || 'unknown'}:${hookParams.page}:${hookParams.category_id || ''}:${debouncedSearchQuery}`;
    if (lastTrackedErrorRef.current === fingerprint) return;
    lastTrackedErrorRef.current = fingerprint;
    track('product_catalog_api_error', {
      surface: 'products_catalog',
      error_kind: errorKind || 'unknown',
      ssr_status: initialSsrStatus || 'unknown',
      ssr_error_kind: initialSsrErrorKind || undefined,
      has_stale_fallback: isStale && products.length > 0,
      has_search: Boolean(debouncedSearchQuery),
      category_id: filters.category !== 'all' ? Number(filters.category) : undefined,
    });
  }, [
    loading,
    error,
    errorKind,
    initialSsrStatus,
    initialSsrErrorKind,
    isStale,
    products.length,
    debouncedSearchQuery,
    filters.category,
    hookParams.page,
    hookParams.category_id,
  ]);

  const lastTrackedFiltersErrorRef = useRef<string | null>(null);
  useEffect(() => {
    if (filtersLoading) return;
    if (!filtersError) {
      lastTrackedFiltersErrorRef.current = null;
      return;
    }
    if (lastTrackedFiltersErrorRef.current === filtersError) return;
    lastTrackedFiltersErrorRef.current = filtersError;
    track('product_catalog_filters_error', {
      surface: 'products_catalog',
      has_products: products.length > 0,
    });
  }, [filtersLoading, filtersError, products.length]);

  const maxPrice = Math.max(Math.ceil((priceRangeMeta.max || 0) / 100) * 100, 0);
  const quickCategory = resolveQuickProductCategories(categoriesMeta).find(category => category.categoryId !== null && String(category.categoryId) === filters.category);
  const quickCategoryLabels = {
    paineis: labels.railPanels, inversores: labels.railInverters, baterias: labels.railBatteries,
    estruturas: labels.railMountingFull, carregadores: labels.railChargersFull, cabos: labels.railCablesFull,
    microinversores: labels.railMicroinverters, kits: labels.railKits,
  };
  const selectedCategoryName = filters.category === 'all' ? undefined :
    quickCategory ? quickCategoryLabels[quickCategory.key] :
    categoriesMeta.find(category => String(category.id) === filters.category)?.name || copy.selectedCategory;

  // Sync filters to URL for shareability / back-navigation
  useEffect(() => {
    // On browser back/forward, the URL is authoritative. Never rewrite a
    // just-arrived navigation with stale pagination state.
    if (unsupportedTechnicalLink || previousUrlKey.current !== searchParams.toString()) return;
    const params = new URLSearchParams(searchParams.toString());
    // Preserve unrelated navigation/attribution params, rewrite only owned filters.
    for (const key of ['search', 'category_id', 'category', 'company_id', 'company', 'brand_id', 'sort',
      'supplier_verified', 'supplier_min_rating', 'page', 'price_min', 'price_max', 'product_type']) params.delete(key);
    for (const key of Array.from(params.keys())) if (key.startsWith('specs[')) params.delete(key);
    if (searchQuery) params.set('search', searchQuery);
    if (technicalFamily) {
      params.set('product_type', technicalFamily);
      new URLSearchParams(technicalQuery).forEach((value, key) => params.append(key, value));
    }
    if (filters.category !== 'all') params.set('category_id', filters.category);
    if (filters.company !== 'all') params.set('company_id', filters.company);
    if (filters.brand !== 'all') params.set('brand_id', filters.brand);
    if (filters.sort !== 'relevance') params.set('sort', filters.sort);
    if (filters.onlyVerified) params.set('supplier_verified', 'true');
    if (filters.minRating !== 'all') params.set('supplier_min_rating', filters.minRating);
    if (currentPage > 1) params.set('page', String(currentPage));
    if (debouncedPriceRange[0] > 0) params.set('price_min', String(debouncedPriceRange[0]));
    if (debouncedPriceRange[1] > 0) params.set('price_max', String(debouncedPriceRange[1]));
    const nextUrl = `${catalogPath}${params.toString() ? `?${params.toString()}` : ''}`;
    if (nextUrl !== `${catalogPath}${searchParams.toString() ? `?${searchParams.toString()}` : ''}`) {
      startTransition(() => router.replace(nextUrl, { scroll: false }));
    }
  }, [searchQuery, filters.category, filters.company, filters.brand, filters.sort, filters.onlyVerified, filters.minRating, debouncedPriceRange, router, maxPrice, searchParams, startTransition, currentPage, technicalFamily, technicalQuery, unsupportedTechnicalLink, catalogPath]);

  // React to history navigation without clobbering an in-progress local filter edit.
  const previousUrlKey = useRef(searchParams.toString());
  useEffect(() => {
    const key = searchParams.toString();
    if (key === previousUrlKey.current) return;
    previousUrlKey.current = key;
    const nextPanelFamily = enabledTechnicalFamily(searchParams.get('product_type'), allFamiliesEnabled, technicalPilotEnabled);
    setTechnicalFamily(nextPanelFamily);
    const pageFromUrl = Number(searchParams.get('page'));
    const normalizedPage = Number.isSafeInteger(pageFromUrl) && pageFromUrl > 0 ? pageFromUrl : 1;
    setCurrentPage((current) => current === normalizedPage ? current : normalizedPage);
    const nextSearch = searchParams.get('search') || '';
    if (!nextSearch.trim()) setSearchSubmitted(false);
    setSearchQuery((current) => current === nextSearch ? current : nextSearch);
    // URL is authoritative on history/back navigation. Do not reset
    // client-only spec/rating selectors that were never encoded in URL.
    setFilters((current) => {
      const nextCategory = searchParams.get('category_id') || searchParams.get('category') || 'all';
      const nextCompany = searchParams.get('company_id') || searchParams.get('company') || 'all';
      const nextBrand = searchParams.get('brand_id') || 'all';
      const nextSort = searchParams.get('sort') || 'relevance';
      const rawRating = searchParams.get('supplier_min_rating') || '';
      const nextRating = ['2','3','4','5'].includes(rawRating) ? rawRating : 'all';
      const nextVerified = searchParams.get('supplier_verified') === 'true';
      const min = Number(searchParams.get('price_min') || 0);
      const max = Number(searchParams.get('price_max') || 0);
      const nextPriceRange: [number, number] = [
        Number.isFinite(min) && min >= 0 ? min : 0,
        Number.isFinite(max) && max > 0 ? max : 0,
      ];
      const nextSpecs = nextPanelFamily ? decodeTechnicalFilters(new URLSearchParams(key)) : {};
      if (JSON.stringify(current.specs) === JSON.stringify(nextSpecs) && current.category === nextCategory && current.company === nextCompany &&
          current.brand === nextBrand && current.sort === nextSort && current.minRating === nextRating && current.onlyVerified === nextVerified &&
          current.priceRange[0] === nextPriceRange[0] && current.priceRange[1] === nextPriceRange[1]) {
        return current;
      }
      return {
        ...current,
        category: nextCategory,
        company: nextCompany,
        brand: nextBrand,
        sort: nextSort,
        minRating: nextRating,
        onlyVerified: nextVerified,
        priceRange: nextPriceRange,
        specs: nextSpecs,
      };
    });
  }, [searchParams, maxPrice, technicalPilotEnabled, allFamiliesEnabled, technicalFamily]);

  // Legacy technical filtering remains local until the family-specific API is integrated.
  const activeSpecFilters = useMemo(() => Object.entries(filters.specs || {}).filter(
    ([, value]) => value !== undefined && value !== null && value !== '' && value !== 'all'
  ), [filters.specs]);

  const filteredProducts = useMemo(() => {
    if (technicalFamily || allFamiliesEnabled) return products;
    return products.filter(product => {
      // Dynamic spec filters


      if (activeSpecFilters.length > 0) {
        const specMap: Record<string, unknown> = {};
        if (product.specs && Array.isArray(product.specs)) {
          product.specs.forEach((spec) => {
            specMap[spec.key] = spec.value;
          });
        }

        for (const [key, selected] of activeSpecFilters) {
          const current = specMap[key];
          if (current === undefined) return false;

          if (Array.isArray(selected) && selected.length === 2 && typeof selected[0] === 'number' && typeof selected[1] === 'number') {
            const numeric = typeof current === 'number' ? current : parseFloat(String(current ?? '0'));
            if (numeric < selected[0] || numeric > selected[1]) return false;
          } else if (Array.isArray(selected)) {
            if (!selected.some(value => Array.isArray(current) ? current.includes(value) : current === value)) return false;
          } else if (typeof selected === 'boolean') {
            if (!!current !== selected) return false;
          } else {
            // Enhanced client-side filter: match if current contains selected string (case-insensitive)
            const currentStr = String(current).toLowerCase();
            const selectedStr = String(selected).toLowerCase();
            if (!currentStr.includes(selectedStr)) return false;
          }
        }
      }

      return true;
    });
  }, [products, activeSpecFilters, technicalFamily, allFamiliesEnabled]);

  const paginatedProducts = filteredProducts;

  const handleFilterChange = (
    key: keyof FilterState,
    value: FilterValue
  ) => {
    if (key === 'category') {
      setTechnicalFamily(categoryTechnicalFamily(categoriesMeta, String(value), allFamiliesEnabled, technicalPilotEnabled));
      setFilters(prev => ({ ...prev, category: String(value ?? 'all'), specs: {} }));
    } else {
      setFilters(prev => ({ ...prev, [key]: value }));
    }
    setCurrentPage(1); // Reset page on filter change
    
    track('filter_applied', { filter_key: key, ...(key === 'brand' ? { filter_value: String(value), brand_ids: brandIds(String(value)).map(Number), source: 'product_catalog' } : {}), ...(technicalFamily ? { product_family: technicalFamily } : {}) });
  };

  const clearFilters = () => {
    setTechnicalFamily(null);
    setFilters({
      category: 'all',
      company: 'all',
      brand: 'all',
      priceRange: [0, 0],
      sort: 'relevance',
      specs: {},
      minRating: 'all',
      onlyVerified: false,
    });
    setSearchQuery('');
    setSearchSubmitted(false);
    setCurrentPage(1);
  };

  const formattedTotal = new Intl.NumberFormat(locale).format(total);
  const hasCatalogFilters = filters.category !== 'all' || filters.company !== 'all' || filters.brand !== 'all' || filters.onlyVerified || filters.minRating !== 'all' || filters.priceRange.some(value => value > 0) || hasActiveSpecFilters || Boolean(technicalFamily);
  const compactHero = hasCatalogFilters || currentPage > 1 || (searchSubmitted && Boolean(searchQuery.trim()));
  const showFilters = loading || total > 0 || hasCatalogFilters || categoriesMeta.length > 0 || brandsMeta.length > 0 || companiesMeta.length > 0 || Boolean(filtersError);
  const showQuickTechnologies = (technicalPilotEnabled || allFamiliesEnabled) && (technicalFamily === 'solar.painel' || filters.category === 'all' || quickCategory?.key === 'paineis');
  const showStaleNotice = Boolean((error || isStale) && paginatedProducts.length > 0);
  const showEmptyErrorState = Boolean(error && paginatedProducts.length === 0);

  if (unsupportedTechnicalLink) {
    return <section className="mx-auto max-w-lg space-y-3 p-4" role="status"><h1 className={MARKETPLACE_UI.pageTitle}>{t('Filtro técnico indisponível')}</h1><p className={MARKETPLACE_UI.body}>{t('Esta família técnica não está habilitada neste ambiente. A consulta não foi aplicada.')}</p><Link className="inline-flex min-h-[44px] items-center text-blue-700 underline" href={catalogPath}>{t('Explorar produtos')}</Link></section>;
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] pb-20" aria-busy={isPending || loading}>
      {isPending && (
        <span role="status" aria-live="polite" className="pointer-events-none fixed right-4 top-20 z-40 rounded-md bg-white px-3 py-1 text-xs font-medium text-blue-700 shadow-md">
          {labels.updateProducts}
        </span>
      )}
      <ProductsHeader
        searchQuery={searchQuery}
        onSearchChange={(value) => {
          if (!value.trim()) setSearchSubmitted(false);
          setSearchQuery(value);
          setCurrentPage(1);
        }}
        onSearchSubmit={(value) => {
          setSearchSubmitted(Boolean(value.trim()));
          setSearchQuery(value);
          setCurrentPage(1);
          track('product_search_submitted', {
            query_length: value.length,
            category_id: filters.category !== 'all' ? Number(filters.category) : undefined,
          });
        }}
        activeCategoryName={selectedCategoryName}
        totalCount={total}
        compact={compactHero}
        categoryId={filters.category !== 'all' ? Number(filters.category) : undefined}
      />
      {locale !== 'pt-BR' && products.length > 0 ? (
        <p lang={locale} className="mx-auto max-w-[1440px] px-[12px] py-[4px] text-[11px] leading-[14px] text-slate-600 sm:px-6">
          {copy.partialContent}
        </p>
      ) : null}
      {/* Categorias compactas em carrossel horizontal: mobile, PWA e desktop. */}
      <ProductCategoryRail
        categories={categoriesMeta}
        selectedCategoryId={filters.category}
        isLoading={loading && categoriesMeta.length === 0}
        onCategoryChange={(category) => {
          if (category.categoryId === null) return;
          const nextId =
            String(category.categoryId) === filters.category
              ? 'all'
              : String(category.categoryId);
          handleFilterChange('category', nextId);
          track('product_category_selected', {
            category_id: category.categoryId,
            category_key: category.key,
            selected: nextId !== 'all',
            page: '/products',
          });
        }}
      />

      {showQuickTechnologies && <ProductQuickFilters
        activeSpecs={filters.specs}
        onToggleSpecFilter={(quickFilter) => {
          const nextSpecs = toggleStructuredQuickFilter(filters.specs, quickFilter);
          if (!technicalFamily && Object.keys(nextSpecs).length > 0) {
            setTechnicalFamily(
              enabledTechnicalFamily('solar.painel', allFamiliesEnabled, technicalPilotEnabled)
            );
          }
          setFilters((prev) => ({ ...prev, specs: nextSpecs }));
          setCurrentPage(1);
          track('product_filter_applied', {
            filter_key: quickFilter.specKey,
            value: String(quickFilter.specValue),
            source: 'technology_quick_structured',
          });
        }}
      />}

      <div className="mx-auto max-w-[1440px] px-3 py-3 sm:px-6 sm:py-4">
        <BannerSlot
          placement="products_category_top"
          page="products"
          categoryId={filters.category !== 'all' ? Number(filters.category) : undefined}
          limit={1}
          className="mb-3 w-full"
          showDisclosure
          showLoadingSkeleton={false}
          lazy={false}
        />
        {allFamiliesEnabled && <label className="mb-2 flex flex-wrap items-center gap-2 text-[13px] font-medium">{t('Família técnica')}
          <select value={technicalFamily || ''} aria-label={t('Família técnica')} className="min-h-[44px] min-w-0 flex-1 rounded-lg border bg-white px-2 text-[16px] sm:max-w-xs"
            onChange={event => { setTechnicalFamily(enabledTechnicalFamily(event.target.value, allFamiliesEnabled, technicalPilotEnabled)); setFilters(previous => ({ ...previous, category: 'all', specs: {} })); setCurrentPage(1); }}>
            <option value="">{t('Todas as famílias')}</option>{TECHNICAL_FAMILIES.map(([key, label]) => <option value={key} key={key}>{t(label)}</option>)}
          </select>
        </label>}
        <div data-testid="products-results-toolbar" className="mb-2 grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_auto] items-center gap-1.5 sm:flex sm:flex-wrap sm:justify-between sm:gap-2">
          <div className="order-last col-span-3 min-w-0 text-left sm:order-first sm:mr-auto" role="status" aria-live="polite">
            {!showEmptyErrorState && (
              <span className="text-xs font-semibold leading-4 text-slate-700 sm:text-sm">
                {formattedTotal} {total === 1 ? labels.foundOne : labels.foundMany}
              </span>
            )}
          </div>

          {showFilters && <div className="min-w-0 sm:w-44"><BrandSelector brands={brandsMeta} context={brandFacetContext} value={filters.brand} onChange={value => handleFilterChange('brand', value)} /></div>}
          {(loading || total > 0) && <div className="contents sm:flex sm:items-center sm:gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="hidden text-xs font-bold uppercase tracking-wider text-slate-400 sm:inline">{labels.sort}</span>
              <Select value={filters.sort} onValueChange={(val) => handleFilterChange('sort', val)}>
                <SelectTrigger aria-label={labels.sort} className="min-h-11 h-auto min-w-0 w-full gap-1 rounded-lg border-slate-200 bg-white px-1.5 py-1.5 text-left text-xs font-semibold leading-4 shadow-none [&>span]:line-clamp-none [&>span]:min-w-0 [&>span]:whitespace-normal [&>svg]:shrink-0 sm:w-44 sm:px-3">
                  <SelectValue placeholder={labels.relevance} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="relevance">{labels.relevance}</SelectItem>
                  <SelectItem value="price_asc">{labels.priceAsc}</SelectItem>
                  <SelectItem value="price_desc">{labels.priceDesc}</SelectItem>
                  <SelectItem value="name_asc">{labels.nameAsc}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Alternador de layout compacto, com alvos acessíveis e sem overflow no PWA. */}
            <ProductViewToggle viewMode={viewMode} onViewModeChange={setViewMode} />
          </div>}
        </div>

        <div className="mb-2 flex min-w-0 flex-wrap gap-1 empty:hidden">
{brandIds(filters.brand).length > 0 && <div className="flex min-w-0 flex-1 flex-wrap gap-1">
            {brandIds(filters.brand).map(id => <button type="button" key={id} aria-label={`${labels.removeBrand}: ${brandsMeta.find(brand => String(brand.id) === id)?.name || id}`} onClick={() => handleFilterChange('brand', brandIds(filters.brand).filter(item => item !== id).join(',') || 'all')} className="min-h-11 max-w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 focus-visible:ring-2 focus-visible:ring-blue-600">
              {brandsMeta.find(brand => String(brand.id) === id)?.name || labels.brand} ×
            </button>)}
          </div>}
        </div>
        <div className="flex min-w-0 flex-col gap-2 lg:flex-row lg:gap-4">
          {/* Mobile Filter Button & Sheet */}
          {showFilters && <div className="lg:hidden">
            <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" className="w-full flex items-center justify-center gap-2 h-11 !min-h-11 rounded-lg border-slate-200 bg-white text-xs font-semibold shadow-none">
                  <Filter className="w-4 h-4" />
                  {labels.filters}
                </Button>
              </SheetTrigger>
              <SheetContent side="bottom" className="flex h-[88dvh] max-h-[92dvh] w-full flex-col gap-0 overflow-hidden rounded-t-[20px] bg-white p-0" aria-describedby={undefined}>
                <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-slate-200" aria-hidden="true" />
                <header className="shrink-0 border-b border-slate-200 px-4 pb-3 pt-2.5 pr-16">
                  <SheetTitle className="text-base font-semibold text-slate-950">{labels.filters}</SheetTitle>
                </header>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3">
                  {filtersError && (
                    <div
                      role="status"
                      data-testid="products-filters-error-mobile"
                      className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
                    >
                      <p>{labels.filtersErrorNotice}</p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={filtersLoading}
                        onClick={retryFilters}
                        className="mt-2 h-8 gap-1.5 border-amber-300 bg-white text-xs text-amber-950 hover:bg-amber-100"
                      >
                        <RefreshCw className={cn('h-3.5 w-3.5', filtersLoading && 'animate-spin')} aria-hidden="true" />
                        {labels.retryFilters}
                      </Button>
                    </div>
                  )}
                  <ProductsFilters hideHeading 
                    filters={filters}
                    onFilterChange={handleFilterChange}
                    activeSpecFilters={filters.specs}
                    onSpecFilterChange={(key, value) => handleFilterChange('specs', { ...filters.specs, [key]: value })}
                    specFiltersMeta={contextualSpecFilters}
                    categories={categoriesMeta}
                    companies={companiesMeta}
                    brands={brandsMeta}
                    hideBrand={brandFacetContext !== undefined}
                    maxPrice={maxPrice}
                    onClearFilters={clearFilters}
                    showSort={false}
                    totalProducts={total}
                    companiesCount={0}
                  />
                </div>
                <footer className="grid shrink-0 grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-stretch gap-2 border-t border-slate-200 bg-white px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                  <Button variant="outline" className="min-h-[48px] min-w-0 whitespace-normal px-2 text-xs" onClick={clearFilters}>{labels.clear}</Button>
                  <SheetClose asChild><Button className="min-h-[48px] min-w-0 whitespace-normal bg-blue-600 px-2 py-1 text-xs leading-tight text-white hover:bg-blue-700"><span className="block">{labels.applyFilters}<span className="block text-[11px] font-normal">{formattedTotal} {total === 1 ? labels.foundOne : labels.foundMany}</span></span></Button></SheetClose>
                </footer>
              </SheetContent>
            </Sheet>
          </div>}

          {/* Desktop Sidebar Filters (264px canonical width) */}
          {showFilters && <aside className="hidden w-[264px] flex-shrink-0 lg:block">
            <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 shadow-none">
              {filtersError && (
                <div
                  role="status"
                  data-testid="products-filters-error-desktop"
                  className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
                >
                  <p>{labels.filtersErrorNotice}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={filtersLoading}
                    onClick={retryFilters}
                    className="mt-2 h-8 w-full gap-1.5 border-amber-300 bg-white text-xs text-amber-950 hover:bg-amber-100"
                  >
                    <RefreshCw className={cn('h-3.5 w-3.5', filtersLoading && 'animate-spin')} aria-hidden="true" />
                    {labels.retryFilters}
                  </Button>
                </div>
              )}
              <ProductsFilters 
                filters={filters}
                onFilterChange={handleFilterChange}
                activeSpecFilters={filters.specs}
                onSpecFilterChange={(key, value) => handleFilterChange('specs', { ...filters.specs, [key]: value })}
                specFiltersMeta={contextualSpecFilters}
                categories={categoriesMeta}
                companies={companiesMeta}
                brands={brandsMeta}
                hideBrand={brandFacetContext !== undefined}
                maxPrice={maxPrice}
                onClearFilters={clearFilters}
                showSort={false}
                totalProducts={total}
                companiesCount={0}
              />
            </div>
          </aside>}

          {/* Product Grid / Main content */}
          <main className="min-w-0 flex-1">
            {showStaleNotice && (
              <div
                role="status"
                aria-live="polite"
                data-testid="products-stale-fallback-notice"
                className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950 sm:text-sm"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                  <span>{labels.staleCatalogNotice}</span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading}
                  onClick={retry}
                  className="h-8 gap-1.5 border-amber-300 bg-white text-xs font-semibold text-amber-950 hover:bg-amber-100"
                >
                  <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} aria-hidden="true" />
                  {labels.retry}
                </Button>
              </div>
            )}

            <ProductGridErrorBoundary
              title={labels.gridCrashTitle}
              description={labels.gridCrashBody}
              retryLabel={labels.retry}
              companiesLabel={labels.companies}
              resetKey={`${searchParams.toString()}:${currentPage}:${viewMode}`}
              onRetry={retry}
            >
            {loading && paginatedProducts.length === 0 ? (
              <div data-testid="products-loading-grid" data-view={viewMode} className={cn(
                "gap-2 sm:gap-3",
                viewMode === 'grid'
                  ? "grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
                  : "flex flex-col w-full"
              )}>
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className={cn(
                    "flex min-w-0 bg-white rounded-lg border border-slate-200 p-2",
                    viewMode === 'grid' ? "flex-col space-y-2" : "flex-col gap-2 sm:flex-row sm:gap-3"
                  )}>
                    <Skeleton className={cn("bg-slate-100 rounded-xl", viewMode === 'grid' ? "h-32 w-full sm:h-40" : "h-32 w-full shrink-0 sm:w-48")} />
                    <div className="flex-1 space-y-3 py-1">
                      <Skeleton className="h-4 w-3/4 bg-slate-100" />
                      <Skeleton className="h-4 w-1/2 bg-slate-100" />
                      <Skeleton className="h-6 w-1/4 bg-slate-100" />
                    </div>
                  </div>
                ))}
              </div>
            ) : showEmptyErrorState ? (
              /* GAP-01, GAP-02, GAP-08, GAP-09: Erro localizado dentro de <main>, preservando H1, busca, categorias e navegação */
              <section
                role="alert"
                data-testid="products-catalog-error"
                className="mx-auto flex max-w-3xl flex-col items-center justify-center rounded-2xl border border-amber-200 bg-white px-6 py-12 text-center shadow-sm"
              >
                <div className="mb-4 rounded-full bg-amber-50 p-4 text-amber-600">
                  <AlertTriangle className="h-9 w-9" aria-hidden="true" />
                </div>
                <h2 className="text-xl font-bold text-slate-900">{labels.loadError}</h2>
                <p className="mt-2 max-w-md text-sm text-slate-600">{labels.loadErrorBody}</p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <Button
                    type="button"
                    onClick={retry}
                    className="h-11 gap-2 bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    {labels.retry}
                  </Button>
                  <Button variant="outline" asChild className="h-11 gap-2">
                    <Link href={publicNavigationPath('/categories', routeLocale)}>{labels.exploreCategories}</Link>
                  </Button>
                  <Button variant="outline" asChild className="h-11 gap-2">
                    <Link href={publicNavigationPath('/companies', routeLocale)}>
                      <Building2 className="h-4 w-4" aria-hidden="true" />
                      {labels.companies}
                    </Link>
                  </Button>
                </div>

                <div className="mt-8 w-full border-t border-slate-100 pt-6 text-left">
                  <h3 className="mb-3 text-sm font-bold text-slate-800">{labels.seeAlso}</h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Link href={publicNavigationPath('/blog', routeLocale)} className="flex items-center justify-between rounded-lg border bg-slate-50 p-3 text-xs font-semibold text-slate-700 transition-all hover:border-slate-200">
                      <span className="truncate">{labels.guides}</span>
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    </Link>
                    <Link href={publicNavigationPath('/companies', routeLocale)} className="flex items-center justify-between rounded-lg border bg-slate-50 p-3 text-xs font-semibold text-slate-700 transition-all hover:border-slate-200">
                      <span className="truncate">{labels.qualified}</span>
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    </Link>
                  </div>
                </div>
              </section>
            ) : paginatedProducts.length > 0 ? (
              <div className="space-y-3">
                <div data-testid="products-results-grid" data-view={viewMode} className={cn(
                  MARKETPLACE_UI.gridGap,
                  viewMode === 'grid'
                    ? "grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
                    : "flex flex-col w-full"
                )}>
                  {paginatedProducts.map((product) => (
                    <div key={product.id} className="min-w-0" onClickCapture={event => {
                      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
                      if (!anchor || anchor.target === '_blank') return;
                      const href = new URL(anchor.href, window.location.href);
                      if (href.origin !== window.location.origin || !/\/products\/[^/]+$/.test(href.pathname) || href.pathname.endsWith('/compare')) return;
                      writeCatalogReturn({ href: window.location.pathname + window.location.search, productId: product.id, y: window.scrollY, view: viewMode, at: Date.now(), pending: true });
                    }}>
                      <ProductCard
                        product={product}
                        layout={viewMode === 'list' ? 'horizontal' : 'vertical'}
                        density="compact"
                        includeStructuredData={false}
                      />
                    </div>
                  ))}
                </div>
                
                {/* Compact Pagination (max 7 buttons, ready for 12,000+ products — RC10) */}
                <CompactPagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={(page) => setCurrentPage(page)}
                />
              </div>
            ) : (
              /* Enhanced Empty State */
              <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-8 text-center sm:px-6 sm:py-10">
                <div className="mb-3 rounded-full bg-blue-50 p-3 text-blue-600">
                  <Filter className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-semibold text-slate-900">{!hasCatalogFilters && !searchQuery.trim() ? copy.catalogEmptyTitle : copy.noMatchesTitle}</h3>
                <p className="text-slate-500 max-w-md mt-2 text-sm">
                  {!hasCatalogFilters && !searchQuery.trim() ? copy.catalogEmptyBody : labels.emptyBody}
                </p>
                
                <div className="grid grid-cols-1 sm:grid-flow-col sm:auto-cols-fr gap-2 w-full max-w-xl mt-5">
                  {(hasCatalogFilters || searchQuery.trim()) && <Button variant="outline" onClick={clearFilters} className="h-12 border-slate-200 text-slate-700 text-xs font-bold gap-2">
                    <RefreshCw className="w-3.5 h-3.5" />
                    {labels.clear}
                  </Button>}
                  <Button variant="outline" asChild className="h-12 border-slate-200 text-slate-700 text-xs font-bold gap-2">
                    <Link href={publicNavigationPath("/companies", routeLocale)}>
                      <Building2 className="w-3.5 h-3.5" />
                      {labels.companies}
                    </Link>
                  </Button>
                  <Button asChild className="h-12 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold gap-2"><Link href={publicNavigationPath("/blog", routeLocale)}>{labels.guides}</Link></Button>
                </div>

                {/* Related links block in empty state */}
                <div className="w-full max-w-2xl border-t border-slate-100 mt-5 pt-4 text-left">
                  <h4 className="font-bold text-slate-800 text-sm mb-4">{labels.seeAlso}</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Link href={publicNavigationPath("/blog", routeLocale)} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border hover:border-slate-200 transition-all text-xs font-semibold text-slate-700">
                      <span className="truncate">{labels.guides}</span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </Link>
                    <Link href={publicNavigationPath("/companies", routeLocale)} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border hover:border-slate-200 transition-all text-xs font-semibold text-slate-700">
                      <span className="truncate">{labels.qualified}</span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </Link>
                  </div>
                </div>
              </div>
            )}
            </ProductGridErrorBoundary>
          </main>
        </div>
      </div>
    </div>
  );
}

export default function ProductsPageClient({
  initialData,
  initialSearchParamsKey,
  initialSsrStatus,
  initialSsrErrorKind,
}: ProductsPageClientProps) {
  return (
    <Suspense fallback={
      <div className="flex h-screen items-center justify-center">
        <Skeleton className="h-[400px] w-full max-w-4xl bg-slate-100" />
      </div>
    }>
      <ProductsPageContent
        initialData={initialData}
        initialSearchParamsKey={initialSearchParamsKey}
        initialSsrStatus={initialSsrStatus}
        initialSsrErrorKind={initialSsrErrorKind}
      />
    </Suspense>
  );
}
