'use client';

import { useEffect, useMemo, useState, useRef, Suspense, useCallback, useTransition } from 'react';
import dynamic from 'next/dynamic';
import { useQuery, keepPreviousData, useQueryClient } from '@tanstack/react-query';

import {
  Search,
  Grid,
  List,
  Map as MapIcon,
  ChevronLeft,
  ChevronRight,
  MapPin,
  ChevronDown,
  AlertCircle,
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { cleanCityName, resolveCompanyCountryCode } from '@/lib/seo/company-location';
import CompanyCard from '@/components/CompanyCard';
import discoveryStyles from '@/components/CompanyDiscoveryGrid.module.css';
import { CompanyDirectoryRow } from '@/components/companies/CompanyDirectoryRow';
import CompaniesLoading from './CompaniesDirectoryLoading';
import type { MapCompany } from '@/components/search/MapProvider';
import { companiesApiSafe } from '@/lib/api-client';
import { isAbortError } from '@/lib/api-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import BannerByLocation from '@/components/BannerByLocation';
import { cn } from '@/lib/utils';
import { FilterSidebar } from '@/components/filters/FilterSidebar';
import { parseQueryParams, stringifyQueryParams } from '@/components/filters/query';
import { ActiveFiltersSummary } from '@/components/filters/ActiveFiltersSummary';
import { CompanyFilters, DEFAULT_FILTERS } from '@/components/filters/types';
import MobileCompanyFilterBar from '@/components/companies/filters/MobileCompanyFilterBar';
import TabletCompanyLocationFilters from '@/components/companies/filters/TabletCompanyLocationFilters';

const SearchMapPanel = dynamic(() => import('@/components/search/SearchMapPanel'), {
  ssr: false,
  loading: () => (
    <div className="h-[calc(100dvh-13rem)] min-h-[520px] w-full rounded-2xl bg-slate-100 flex items-center justify-center animate-pulse md:h-[600px]">
      <div className="flex flex-col items-center gap-2 text-slate-400">
        <MapIcon className="h-8 w-8 animate-bounce" />
        <span className="text-sm font-medium">Carregando mapa...</span>
      </div>
    </div>
  ),
});

const MobileCompanyFiltersSheet = dynamic(
  () => import('@/components/companies/filters/MobileCompanyFiltersSheet'),
  { ssr: false }
);
import { useCompanyGeolocation } from '@/hooks/useCompanyGeolocation';
import { CompanyCategoryQuickPicker } from '@/components/companies/filters/CompanyCategoryPicker';
import { useCategoriesTree } from '@/hooks/useCategoriesTree';
import {
  buildCompaniesCategoriesPath,
  buildCategoryDescriptorMap,
  COMPANIES_PATH,
  extractCategoryIdsFromPath,
  extractCategorySlugByIdFromPath,
} from '@/lib/seo/companies-category-url';
import { useDebounce } from '@/hooks/useDebounce';
import { usePageTracking } from '@/hooks/usePageTracking';
import { track } from '@/lib/analytics/consolidated';
import { useComparison } from '@/hooks/useComparison';
import { openComparisonDock } from '@/lib/floating-widget-events';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useFirstDataVisible } from '@/lib/analytics/first-data-visible';
import type { InitialCompaniesPage } from '@/lib/server/performance/types';

interface CompaniesPageClientProps {
  forcedCategoryIds?: number[];
  categoryNames?: string[];
  canonicalPath?: string;
  initialCompanies?: InitialCompaniesPage | null;
  initialSearchParamsKey?: string;
}

type CompaniesContentProps = CompaniesPageClientProps;
const EMPTY_CATEGORY_IDS: number[] = [];
const VIEW_MODE_STORAGE_KEY = 'avalia.company_view_mode.v1';
// Build-time, default off: enable only in a verified staging build before rollout.
const DISCOVERY_GRID_V3 = process.env.NEXT_PUBLIC_COMPANY_DISCOVERY_GRID_V3 === 'true';

export function CompaniesContent({
  forcedCategoryIds,
  categoryNames = [],
  canonicalPath,
  initialCompanies,
  initialSearchParamsKey,
}: CompaniesContentProps) {
  usePageTracking({
    type: 'category',
    title: 'Empresas de Energia Solar - Avalia Solar',
  });

  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const pathname = usePathname();
  const searchParamsKey = searchParams.toString();
  const activeForcedCategoryIds = forcedCategoryIds ?? EMPTY_CATEGORY_IDS;
  const pathCategoryIds = useMemo(
    () =>
      activeForcedCategoryIds.length > 0
        ? activeForcedCategoryIds
        : extractCategoryIdsFromPath(pathname),
    [activeForcedCategoryIds, pathname]
  );
  const pathSlugById = useMemo(() => extractCategorySlugByIdFromPath(pathname), [pathname]);
  const { categories: treeCategories } = useCategoriesTree();
  const categoriesById = useMemo(
    () => buildCategoryDescriptorMap(treeCategories),
    [treeCategories]
  );
  const isSmallMobile = useIsMobile(360);
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'map'>(() => {
    const urlView = searchParams.get('view');
    if (urlView === 'list' || urlView === 'grid' || urlView === 'map') {
      return urlView;
    }

    if (DISCOVERY_GRID_V3) return 'grid';

    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(VIEW_MODE_STORAGE_KEY);
        if (stored === 'list' || stored === 'grid' || stored === 'map') {
          return stored;
        }
      } catch {
        // LocalStorage inacessível em contexto restrito
      }

      if (window.innerWidth < 768) {
        return 'list';
      }
    }

    return 'grid';
  });

  useEffect(() => {
    const urlView = searchParams.get('view');
    if (urlView === 'list' || urlView === 'grid' || urlView === 'map') {
      setViewMode(urlView);
      return;
    }

    try {
      const stored = localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      if (stored === 'list' || stored === 'grid' || stored === 'map') {
        setViewMode(stored);
        return;
      }
    } catch {
      // LocalStorage inacessível em contexto restrito
    }

    if (!DISCOVERY_GRID_V3 && typeof window !== 'undefined' && window.innerWidth < 768) {
      setViewMode('list');
    } else if (DISCOVERY_GRID_V3) {
      setViewMode('grid');
    }
  }, [searchParams]);

  const handleViewModeChange = useCallback((newMode: 'grid' | 'list' | 'map') => {
    setViewMode(newMode);
    try {
      localStorage.setItem(VIEW_MODE_STORAGE_KEY, newMode);
    } catch {
      // Silencia erro de localStorage
    }
    track('company_view_mode_changed', { mode: newMode });

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (newMode === 'grid') {
        url.searchParams.delete('view');
      } else {
        url.searchParams.set('view', newMode);
      }
      window.history.replaceState({}, '', url.toString());
    }
  }, []);
  const [showMobileLocationGate, setShowMobileLocationGate] = useState(false);
  const [locationGateError, setLocationGateError] = useState<string | null>(null);
  const hasTrackedLocationGateViewRef = useRef(false);
  const lastZeroResultsKeyRef = useRef<string | null>(null);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const { detectingGps: detectingLocation, gpsError, getCoordinates, clearError } = useCompanyGeolocation();
  const [isCategoryPickerOpen, setIsCategoryPickerOpen] = useState(false);
  const categoryPickerTrigger = useRef<HTMLElement | null>(null);
  const { comparisonList, toggleComparison, canAddMore, isInComparison } = useComparison();

  const PAGE_SIZE = 12;

  const filters = useMemo(
    () => parseQueryParams(new URLSearchParams(searchParamsKey), { pathCategoryIds }),
    [searchParamsKey, pathCategoryIds]
  );

  const buildTargetUrl = useCallback(
    (nextFilters: CompanyFilters): string => {
      const sortedCategoryIds = [...nextFilters.category_ids].sort((a, b) => a - b);

      if (sortedCategoryIds.length > 0) {
        const nextPath = buildCompaniesCategoriesPath(
          sortedCategoryIds,
          categoriesById,
          pathSlugById
        );
        const queryString = stringifyQueryParams(nextFilters, { omitCategoryIds: true });
        return `${nextPath}${queryString ? `?${queryString}` : ''}`;
      }

      const queryString = stringifyQueryParams(nextFilters, { omitCategoryIds: true });
      return `${COMPANIES_PATH}${queryString ? `?${queryString}` : ''}`;
    },
    [categoriesById, pathSlugById]
  );

  const prefetchCompanies = useCallback(
    (targetFilters: CompanyFilters) => {
      const nextParams = {
        status: 'active' as const,
        page: targetFilters.page || 1,
        per_page: viewMode === 'map' ? 100 : PAGE_SIZE,
        q: targetFilters.search || undefined,
        state: targetFilters.state.length > 0 ? targetFilters.state : undefined,
        city: targetFilters.city.length > 0 ? targetFilters.city : undefined,
        category_ids:
          targetFilters.category_ids.length > 0 ? targetFilters.category_ids : undefined,
        min_rating: targetFilters.min_rating || undefined,
        has_reviews: targetFilters.has_reviews || undefined,
        verified: targetFilters.verified || undefined,
        featured: targetFilters.featured || undefined,
        financing_enabled: targetFilters.financing_enabled || undefined,
        whatsapp_enabled: targetFilters.whatsapp_enabled || undefined,
        sort: targetFilters.sort || undefined,
        latitude: targetFilters.lat || undefined,
        longitude: targetFilters.lng || undefined,
        radius_km: targetFilters.radius_km || undefined,
        fields: viewMode === 'map' ? ('map' as const) : ('card' as const),
      };

      queryClient.prefetchQuery({
        queryKey: ['companies', nextParams],
        queryFn: ({ signal }) => companiesApiSafe.getAllPaginated({ ...nextParams, signal }),
        staleTime: 5 * 60 * 1000,
      });
    },
    [queryClient, viewMode]
  );

  useEffect(() => {
    if (searchParams.get('filters') === 'open') {
      setIsFiltersOpen(true);
    }
  }, [searchParams]);

  const replaceFiltersUrl = useCallback(
    (targetUrl: string) => {
      if (typeof window !== 'undefined') {
        try {
          const parsed = new URL(targetUrl, window.location.origin);
          if (parsed.pathname === window.location.pathname) {
            window.history.replaceState(null, '', `${parsed.pathname}${parsed.search}${parsed.hash}`);
            return;
          }
        } catch {
          // Fallback to router.replace if URL parsing fails
        }
      }
      startTransition(() => router.replace(targetUrl, { scroll: false }));
    },
    [router]
  );

  const handleToggleVerified = () => {
    const updated = { ...filters, verified: !filters.verified, page: 1 };
    prefetchCompanies(updated);
    replaceFiltersUrl(buildTargetUrl(updated));
  };

  const handleApplyFilters = (nextFilters: CompanyFilters) => {
    const normalized = {
      ...nextFilters,
      page: 1,
    };
    prefetchCompanies(normalized);
    const targetUrl = buildTargetUrl(normalized);
    replaceFiltersUrl(targetUrl);
    setIsFiltersOpen(false);
  };

  const handleStateChange = useCallback(
    (stateVal: string) => {
      const updated: CompanyFilters = {
        ...filters,
        state: stateVal ? [stateVal] : [],
        city: [],
        lat: null,
        lng: null,
        radius_km: null,
        page: 1,
      };
      prefetchCompanies(updated);
      replaceFiltersUrl(buildTargetUrl(updated));
    },
    [buildTargetUrl, filters, prefetchCompanies, replaceFiltersUrl]
  );

  const handleCityChange = useCallback(
    (cityVal: string) => {
      const updated: CompanyFilters = {
        ...filters,
        city: cityVal ? [cityVal] : [],
        lat: null,
        lng: null,
        radius_km: null,
        page: 1,
      };
      prefetchCompanies(updated);
      replaceFiltersUrl(buildTargetUrl(updated));
    },
    [buildTargetUrl, filters, prefetchCompanies, replaceFiltersUrl]
  );

  const handleClearLocation = useCallback(() => {
    const updated: CompanyFilters = {
      ...filters,
      state: [],
      city: [],
      lat: null,
      lng: null,
      radius_km: null,
      page: 1,
    };
    prefetchCompanies(updated);
    startTransition(() => router.replace(buildTargetUrl(updated), { scroll: false }));
  }, [buildTargetUrl, filters, prefetchCompanies, router]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.lat !== null && filters.lng !== null) count += 1;
    else if (filters.state.length > 0 || filters.city.length > 0) count += 1;
    if (filters.category_ids.length > 0) count += 1;
    if (filters.verified) count += 1;
    if (filters.min_rating !== null) count += 1;
    if (filters.has_reviews) count += 1;
    if (filters.whatsapp_enabled || filters.financing_enabled) count += 1;
    return count;
  }, [filters]);

  const categoryLabel = useMemo(() => {
    if (filters.category_ids.length === 0) return 'Categoria';
    if (categoryNames.length > 0) return categoryNames.slice(0, 2).join(', ');
    const names = filters.category_ids
      .map((id) => categoriesById[id]?.name)
      .filter((name): name is string => Boolean(name));
    if (names.length > 0) return names.slice(0, 2).join(', ');
    return `${filters.category_ids.length} categorias`;
  }, [categoryNames, categoriesById, filters.category_ids]);
  const [searchInput, setSearchInput] = useState(filters.search || '');
  const debouncedSearchInput = useDebounce(searchInput, 250);

  const stateDep = (filters.state || []).join(',');
  const cityDep = (filters.city || []).join(',');
  const categoryIdsDep = (filters.category_ids || []).join(',');

  const requestParams = useMemo(
    () => ({
      status: 'active' as const,
      page: filters.page || 1,
      per_page: viewMode === 'map' ? 100 : PAGE_SIZE,
      q: filters.search || undefined,
      state: filters.state.length > 0 ? filters.state : undefined,
      city: filters.city.length > 0 ? filters.city : undefined,
      category_ids: filters.category_ids.length > 0 ? filters.category_ids : undefined,
      min_rating: filters.min_rating || undefined,
      has_reviews: filters.has_reviews || undefined,
      verified: filters.verified || undefined,
      featured: filters.featured || undefined,
      financing_enabled: filters.financing_enabled || undefined,
      whatsapp_enabled: filters.whatsapp_enabled || undefined,
      sort: filters.sort || undefined,
      latitude: filters.lat || undefined,
      longitude: filters.lng || undefined,
      radius_km: filters.radius_km || undefined,
      fields: viewMode === 'map' ? ('map' as const) : ('card' as const),
    }),
    [
      filters.page,
      filters.search,
      stateDep,
      cityDep,
      categoryIdsDep,
      filters.min_rating,
      filters.verified,
      filters.featured,
      filters.financing_enabled,
      filters.whatsapp_enabled,
      filters.sort,
      filters.lat,
      filters.lng,
      filters.radius_km,
      filters.has_reviews,
      viewMode,
    ]
  );

  const {
    data: companiesResponse,
    isLoading: loading,
    isFetching,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: ['companies', requestParams],
    queryFn: async ({ signal }) => {
      if (typeof window !== 'undefined' && 'performance' in window) {
        performance.mark('companies_fetch_start');
      }
      const res = await companiesApiSafe.getAllPaginated({
        ...requestParams,
        signal,
      });
      if (typeof window !== 'undefined' && 'performance' in window) {
        performance.mark('companies_api_received');
      }
      return res;
    },
    placeholderData: keepPreviousData,
    initialData: initialSearchParamsKey === searchParamsKey && viewMode !== 'map'
      ? initialCompanies ?? undefined
      : undefined,
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    retry: (failureCount, error) => {
      if (isAbortError(error)) return false;
      return failureCount < 2;
    },
  });

  const companies = useMemo(() => companiesResponse?.data || [], [companiesResponse?.data]);

  // Prefetch preditivo da próxima página do diretório para paginação instantânea
  useEffect(() => {
    if (isFetching || viewMode === 'map') return;
    const pagination = companiesResponse?.meta?.pagination as
      | { page?: number; total_pages?: number; next_page?: number | null }
      | undefined;
    const currentPage = filters.page || 1;
    const hasNext =
      Boolean(pagination?.next_page) ||
      (typeof pagination?.total_pages === 'number' && currentPage < pagination.total_pages);
    if (!hasNext) return;

    prefetchCompanies({ ...filters, page: currentPage + 1 });
  }, [isFetching, viewMode, companiesResponse?.meta?.pagination, filters, prefetchCompanies]);

  useFirstDataVisible(pathname || '/companies', companies.length, 'companies_first_card_painted');
  const totalCount = companiesResponse?.meta?.pagination?.total ?? companies.length;
  const error =
    queryError && !isAbortError(queryError)
      ? queryError instanceof Error
        ? queryError.message
        : 'Erro ao carregar empresas'
      : null;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = { ...filters, search: searchInput, page: 1 };
    replaceFiltersUrl(buildTargetUrl(updated));
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (filters.state.length > 0 || filters.city.length > 0 || filters.lat || filters.lng) {
      setShowMobileLocationGate(false);
      setLocationGateError(null);
      return;
    }

    try {
      const dismissedAt = Number(localStorage.getItem('avalia.location_gate.dismissed_at') || 0);
      const dismissedRecently = Date.now() - dismissedAt < 1000 * 60 * 60 * 24 * 7;
      setShowMobileLocationGate(!dismissedRecently);
    } catch {
      setShowMobileLocationGate(true);
    }
  }, [filters.city.length, filters.lat, filters.lng, filters.state.length]);

  useEffect(() => {
    if (showMobileLocationGate && !hasTrackedLocationGateViewRef.current) {
      hasTrackedLocationGateViewRef.current = true;
      track('location_banner_viewed', { source: 'companies_location_gate' });
    }
  }, [showMobileLocationGate]);

  const handleAllowLocation = async () => {
    clearError?.();
    setLocationGateError(null);
    track('location_permission_requested', { source: 'companies_location_gate' });

    try {
      const coords = await getCoordinates();
      const updated = {
        ...filters,
        lat: coords.lat,
        lng: coords.lng,
        radius_km: filters.radius_km || 50,
        sort: 'distance',
        state: [],
        city: [],
        page: 1,
      };
      try {
        localStorage.setItem('avalia.location_gate.dismissed_at', String(Date.now()));
      } catch {
        // Ignore storage errors in privacy modes
      }
      setShowMobileLocationGate(false);
      track('location_permission_granted', { source: 'companies_location_gate' });
      track('location_filter_applied', {
        source: 'companies_location_gate',
        radius_km: updated.radius_km,
      });
      replaceFiltersUrl(buildTargetUrl(updated));
    } catch (err) {
      const errorType = typeof err === 'string' ? err : 'error';
      const fallbackMessage =
        errorType === 'denied'
          ? 'Permita o acesso à localização ou escolha seu estado e cidade.'
          : errorType === 'timeout'
            ? 'Tempo esgotado ao buscar sua localização. Tente novamente ou selecione sua cidade.'
            : 'Não foi possível detectar sua localização agora. Você pode escolher manualmente.';
      setLocationGateError(fallbackMessage);
      track(`location_permission_${errorType}`, { source: 'companies_location_gate' });
    }
  };

  const handleSkipLocationGate = () => {
    clearError?.();
    setLocationGateError(null);
    try {
      localStorage.setItem('avalia.location_gate.dismissed_at', String(Date.now()));
    } catch {
      // Ignore storage errors in privacy modes
    }
    setShowMobileLocationGate(false);
    track('location_banner_dismissed', { source: 'companies_location_gate' });
  };

  const handleNearMe = async () => {
    track('location_permission_requested', { source: 'companies_near_me' });
    try {
      if (navigator.permissions && navigator.permissions.query) {
        try {
          const permission = await navigator.permissions.query({ name: 'geolocation' });
          if (permission.state === 'denied') {
            track('location_permission_denied', { source: 'companies_near_me' });
            setIsFiltersOpen(true);
            return;
          }
        } catch {
          // Ignore unsupported permission query in some browsers
        }
      }

      const coords = await getCoordinates();
      const updated = {
        ...filters,
        lat: coords.lat,
        lng: coords.lng,
        radius_km: filters.radius_km || 50,
        sort: 'distance',
        state: [],
        city: [],
        page: 1,
      };
      track('location_permission_granted', { source: 'companies_near_me' });
      track('location_filter_applied', {
        source: 'companies_near_me',
        radius_km: updated.radius_km,
      });
      replaceFiltersUrl(buildTargetUrl(updated));
    } catch (err) {
      const errorType = typeof err === 'string' ? err : 'error';
      track(`location_permission_${errorType}`, { source: 'companies_near_me' });
      // Fallback: se falhar por permissão negada, timeout ou unsupported, abre o modal
      setIsFiltersOpen(true);
    }
  };

  const locationLabel = useMemo(() => {
    if (filters.lat !== null && filters.lng !== null) {
      return 'Perto de mim';
    }
    const stateVal = filters.state[0];
    const cityVal = filters.city[0];
    if (stateVal && cityVal) {
      return `${cityVal}, ${stateVal}`;
    }
    if (stateVal) {
      return stateVal;
    }
    return 'Perto de mim';
  }, [filters]);

  const removeFilter = (key: keyof CompanyFilters, value?: unknown) => {
    let updated: CompanyFilters;
    if (key === 'lat' || key === 'lng' || key === 'radius_km') {
      updated = {
        ...filters,
        lat: null,
        lng: null,
        radius_km: null,
        sort: filters.sort === 'distance' ? DEFAULT_FILTERS.sort : filters.sort,
        page: 1,
      };
    } else if (Array.isArray(filters[key])) {
      const currentArray = filters[key] as unknown[];
      updated = { ...filters, [key]: currentArray.filter((v) => v !== value), page: 1 };
    } else if (typeof filters[key] === 'boolean') {
      updated = { ...filters, [key]: false, page: 1 };
    } else {
      updated = { ...filters, [key]: DEFAULT_FILTERS[key], page: 1 };
    }

    prefetchCompanies(updated);
    replaceFiltersUrl(buildTargetUrl(updated));
  };

  useEffect(() => {
    setSearchInput(filters.search || '');
  }, [filters.search]);

  // Auto-search after debounce — no need to press Enter
  useEffect(() => {
    if (debouncedSearchInput === (filters.search || '')) return;
    const updated = { ...filters, search: debouncedSearchInput, page: 1 };
    replaceFiltersUrl(buildTargetUrl(updated));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearchInput]);

  useEffect(() => {
    if (companies.length > 0 && typeof window !== 'undefined' && 'performance' in window) {
      performance.mark('companies_first_card_painted');
      performance.mark('companies_ready');
    }
  }, [companies.length]);

  // Track filter changes (skip first mount)
  const isFirstMount = useRef(true);
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    if (loading) return;

    const activeFilters: Array<{ filter_key: string; filter_value: unknown }> = [];

    if (requestParams.q)
      activeFilters.push({ filter_key: 'search', filter_value: requestParams.q });
    if (requestParams.state)
      activeFilters.push({ filter_key: 'state', filter_value: requestParams.state });
    if (requestParams.city)
      activeFilters.push({ filter_key: 'city', filter_value: requestParams.city });
    if (requestParams.category_ids)
      activeFilters.push({ filter_key: 'category_ids', filter_value: requestParams.category_ids });
    if (requestParams.min_rating)
      activeFilters.push({ filter_key: 'min_rating', filter_value: requestParams.min_rating });
    if (requestParams.verified)
      activeFilters.push({ filter_key: 'verified', filter_value: requestParams.verified });
    if (requestParams.featured)
      activeFilters.push({ filter_key: 'featured', filter_value: requestParams.featured });
    if (requestParams.sort)
      activeFilters.push({ filter_key: 'sort', filter_value: requestParams.sort });
    if (requestParams.radius_km)
      activeFilters.push({ filter_key: 'radius_km', filter_value: requestParams.radius_km });
    if (requestParams.has_reviews)
      activeFilters.push({ filter_key: 'has_reviews', filter_value: requestParams.has_reviews });

    if (activeFilters.length > 0) {
      activeFilters.forEach(({ filter_key, filter_value }) => {
        track('filter_applied', { filter_key, filter_value, page: 'companies' });
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestParams]);

  useEffect(() => {
    if (loading || !companiesResponse || companies.length > 0) return;
    const key = searchParamsKey || 'default';
    if (lastZeroResultsKeyRef.current === key) return;
    lastZeroResultsKeyRef.current = key;
    track('companies_zero_results', {
      has_geo: Boolean(filters.lat && filters.lng),
      radius_km: filters.radius_km,
      state: filters.state[0] || null,
      city: filters.city[0] || null,
      view_mode: viewMode,
    });
  }, [companies.length, companiesResponse, filters.city, filters.lat, filters.lng, filters.radius_km, filters.state, loading, searchParamsKey, viewMode]);

  const visibleCompanies = useMemo(() => companies ?? [], [companies]);
  const mapCompanies = useMemo<MapCompany[]>(
    () =>
      visibleCompanies
        .filter((company) => company.latitude != null && company.longitude != null)
        .map((company) => ({
          id: String(company.id),
          name: company.name,
          slug: company.slug || String(company.id),
          latitude: Number(company.latitude),
          longitude: Number(company.longitude),
          ratingAvg: company.rating_avg,
          isSponsored: Boolean(company.featured || company.sponsored),
          city: company.city,
          state: company.state,
          logo_url: company.logo_url || undefined,
          distanceKm: company.distance_km,
          verified: company.verified,
          ratingCount: company.rating_count,
          financingEnabled: company.financing_enabled,
          whatsappEnabled: company.cta_whatsapp_enabled,
        })),
    [visibleCompanies]
  );

  const mapCompareIds = useMemo(
    () => comparisonList.map((company) => String(company.id)),
    [comparisonList]
  );

  useEffect(() => {
    if (viewMode !== 'map') return;

    track('company_map_opened', {
      source: 'list',
      view_mode: 'map',
      result_count: mapCompanies.length,
    });
  }, [mapCompanies.length, viewMode]);

  const handleMapCompare = useCallback(
    (mapCompany: MapCompany) => {
      const company = visibleCompanies.find((item) => String(item.id) === mapCompany.id);
      if (!company) return;
      if (!isInComparison(company.id) && !canAddMore) return;
      const wasSelected = isInComparison(company.id);
      toggleComparison(company);
      track(wasSelected ? 'company_compare_removed' : 'company_compare_added', {
        company_id: company.id,
        source: 'map',
        view_mode: 'map',
      });
      if (!wasSelected) openComparisonDock();
    },
    [canAddMore, isInComparison, toggleComparison, visibleCompanies]
  );

  const handleMapBoundsSearch = useCallback(
    (bounds: { north: number; south: number; east: number; west: number }) => {
      const centerLat = (bounds.north + bounds.south) / 2;
      const centerLng = (bounds.east + bounds.west) / 2;
      const latDistance = (Math.abs(bounds.north - bounds.south) * 111.32) / 2;
      const lngDistance =
        (Math.abs(bounds.east - bounds.west) * 111.32 * Math.cos((centerLat * Math.PI) / 180)) / 2;
      const radiusKm = Math.max(25, Math.ceil(Math.sqrt(latDistance ** 2 + lngDistance ** 2)));

      replaceFiltersUrl(
        buildTargetUrl({
          ...filters,
          lat: Number(centerLat.toFixed(3)),
          lng: Number(centerLng.toFixed(3)),
          radius_km: radiusKm,
          sort: 'distance',
          state: [],
          city: [],
          page: 1,
        })
      );
      track('company_map_area_search', {
        source: 'map',
        view_mode: 'map',
        bounds: {
          north: Number(bounds.north.toFixed(2)),
          south: Number(bounds.south.toFixed(2)),
          east: Number(bounds.east.toFixed(2)),
          west: Number(bounds.west.toFixed(2)),
        },
      });
    },
    [buildTargetUrl, filters, replaceFiltersUrl]
  );

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const currentPage = Math.max(1, filters.page || 1);

  const prefetchNextPage = useCallback(() => {
    if (currentPage < totalPages) {
      const nextParams = { ...requestParams, page: currentPage + 1 };
      queryClient.prefetchQuery({
        queryKey: ['companies', nextParams],
        queryFn: ({ signal }) => companiesApiSafe.getAllPaginated({ ...nextParams, signal }),
        staleTime: 5 * 60 * 1000,
      });
    }
  }, [currentPage, queryClient, requestParams, totalPages]);

  useEffect(() => {
    if (!loading && typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      type IdleCallbackWindow = Window & {
        requestIdleCallback: (cb: () => void) => number;
        cancelIdleCallback: (id: number) => void;
      };
      const idleWindow = window as unknown as IdleCallbackWindow;
      const handle = idleWindow.requestIdleCallback(() => {
        prefetchNextPage();
      });
      return () => idleWindow.cancelIdleCallback(handle);
    }
  }, [loading, prefetchNextPage]);

  const goToPage = (page: number) => {
    const nextPage = Math.min(Math.max(page, 1), totalPages);
    const updated = { ...filters, page: nextPage };
    replaceFiltersUrl(buildTargetUrl(updated));
  };

  const localBusinessSchema = useMemo(() => {
    if (loading || visibleCompanies.length === 0) return null;

    const baseUrl = 'https://www.avaliasolar.com.br';
    const resolvedUrl =
      canonicalPath ||
      (typeof window !== 'undefined'
        ? window.location.pathname + window.location.search
        : COMPANIES_PATH);

    const listName =
      categoryNames.length > 0
        ? `Empresas de ${categoryNames.join(', ')}`
        : 'Empresas de energia solar no Brasil';

    return {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: listName,
      url: `${baseUrl}${resolvedUrl}`,
      mainEntity: {
        '@type': 'ItemList',
        itemListOrder: 'https://schema.org/ItemListOrderAscending',
        numberOfItems: visibleCompanies.length,
        itemListElement: visibleCompanies.slice(0, 12).map((company, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          item: {
            '@type': 'LocalBusiness',
            name: company.name,
            url: `${baseUrl}/companies/${company.slug || company.id}`,
            image: company.logo_url || company.banner_url || undefined,
            address: {
              '@type': 'PostalAddress',
              addressLocality: cleanCityName(company.city) || undefined,
              addressRegion: company.state || undefined,
              addressCountry: resolveCompanyCountryCode(company),
            },
            aggregateRating:
              company.rating_count &&
              company.rating_count > 0 &&
              company.rating_avg &&
              company.rating_avg > 0
                ? {
                    '@type': 'AggregateRating',
                    ratingValue: company.rating_avg,
                    reviewCount: company.rating_count,
                  }
                : undefined,
          },
        })),
      },
    };
  }, [canonicalPath, categoryNames, loading, visibleCompanies]);

  const pageHeading =
    categoryNames.length > 0
      ? `Empresas de ${categoryNames.join(' e ')}`
      : 'Empresas de Energia Solar';

  const quickActions = [
    {
      label: 'Instalar',
      href: '/companies',
      imageSrc: '/icones/icone_instalar_avalia_solar_40x40.png',
    },
    {
      label: 'Produtos',
      href: '/products',
      imageSrc: '/icones/icone_produtos_avalia_solar_40x40.png',
    },
    {
      label: 'Categorias',
      href: '/categories',
      imageSrc: '/icones/avalia-solar-categorias.webp',
    },
    {
      label: 'Avaliar',
      href: '/reviews/my',
      imageSrc: '/icones/icone_avaliacoes_avalia_solar.png',
    },
    {
      label: 'Destaques',
      href: '/companies?featured=true',
      imageSrc: '/icones/icone_destaques_avalia_solar.png',
    },
  ];

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 py-12">
        <div className="max-w-xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-100 text-amber-600 mb-4">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              Não foi possível carregar as empresas no momento
            </h2>
            <p className="text-slate-600 mb-6 text-sm max-w-md mx-auto">
              Tivemos uma instabilidade temporária ao consultar as empresas cadastradas. Por favor,
              tente novamente.
            </p>
            <div className="flex justify-center gap-3">
              <Button
                onClick={() => refetch()}
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-6 py-2"
              >
                Tentar Novamente
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-slate-50/50">
      {/* Swiss Style: Barra de alerta de localização */}
      {showMobileLocationGate && (
        <section
          aria-label="Definir localização"
          className="w-full bg-blue-600 darkmodern:bg-blue-950 darkmodern:border-b darkmodern:border-blue-800 text-white px-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] py-2 z-40"
        >
          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="text-sm font-medium truncate">
                Então, você é daqui? Defina sua localização para ver empresas próximas
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleAllowLocation}
                disabled={detectingLocation}
                aria-busy={detectingLocation}
                className="min-h-[44px] sm:min-h-[36px] text-xs font-bold bg-white text-blue-700 rounded-full px-3.5 py-1.5 hover:bg-blue-50 transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-blue-600 touch-manipulation"
              >
                {detectingLocation ? 'Detectando...' : locationGateError ? 'Tentar novamente' : 'Permitir localização'}
              </button>
              {locationGateError && (
                <button
                  type="button"
                  onClick={() => setIsFiltersOpen(true)}
                  className="min-h-[44px] sm:min-h-[36px] text-xs font-semibold border border-white/50 text-white rounded-full px-3 py-1.5 hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white touch-manipulation"
                >
                  Escolher cidade
                </button>
              )}
              <button
                type="button"
                onClick={handleSkipLocationGate}
                aria-label="Fechar"
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/10 text-lg leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white touch-manipulation"
              >
                ×
              </button>
            </div>
          </div>
          {locationGateError && (
            <p role="alert" aria-live="polite" className="mt-1.5 text-xs font-medium text-blue-50">
              {locationGateError}
            </p>
          )}
        </section>
      )}
      <div>
        {localBusinessSchema && (
          <script
            type="application/ld+json"
            // eslint-disable-next-line react/no-danger
            dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessSchema) }}
          />
        )}
        <div className="sticky top-0 z-30 w-full border-b border-slate-200 bg-white px-4 py-3 md:hidden">
          <form onSubmit={handleSearch} className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Buscar empresas..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9 h-10 bg-white border-2 border-slate-900 rounded-full text-sm placeholder:text-slate-500 shadow-sm focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1"
            />
          </form>
        </div>

        <div className="mx-auto w-full max-w-[1500px] px-3 py-3 sm:px-6 md:py-6 lg:px-8">
          <div className="flex w-full min-w-0 flex-col items-start gap-4 dashboard:gap-4 xl:gap-6 2xl:gap-8 dashboard:flex-row">
            <aside className="hidden dashboard:block dashboard:w-[220px] xl:w-[240px] 2xl:w-[300px] shrink-0">
              <FilterSidebar hideMobileTrigger={true} />
            </aside>

            <div className={cn("flex w-full min-w-0 flex-1 flex-col gap-2 md:gap-6", DISCOVERY_GRID_V3 && discoveryStyles.container)}>
              <div className="w-full min-w-0 max-w-full empty:hidden">
                <BannerByLocation location="companies_top" className="max-w-full" />
              </div>

              <ActiveFiltersSummary filters={filters} onRemove={removeFilter} />

              <div className="flex flex-col gap-2 sm:flex-row sm:gap-4 sm:items-center sm:justify-between">
                <div>
                  <h1 className="text-[22px] leading-[27px] font-bold text-slate-900 tracking-tight md:text-2xl">
                    {pageHeading}
                  </h1>
                  <div className="text-xs leading-[18px] text-slate-500 mt-0.5 md:text-sm md:mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 min-h-[18px] sm:min-h-0">
                    <span>{DISCOVERY_GRID_V3 && viewMode !== "map" ? (loading ? `${totalCount} empresas` : `${visibleCompanies.length} de ${totalCount} empresas`) : `Encontramos ${totalCount} empresas que atendem aos seus critérios`}</span>
                    {isFetching && !loading && (
                      <span
                        aria-live="polite"
                        className="inline-flex items-center text-[11px] text-blue-600 font-medium animate-pulse shrink-0"
                      >
                        • Atualizando...
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
                  {/* Swiss Style: Dropdown Ordenar por */}
                  <div className="relative flex-1 sm:flex-initial flex items-center min-w-0">
                    <select
                      id="sort-companies"
                      aria-label="Ordenar por"
                      value={filters.sort || ''}
                      onChange={(e) => {
                        const updated = {
                          ...filters,
                          sort: e.target.value || 'recommended',
                          page: 1,
                        };
                        replaceFiltersUrl(buildTargetUrl(updated));
                      }}
                      className="appearance-none h-11 sm:h-9 w-full min-w-0 pl-3 pr-8 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-slate-700 font-medium shadow-sm cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 touch-manipulation truncate"
                    >
                      <option value="">
                        {isSmallMobile ? 'Recomendadas' : 'Ordenar: Recomendadas'}
                      </option>
                      <option value="rating">Melhor avaliação</option>
                      <option value="reviews_desc">Mais avaliações</option>
                      <option value="newest">Mais recentes</option>
                      {filters.lat !== null && filters.lng !== null && (
                        <option value="distance">Mais próximas</option>
                      )}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 h-4 w-4 text-slate-400" />
                  </div>

                  {/* Swiss Style: View Mode toggle com botão ativo dark */}
                  <div className="flex items-center h-11 sm:h-9 bg-white rounded-lg border border-slate-200 p-0.5 sm:p-1 shadow-sm shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Visualização em grade"
                      aria-pressed={viewMode === 'grid'}
                      className={cn(
                        'relative h-10 w-10 sm:h-7 sm:w-7 transition-colors rounded touch-manipulation after:absolute after:-inset-0.5 sm:after:hidden',
                        viewMode === 'grid'
                          ? 'bg-slate-900 text-white hover:bg-slate-800'
                          : 'text-slate-500 hover:bg-slate-50'
                      )}
                      onClick={() => handleViewModeChange('grid')}
                    >
                      <Grid className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Visualização em lista"
                      aria-pressed={viewMode === 'list'}
                      className={cn(
                        'relative h-10 w-10 sm:h-7 sm:w-7 transition-colors rounded touch-manipulation after:absolute after:-inset-0.5 sm:after:hidden',
                        viewMode === 'list'
                          ? 'bg-slate-900 text-white hover:bg-slate-800'
                          : 'text-slate-500 hover:bg-slate-50'
                      )}
                      onClick={() => handleViewModeChange('list')}
                    >
                      <List className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Visualização em mapa"
                      aria-pressed={viewMode === 'map'}
                      className={cn(
                        'relative h-10 w-10 sm:h-7 sm:w-7 transition-colors rounded touch-manipulation after:absolute after:-inset-0.5 sm:after:hidden',
                        viewMode === 'map'
                          ? 'bg-slate-900 text-white hover:bg-slate-800'
                          : 'text-slate-500 hover:bg-slate-50'
                      )}
                      onClick={() => handleViewModeChange('map')}
                    >
                      <MapIcon className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>

              {/* Swiss Style: Contador de resultados */}
              {!DISCOVERY_GRID_V3 && viewMode !== 'map' && (
                <div
                  data-testid="results-counter"
                  className="min-h-4 -mt-1 md:-mt-2 flex items-center"
                >
                  {!loading && (
                    <p className="text-xs text-slate-400 font-medium leading-4">
                      Mostrando {Math.min(companies.length, PAGE_SIZE)} de {totalCount} empresas
                    </p>
                  )}
                </div>
              )}

              {/* Mobile quick filters */}
              <div className="md:hidden">
                <MobileCompanyFilterBar
                  filters={filters}
                  onOpenFilters={() => setIsFiltersOpen(true)}
                  onOpenLocation={handleNearMe}
                  onOpenCategory={() => {
                    categoryPickerTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
                    setIsCategoryPickerOpen(true);
                  }}
                  onToggleVerified={handleToggleVerified}
                  categoryLabel={categoryLabel}
                  locationLabel={locationLabel}
                />
              </div>

              {/* Tablet/iPad quick location filters (visible between md and dashboard) */}
              <div className="hidden md:block dashboard:hidden">
                <TabletCompanyLocationFilters
                  filters={filters}
                  onStateChange={handleStateChange}
                  onCityChange={handleCityChange}
                  onClearLocation={handleClearLocation}
                  onOpenNearMe={handleNearMe}
                  onOpenFullFilters={() => setIsFiltersOpen(true)}
                  activeFiltersCount={activeFiltersCount}
                  detectingLocation={detectingLocation}
                />
              </div>

              {isCategoryPickerOpen && (
                <CompanyCategoryQuickPicker selectedIds={filters.category_ids}
                  returnFocus={categoryPickerTrigger.current}
                  onApply={category_ids => {
                    handleApplyFilters({ ...filters, category_ids, page: 1 });
                    setIsCategoryPickerOpen(false);
                  }}
                  onClose={() => setIsCategoryPickerOpen(false)} />
              )}

              {/* Desktop quick filters */}
              <section
                className="hidden md:flex w-full snap-x snap-mandatory gap-3 overflow-x-auto pb-3 md:flex-wrap md:overflow-x-visible md:pb-0 [&::-webkit-scrollbar]:hidden"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
              >
                {quickActions.map((action) => {
                  const isDestaques = action.label === 'Destaques';
                  return (
                    <Link
                      key={action.label}
                      href={action.href}
                      className={cn(
                        'flex flex-row items-center justify-center rounded-xl px-4 py-2 w-auto shrink-0 snap-start border shadow-sm transition-all group gap-2',
                        isDestaques
                          ? 'bg-slate-900 border-slate-900 hover:bg-slate-800'
                          : 'bg-white border-slate-200 hover:border-blue-400 hover:bg-slate-50'
                      )}
                    >
                      <div className="relative w-5 h-5 transition-transform duration-300 group-hover:scale-105">
                        <Image
                          src={action.imageSrc}
                          alt={action.label}
                          fill
                          sizes="20px"
                          className="object-contain"
                          unoptimized
                        />
                      </div>
                      <span
                        className={cn(
                          'text-[13px] font-semibold transition-colors',
                          isDestaques ? 'text-white' : 'text-slate-700 group-hover:text-blue-700'
                        )}
                      >
                        {action.label}
                      </span>
                    </Link>
                  );
                })}
              </section>

              <div
                className={cn(
                  'space-y-4 transition-opacity duration-200',
                  isFetching && !loading && 'opacity-70'
                )}
              >
                {loading ? (
                  <div
                    className={cn(
                      'grid w-full min-w-0',
                      DISCOVERY_GRID_V3 && viewMode === 'grid' ? discoveryStyles.grid : 'gap-3 sm:gap-4',
                      viewMode === 'grid'
                        ? '[--company-card-min:280px] dashboard:[--company-card-min:300px] xl:[--company-card-min:320px] 2xl:[--company-card-min:380px]'
                        : 'grid-cols-1'
                    )}
                    style={
                      viewMode === 'grid' && !DISCOVERY_GRID_V3
                        ? {
                            gridTemplateColumns:
                              'repeat(auto-fit, minmax(min(100%, var(--company-card-min)), 1fr))',
                          }
                        : undefined
                    }
                  >
                    {[...Array(viewMode === 'list' ? 8 : 6)].map((_, i) => (
                      <Skeleton
                        key={i}
                        className={cn(
                          'rounded-xl bg-white border border-slate-100',
                          viewMode === 'list' ? 'h-[88px] sm:h-[96px]' : DISCOVERY_GRID_V3 ? discoveryStyles.skeleton : 'h-64'
                        )}
                      />
                    ))}
                  </div>
                ) : visibleCompanies.length > 0 ? (
                  <>
                    {viewMode === 'map' ? (
                      <div className="h-[calc(100dvh-13rem)] min-h-[520px] w-full rounded-2xl shadow-sm border border-slate-200 md:h-[600px]">
                        <SearchMapPanel
                          companies={mapCompanies}
                          className="h-full"
                          compareIds={mapCompareIds}
                          onCompare={handleMapCompare}
                          onCompanySelect={(company) => {
                            track('company_map_marker_clicked', {
                              company_id: company.id,
                              source: 'map',
                              view_mode: 'map',
                            });
                          }}
                          onSearchInArea={handleMapBoundsSearch}
                          center={
                            filters.lat && filters.lng
                              ? { lat: filters.lat, lng: filters.lng }
                              : undefined
                          }
                        />
                      </div>
                    ) : viewMode === 'list' ? (
                      <div
                        data-testid="companies-list"
                        aria-busy={isPending || isFetching}
                        className="flex flex-col gap-2.5 sm:gap-3 w-full min-w-0"
                      >
                        {visibleCompanies.map((company, index) => (
                          <CompanyDirectoryRow
                            key={company.id}
                            company={company}
                            index={index + ((filters.page || 1) - 1) * PAGE_SIZE}
                          />
                        ))}
                      </div>
                    ) : (
                      <div
                        data-testid="companies-grid"
                        aria-busy={isPending || isFetching}
                        className={cn("grid w-full min-w-0 [--company-card-min:280px] dashboard:[--company-card-min:300px] xl:[--company-card-min:320px] 2xl:[--company-card-min:380px]", DISCOVERY_GRID_V3 ? discoveryStyles.grid : "gap-3 sm:gap-4")}
                        style={DISCOVERY_GRID_V3 ? undefined : {
                          gridTemplateColumns:
                            'repeat(auto-fit, minmax(min(100%, var(--company-card-min)), 1fr))',
                        }}
                      >
                        {visibleCompanies.map((company, index) => (
                          <CompanyCard
                            key={company.id}
                            company={company}
                            variant={DISCOVERY_GRID_V3 ? "discovery" : "standard"}
                            index={index + ((filters.page || 1) - 1) * PAGE_SIZE}
                          />
                        ))}
                      </div>
                    )}

                    {totalPages > 1 && viewMode !== 'map' && (
                      <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
                        <Button
                          variant="outline"
                          className="rounded-full border-slate-200 text-slate-600 hover:text-slate-900"
                          onClick={() => goToPage(currentPage - 1)}
                          disabled={currentPage <= 1}
                        >
                          <ChevronLeft className="h-4 w-4 mr-1" />
                          Anterior
                        </Button>
                        <span className="text-sm text-slate-500">
                          Página {currentPage} de {totalPages}
                        </span>
                        <Button
                          variant="outline"
                          className="rounded-full border-slate-200 text-slate-600 hover:text-slate-900"
                          onClick={() => goToPage(currentPage + 1)}
                          onMouseEnter={prefetchNextPage}
                          onFocus={prefetchNextPage}
                          disabled={currentPage >= totalPages}
                        >
                          Próxima
                          <ChevronRight className="h-4 w-4 ml-1" />
                        </Button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-dashed border-slate-200 text-center">
                    <div className="h-16 w-16 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                      <Search className="h-8 w-8 text-slate-300" />
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900">
                      Nenhuma empresa encontrada
                    </h3>
                    <p className="text-slate-500 max-w-xs mt-1">
                      Não encontramos resultados para os filtros selecionados. Tente ajustar sua
                      busca.
                    </p>
                    <Button
                      variant="link"
                      className="mt-4 text-blue-600"
                      onClick={() => {
                        startTransition(() => router.replace(COMPANIES_PATH, { scroll: false }));
                      }}
                    >
                      Limpar todos os filtros
                    </Button>
                  </div>
                )}
              </div>

              <section className="pt-4">
                <BannerByLocation location="companies_footer" />
              </section>
            </div>

            <div className="hidden dashboard:flex flex-col gap-4 dashboard:w-[220px] xl:w-[240px] 2xl:w-[300px] shrink-0 sticky top-[calc(88px+var(--safe-area-inset-top))]">
              <BannerByLocation
                location="sidebar"
                limit={1}
                categoryId={filters.category_ids[0]}
                className="rounded-2xl"
              />
              <BannerByLocation
                location="companies_right_rail"
                limit={1}
                categoryId={filters.category_ids[0]}
                className="rounded-2xl"
              />
            </div>
          </div>
        </div>
      </div>
      {isFiltersOpen && (
        <MobileCompanyFiltersSheet
          open={isFiltersOpen}
          onClose={() => setIsFiltersOpen(false)}
          filters={filters}
          onApply={handleApplyFilters}
          initialGpsError={gpsError}
        />
      )}
    </div>
  );
}

export default function CompaniesPageClient(props: CompaniesPageClientProps) {
  return (
    <Suspense fallback={<CompaniesLoading />}>
      <CompaniesContent {...props} />
    </Suspense>
  );
}
