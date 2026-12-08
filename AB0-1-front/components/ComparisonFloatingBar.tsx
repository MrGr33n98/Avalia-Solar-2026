'use client';

import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  List,
  Maximize2,
  Minus,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState, useRef, useSyncExternalStore } from 'react';

import { ComparisonSponsoredRecommendation } from '@/components/compare/ComparisonSponsoredRecommendation';
import { CompanyLogo } from '@/components/CompanyLogo';
import { Button } from '@/components/ui/button';
import { useProductComparison } from '@/contexts/ProductComparisonContext';
import { CommunicationSurfaceManager } from '@/lib/communication-surface-manager';
import { localeFromPath, internationalHome } from '@/lib/i18n/routes';
import { useComparison } from '@/hooks/useComparison';
import type { Company } from '@/lib/api';
import { track } from '@/lib/analytics/lazy';
import {
  OPEN_ASSISTANT_COMPACT_EVENT,
  OPEN_COMPARISON_DOCK_EVENT,
  OPEN_COMPARISON_MODAL_EVENT,
  openComparisonDock,
} from '@/lib/floating-widget-events';
import { getFloatingWidgetZIndex, WIDGET_POSITION_CLASSES } from '@/lib/floating-widgets-positioning';
import { cn } from '@/lib/utils';

const CompanyComparisonModal = dynamic(() => import('./CompanyComparisonModal'), {
  ssr: false,
});

function CompanyChip({ company, onRemove }: { company: Company; onRemove: (id: number) => void }) {
  return (
    <div className="group flex h-16 min-w-[176px] max-w-[220px] items-center gap-3 rounded-lg border border-slate-800 bg-slate-900/80 px-3 shadow-sm transition-colors hover:border-blue-900/50">
      <CompanyLogo
        logoUrl={company.logo_url}
        name={company.name}
        size="custom"
        badges={company.badges}
        className="h-10 w-10 rounded-md bg-slate-950 border border-slate-800"
        badgeClassName="-right-1 -top-1 h-[18px] w-[18px]"
      />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold text-slate-100">{company.name}</span>
          {company.verified ? (
            <ShieldCheck
              className="h-3.5 w-3.5 shrink-0 text-emerald-500"
              aria-label="Empresa verificada"
            />
          ) : null}
        </div>
        <span className="mt-0.5 block truncate text-[11px] text-slate-400">
          {company.city && company.state
            ? `${company.city}, ${company.state}`
            : 'Empresa selecionada'}
        </span>
      </div>

      <button
        type="button"
        onClick={() => onRemove(company.id)}
        aria-label={`Remover ${company.name} da comparação`}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-950/40 hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}function CompactCompanyRow({
  company,
  onRemove,
}: {
  company: Company;
  onRemove: (id: number) => void;
}) {
  const location = [company.city, company.state].filter(Boolean).join(', ');

  return (
    <div className="flex h-[52px] items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900/60 px-2.5">
      <CompanyLogo
        logoUrl={company.logo_url}
        name={company.name}
        size="custom"
        badges={company.badges}
        className="h-8 w-8 rounded-lg bg-slate-950 border border-slate-800"
        badgeClassName="-right-1 -top-1 h-4 w-4"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-slate-100">{company.name}</p>
        <p className="truncate text-[11px] text-slate-400">
          {location || 'Localização não informada'}
        </p>
      </div>
      <button
        type="button"
        onClick={() => onRemove(company.id)}
        aria-label={`Remover ${company.name} da comparação`}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-red-950/40 hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

export default function ComparisonFloatingBar() {
  const router = useRouter();
  const pathname = usePathname();
  const {
    comparisonList,
    removeFromComparison,
    clearComparison,
    count,
    canAddMore,
    maxComparison,
  } = useComparison();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const products = useProductComparison();
  const surface = useSyncExternalStore(CommunicationSurfaceManager.subscribe, () => CommunicationSurfaceManager.active, () => 'none' as const);
  const routeLocale = localeFromPath(pathname);
  const route = routeLocale && pathname ? pathname.slice(internationalHome(routeLocale).length) || '/' : pathname;
  const productRoute = route === '/products' || route?.startsWith('/products/');
  const productDockActive = Boolean(products?.items.length && (productRoute || products.dockMode !== 'minimized'));
  useEffect(() => { if (isModalOpen) return CommunicationSurfaceManager.claim('comparison'); }, [isModalOpen]);
  const [dockState, setDockState] = useState<'expanded' | 'minimized' | 'hidden'>('minimized');
  const [isClosedByUser, setIsClosedByUser] = useState(false);
  const prevCountRef = useRef(count);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [isForcedOpen, setIsForcedOpen] = useState(false);
  const [isMobileExperience, setIsMobileExperience] = useState(true);

  // Pré-carrega o chunk do CompanyComparisonModal em background assim que houver empresas selecionadas
  // Isso elimina o atraso de rede (1-3s) quando o usuário clica no botão "Comparar"
  useEffect(() => {
    if (count > 0) {
      void import('./CompanyComparisonModal');
    }
  }, [count]);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const standalone = window.matchMedia('(display-mode: standalone)');
    const updateExperience = () => {
      setIsMobileExperience(
        media.matches || standalone.matches || (window.navigator as Navigator & { standalone?: boolean }).standalone === true
      );
    };

    updateExperience();
    media.addEventListener('change', updateExperience);
    standalone.addEventListener('change', updateExperience);

    return () => {
      media.removeEventListener('change', updateExperience);
      standalone.removeEventListener('change', updateExperience);
    };
  }, []);

  useEffect(() => {
    const openComparison = () => {
      setIsForcedOpen(true);
      setIsModalOpen(false);
      setIsClosedByUser(false);
      setDockState('expanded');
      track('compare_popover_opened', { comparison_count: count });
    };
    const openComparisonModal = () => {
      if (count === 0) return;
      setIsForcedOpen(true);
      setIsModalOpen(true);
      track('comparison_modal_opened_from_bottom_nav', { comparison_count: count });
    };
    const handleAssistantOpen = () => {
      if (window.matchMedia('(max-width: 767px)').matches) {
        setDockState('minimized');
      }
    };

    window.addEventListener(OPEN_COMPARISON_DOCK_EVENT, openComparison);
    window.addEventListener(OPEN_COMPARISON_MODAL_EVENT, openComparisonModal);
    window.addEventListener(OPEN_ASSISTANT_COMPACT_EVENT, handleAssistantOpen);
    return () => {
      window.removeEventListener(OPEN_COMPARISON_DOCK_EVENT, openComparison);
      window.removeEventListener(OPEN_COMPARISON_MODAL_EVENT, openComparisonModal);
      window.removeEventListener(OPEN_ASSISTANT_COMPACT_EVENT, handleAssistantOpen);
    };
  }, [count]);

  // Reexibe o botão minimizado apenas se o count aumentou (nova empresa adicionada)
  useEffect(() => {
    if (count > prevCountRef.current) {
      setIsClosedByUser(false);
      if (dockState === 'hidden') {
        setDockState('minimized');
      }
    } else if (count === 0) {
      setIsClosedByUser(false);
      setDockState('hidden');
    }
    prevCountRef.current = count;
  }, [count, dockState]);

  const companyLabel = count === 1 ? 'empresa' : 'empresas';
  const handleComparisonPageClick = () => {
    track('comparison_dock_compare_click', {
      comparison_count: count,
      placement: 'comparison_dock',
      source: 'compare',
    });

    router.push('/compare');
  };

  const handleDetailsClick = () => {
    setIsModalOpen(true);
  };

  const handleAddCompany = () => {
    track('comparison_dock_add_company_click', {
      comparison_count: count,
      placement: 'comparison_dock',
    });
    setIsForcedOpen(false);
    setIsClosedByUser(false);
    setDockState('minimized');
    router.push('/search?tab=companies');
  };

  const closeDock = () => {
    setIsClosedByUser(true);
    setIsForcedOpen(false);
    setDockState('hidden');
    track('compare_popover_closed', { comparison_count: count });
  };

  const minimizeDock = () => {
    setIsForcedOpen(false);
    setDockState('minimized');
    track('compare_popover_minimized', { comparison_count: count });
  };

  const handleOpenDock = () => {
    track('compare_floating_clicked', { comparison_count: count });
    setIsClosedByUser(false);
    openComparisonDock();
  };

  if (route === '/compare') {
    return null;
  }

  return (
    <>
      {!isMobileExperience && !isClosedByUser && !productDockActive && surface === 'none' && !isModalOpen ? (
        <AnimatePresence>
          {dockState === 'minimized' ? (
          <div 
            className={cn("fixed z-[50]", WIDGET_POSITION_CLASSES.comparison)}
            style={{ zIndex: getFloatingWidgetZIndex('comparison') }}
          >
            <motion.aside
              key="comparison-dock-minimized"
              initial={{ y: 32, opacity: 0, scale: 0.96 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 32, opacity: 0, scale: 0.96 }}
              transition={{ type: 'spring', damping: 28, stiffness: 340 }}
              aria-label="Comparação minimizada"
            >
            {/* Unified Floating Action Button (FAB) matching the AI Balloon */}
            <button
              type="button"
              onClick={handleOpenDock}
              aria-label={`Comparar: ${count} de ${maxComparison} itens selecionados`}
              className="group pointer-events-auto relative flex h-16 w-16 items-center justify-center rounded-full border border-blue-200/80 bg-white shadow-xl shadow-blue-500/20 ring-4 ring-blue-500/15 transition-transform duration-200 hover:scale-105 active:scale-95 focus-visible:outline-none dark:bg-slate-900 dark:border-slate-800"
            >
              <span className="absolute -top-1.5 -right-1.5 z-10 flex h-6 min-w-[24px] items-center justify-center rounded-full bg-blue-600 px-1.5 text-[11px] font-black text-white shadow-md ring-2 ring-white dark:ring-slate-900" aria-hidden="true">
                {count}
              </span>
              <div className="flex h-10 w-10 items-center justify-center rounded-full text-blue-600">
                <Maximize2 className="h-6 w-6 stroke-[2.5]" aria-hidden="true" />
              </div>
            </button>
            </motion.aside>
          </div>
        ) : (
          <div
            className={cn(
              "pointer-events-none fixed z-[9050] w-auto mx-auto max-w-[380px] left-4 right-4 md:w-[calc(100vw-64px)] md:max-w-[1120px] md:left-1/2 md:-translate-x-1/2 md:bottom-6",
              "bottom-[calc(var(--mobile-nav-height,_4rem)_+_env(safe-area-inset-bottom)_+_96px)]"
            )}
          >
            <motion.aside
              key="comparison-dock-expanded"
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              aria-label="Empresas selecionadas para comparação"
            >
            <section className="pointer-events-auto flex max-h-[60vh] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-2xl shadow-slate-950/50 md:hidden">
              <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold tracking-tight text-white">
                    Comparação transparente
                  </p>
                  <p className="mt-0.5 text-[11px] leading-4 text-slate-400">
                    Compare lado a lado com os mesmos critérios para todas.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={minimizeDock}
                    aria-label="Minimizar comparação"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-slate-950 text-slate-400 shadow-sm hover:bg-slate-900 hover:text-slate-200 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={closeDock}
                    aria-label="Fechar comparação"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-slate-950 text-slate-400 shadow-sm hover:bg-red-950/40 hover:text-red-400 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="min-h-0 overflow-y-auto overscroll-contain px-3 py-2.5">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-slate-200">
                    Empresas selecionadas ({count}/{maxComparison})
                  </p>
                  {count > 0 ? (
                    <button
                      type="button"
                      onClick={clearComparison}
                      className="text-[11px] font-medium text-slate-400 hover:text-red-400"
                    >
                      Limpar
                    </button>
                  ) : null}
                </div>

                {count > 0 ? (
                  <div className="mt-2.5 max-h-[24vh] space-y-2 overflow-y-auto overscroll-contain pr-0.5">
                    {comparisonList.map((company) => (
                      <CompactCompanyRow
                        key={company.id}
                        company={company}
                        onRemove={removeFromComparison}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 rounded-xl border border-dashed border-slate-800 bg-slate-900/20 px-3 py-4 text-center text-xs leading-5 text-slate-400">
                    Adicione empresas para comparar lado a lado.
                  </p>
                )}

                <div className="mt-3 grid gap-2 min-[380px]:grid-cols-2">
                  {canAddMore ? (
                    <button
                      type="button"
                      onClick={handleAddCompany}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs font-semibold text-slate-300 hover:border-slate-700 hover:bg-slate-900"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Adicionar empresa
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={handleDetailsClick}
                    disabled={count === 0}
                    className={cn(
                      'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors disabled:cursor-not-allowed',
                      count > 0
                        ? 'border-slate-300 bg-white text-slate-950 hover:border-slate-400 hover:bg-slate-50'
                        : 'border-slate-800 bg-slate-800 text-slate-500',
                      !canAddMore && 'min-[380px]:col-span-2'
                    )}
                  >
                    <List className="h-3.5 w-3.5" aria-hidden="true" />
                    Ver detalhes
                  </button>
                  <button
                    type="button"
                    onClick={handleComparisonPageClick}
                    disabled={count < 2}
                    aria-label="Ver comparação completa"
                    className={cn(
                      'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors disabled:cursor-not-allowed',
                      count >= 2
                        ? 'bg-amber-500 text-slate-950 hover:bg-amber-600'
                        : 'bg-slate-800 text-slate-500',
                      !canAddMore && 'min-[380px]:col-span-2'
                    )}
                  >
                    Comparar {count} {companyLabel}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-3 flex items-center gap-1.5 border-t border-slate-800 pt-3 text-[11px] text-slate-400">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
                  Patrocínios não alteram sua comparação.
                </div>
              </div>
            </section>

            <section className="pointer-events-auto hidden overflow-hidden rounded-lg border border-slate-800 bg-slate-950 shadow-[0_12px_36px_rgba(15,23,42,0.4)] md:block">
              <div className="relative border-b border-slate-800 px-4 py-4 pr-20 md:px-5 md:pr-24">
                <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start">
                  <div className="min-w-0">
                    <p className="text-base font-semibold tracking-tight text-white">
                      Comparação transparente
                    </p>
                    <p className="mt-1 max-w-[220px] text-xs leading-5 text-slate-400">
                      Compare lado a lado com os mesmos critérios para todas.
                    </p>
                  </div>

                  <div
                    className="flex min-w-0 snap-x gap-2 overflow-x-auto pb-1 [scrollbar-width:thin] [scrollbar-color:#475569_transparent]"
                    aria-label="Lista de empresas selecionadas"
                  >
                    {comparisonList.map((company) => (
                      <div key={company.id} className="snap-start">
                        <CompanyChip company={company} onRemove={removeFromComparison} />
                      </div>
                    ))}

                    {canAddMore ? (
                      <button
                        type="button"
                        onClick={handleAddCompany}
                        className="flex h-16 min-w-[148px] snap-start items-center justify-center gap-2 rounded-md border border-dashed border-slate-800 bg-slate-900/40 px-4 text-sm font-semibold text-blue-400 transition-colors hover:border-slate-700 hover:bg-slate-900/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Adicionar empresa
                      </button>
                    ) : null}
                  </div>

                  <div className="absolute right-3 top-3 flex items-center gap-1 md:right-4 md:top-4">
                    <button
                      type="button"
                      onClick={minimizeDock}
                      aria-label="Minimizar comparação"
                      title="Minimizar comparação"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-900 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={closeDock}
                      aria-label="Fechar comparação"
                      title="Fechar comparação"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-900 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 px-4 py-4 md:px-5 lg:flex-row lg:items-center lg:justify-between">
                <span
                  className="inline-flex w-fit rounded-md bg-blue-950/40 border border-blue-900/30 px-2.5 py-1 text-[11px] font-semibold text-blue-400"
                  aria-live="polite"
                >
                  {count} de {maxComparison}{' '}
                  {count === 1 ? 'empresa selecionada' : 'empresas selecionadas'}
                </span>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
                  <Button
                    variant="ghost"
                    onClick={clearComparison}
                    className="h-10 rounded-md px-3 text-xs font-medium text-slate-400 hover:bg-slate-900 hover:text-slate-200"
                  >
                    <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
                    Limpar
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleDetailsClick}
                    className="h-10 rounded-md border-slate-300 bg-white px-4 text-sm font-bold text-slate-950 shadow-sm hover:border-slate-400 hover:bg-slate-50 hover:text-slate-950"
                  >
                    <List className="mr-2 h-4 w-4" aria-hidden="true" />
                    Ver detalhes
                  </Button>
                  {canAddMore ? (
                    <Button
                      variant="outline"
                      onClick={handleAddCompany}
                      className="h-10 rounded-md border-slate-800 px-4 text-sm font-semibold text-slate-300 hover:border-slate-700 hover:bg-slate-900 hover:text-white sm:hidden"
                    >
                      <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                      Adicionar
                    </Button>
                  ) : null}
                  <Button
                    onClick={handleComparisonPageClick}
                    className={cn(
                      'h-10 rounded-md bg-amber-500 px-5 text-sm font-bold text-slate-950 shadow-[0_10px_24px_rgba(245,158,11,0.18)] hover:bg-amber-600'
                    )}
                  >
                    Comparar {count} {companyLabel}
                    <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>

              <div className="grid gap-3 border-t border-slate-800 bg-slate-900/40 px-4 py-3 md:px-5 lg:grid-cols-[1fr_minmax(360px,560px)] lg:items-center">
                <div className="hidden items-center gap-6 lg:flex">
                  <span className="inline-flex items-center gap-2 whitespace-nowrap text-xs font-medium text-slate-400">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                    Dados verificados
                  </span>
                  <span className="h-5 w-px bg-slate-800" aria-hidden="true" />
                  <span className="inline-flex items-center gap-2 whitespace-nowrap text-xs font-medium text-slate-400">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                    Sem viés comercial
                  </span>
                  <span className="h-5 w-px bg-slate-800" aria-hidden="true" />
                  <span className="inline-flex items-center gap-2 whitespace-nowrap text-xs font-medium text-slate-400">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                    Comparação justa e imparcial
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-medium text-slate-400 lg:hidden">
                  <ShieldCheck className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                  Patrocínios não alteram sua comparação.
                </div>
                <ComparisonSponsoredRecommendation
                  excludedCompanyIds={comparisonList.map((company) => company.id)}
                />
              </div>
            </section>
            </motion.aside>
          </div>
          )}
        </AnimatePresence>
      ) : null}

      <CompanyComparisonModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setIsClosedByUser(true);
          setDockState('hidden');
        }}
        onMinimize={() => {
          setIsModalOpen(false);
          setIsClosedByUser(false);
          setDockState('minimized');
        }}
        companies={comparisonList}
        onRemoveCompany={removeFromComparison}
        onClearAll={clearComparison}
      />
    </>
  );
}
