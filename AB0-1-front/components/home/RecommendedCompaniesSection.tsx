'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { MapPin, ArrowRight, Sparkles, AlertCircle, RefreshCw } from 'lucide-react';
import RecommendedCompanyCard from '@/components/company/RecommendedCompanyCard';
import { CompanyDirectoryRow } from '@/components/companies/CompanyDirectoryRow';
import PublicCompanyCard, { type PublicCompanyCardData } from '@/components/company/PublicCompanyCard';
import { publicCompaniesApi } from '@/lib/api-public';
import type { RecommendationItem, RecommendationMeta } from '@/lib/api-public';
import { useLocation } from '@/contexts/LocationContext';
import {
  trackRecommendedSectionViewed,
  trackRecommendedFilterChanged,
} from '@/lib/analytics/recommendations';
import { useHomeCopy } from '@/components/i18n/useHomeCopy';

type TabOption = {
  id: string;
  label: string;
  segment?: string;
};

const TABS: TabOption[] = [
  { id: 'all', label: 'Todas' },
  { id: 'installer', label: 'Instaladores', segment: 'installer' },
  { id: 'supplier', label: 'Equipamentos', segment: 'supplier' },
  { id: 'finance', label: 'Financiamento', segment: 'finance' },
  { id: 'mobility', label: 'Mobilidade', segment: 'mobility' },
];

type RecommendedCompaniesSectionProps = {
  initialCompanies?: PublicCompanyCardData[];
};

export default function RecommendedCompaniesSection({ initialCompanies }: RecommendedCompaniesSectionProps) {
  const { t } = useHomeCopy();
  const { selectedState, selectedCity, stateLabel } = useLocation();
  const [activeTab, setActiveTab] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [items, setItems] = useState<RecommendationItem[]>([]);
  const [meta, setMeta] = useState<RecommendationMeta | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<boolean>(false);
  const requestSeqRef = useRef<number>(0);

  const fetchRecommendations = useCallback(async (tabSegment?: string, state?: string, city?: string | null) => {
    const requestId = ++requestSeqRef.current;
    setLoading(true);
    setError(false);
    try {
      const params: { segment?: string; state?: string; city?: string; limit: number } = {
        limit: 8,
      };
      if (tabSegment) params.segment = tabSegment;
      if (state) params.state = state;
      if (city) params.city = city;

      const response = await publicCompaniesApi.getRecommendations(params);

      if (requestId !== requestSeqRef.current) return;

      if (response && Array.isArray(response.data) && response.data.length > 0) {
        setItems(response.data);
        setMeta(response.meta || null);
        trackRecommendedSectionViewed(response.meta);
      } else {
        setItems([]);
        setMeta(response?.meta || null);
      }
    } catch (err: unknown) {
      if (requestId !== requestSeqRef.current) return;
      console.error('[RecommendedCompaniesSection] Error fetching recommendations:', err);
      setError(true);
    } finally {
      if (requestId === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const handleTabClick = (tab: TabOption) => {
    setActiveTab(tab.id);
    trackRecommendedFilterChanged(tab.id, tab.segment, meta);
  };

  useEffect(() => {
    const currentTab = TABS.find((t) => t.id === activeTab);
    fetchRecommendations(currentTab?.segment, selectedState, selectedCity);
  }, [activeTab, selectedState, selectedCity, fetchRecommendations]);

  const resolvedLocation = meta?.location?.city && meta?.location?.state
    ? `${meta.location.city}, ${meta.location.state}`
    : meta?.location?.state
    ? meta.location.state
    : stateLabel || t('sua região');

  return (
    <section className="py-12 bg-slate-50/50 border-y border-slate-100" aria-labelledby="recommended-companies-heading">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-100/80 px-3 py-1 text-xs font-bold text-blue-800 mb-2">
              <Sparkles className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
              <span>{t('Seleção Contextual')}</span>
            </div>
            <h2 id="recommended-companies-heading" className="text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight">
              {t('Empresas recomendadas para você')}
            </h2>
            <p className="mt-1 text-sm font-medium text-slate-600 flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />
              <span>
                {t('Perfis em destaque com sinais de reputação e cobertura para')}{' '}
                <strong className="font-bold text-slate-900">{resolvedLocation}</strong>
              </span>
            </p>
          </div>

          <div className="flex items-center gap-3 self-start md:self-auto">
            {/* View Mode Switcher */}
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label={t('Visualização em grade')}
                className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                  viewMode === 'grid' ? 'bg-blue-50 text-blue-600' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="3" width="7" height="7" />
                  <rect x="14" y="3" width="7" height="7" />
                  <rect x="14" y="14" width="7" height="7" />
                  <rect x="3" y="14" width="7" height="7" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label={t('Visualização em lista')}
                className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                  viewMode === 'list' ? 'bg-blue-50 text-blue-600' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="8" y1="6" x2="21" y2="6" />
                  <line x1="8" y1="12" x2="21" y2="12" />
                  <line x1="8" y1="18" x2="21" y2="18" />
                  <line x1="3" y1="6" x2="3.01" y2="6" />
                  <line x1="3" y1="12" x2="3.01" y2="12" />
                  <line x1="3" y1="18" x2="3.01" y2="18" />
                </svg>
              </button>
            </div>

            <Link
              href={`/companies?state=${encodeURIComponent(selectedState)}`}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-700 hover:text-blue-800 transition group"
            >
              <span>{t('Ver todas as empresas')}</span>
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Tab Filters */}
        <div className="mb-8 border-b border-slate-200 overflow-x-auto pb-1" role="tablist" aria-label={t('Filtro por segmento')}>
          <div className="flex gap-2 min-w-max">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`tabpanel-${tab.id}`}
                  id={`tab-${tab.id}`}
                  onClick={() => handleTabClick(tab)}
                  className={`min-h-[44px] px-4 py-2 text-xs font-bold rounded-xl transition border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    isActive
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                  }`}
                >
                  {t(tab.label)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Content Panel */}
        <div role="tabpanel" id={`tabpanel-${activeTab}`} aria-labelledby={`tab-${activeTab}`}>
          {loading && activeTab === 'all' && items.length === 0 && initialCompanies && initialCompanies.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {initialCompanies.slice(0, 8).map((company) => (
                <PublicCompanyCard key={company.id} company={company} />
              ))}
            </div>
          ) : loading ? (
            /* Skeleton Loading Grid */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-xl bg-slate-200 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-3/4 rounded bg-slate-200" />
                      <div className="h-3 w-1/2 rounded bg-slate-100" />
                    </div>
                  </div>
                  <div className="mt-8 grid grid-cols-3 gap-2 border-t pt-4">
                    <div className="h-8 bg-slate-100 rounded" />
                    <div className="h-8 bg-slate-100 rounded" />
                    <div className="h-8 bg-slate-100 rounded" />
                  </div>
                  <div className="mt-8 grid grid-cols-2 gap-2">
                    <div className="h-10 bg-slate-200 rounded-xl" />
                    <div className="h-10 bg-slate-200 rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            initialCompanies && initialCompanies.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {initialCompanies.slice(0, 8).map((company) => (
                  <PublicCompanyCard key={company.id} company={company} />
                ))}
              </div>
            ) : (
              /* Error State */
              <div className="rounded-2xl border border-red-200 bg-red-50/50 p-8 text-center">
                <AlertCircle className="mx-auto h-8 w-8 text-red-500 mb-2" aria-hidden="true" />
                <h3 className="text-base font-bold text-red-950">{t('Não foi possível carregar as recomendações')}</h3>
                <p className="mt-1 text-xs text-red-700">{t('Ocorreu uma falha ao conectar com o serviço contextual.')}</p>
                <button
                  onClick={() => fetchRecommendations(TABS.find((t) => t.id === activeTab)?.segment, selectedState, selectedCity)}
                  className="mt-4 inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 bg-white border border-red-300 text-xs font-bold text-red-800 rounded-xl hover:bg-red-100 transition"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('Tentar novamente')}
                </button>
              </div>
            )
          ) : items.length === 0 ? (
            /* Empty State */
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
              <Sparkles className="mx-auto h-8 w-8 text-slate-400 mb-2" aria-hidden="true" />
              <h3 className="text-base font-bold text-slate-900">{t('Nenhuma empresa encontrada neste segmento')}</h3>
              <p className="mt-1 text-xs text-slate-500">{t('Tente alternar a aba de filtro para visualizar outras categorias disponíveis.')}</p>
            </div>
          ) : viewMode === 'list' ? (
            /* Cards List Mode */
            <div className="flex flex-col gap-2.5">
              {items.map((company, index) => (
                <CompanyDirectoryRow key={company.id} company={company} index={index} />
              ))}
            </div>
          ) : (
            /* Cards Grid Mode */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {items.map((company) => (
                <RecommendedCompanyCard key={company.id} company={company} meta={meta} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
