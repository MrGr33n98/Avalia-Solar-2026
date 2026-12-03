'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { AddUserSolutionModal } from '@/components/profile/AddUserSolutionModal';
import type { UserSolution } from '@/components/profile/UserSolutionChip';
import { useDashboardContext } from '@/app/review-dashboard/DashboardLayoutClient';
import { cn } from '@/lib/utils';
import { SolutionIdentityAvatar } from './SolutionIdentityAvatar';
import { SolutionMetricStrip } from './SolutionMetricStrip';
import { BrandsWorkspace } from '@/components/review-dashboard/brands/BrandsWorkspace';
import { ExperienceWorkspace } from '@/components/review-dashboard/experience/ExperienceWorkspace';

const CATEGORY_TABS = [
  { id: 'all', label: 'Todas' },
  { id: 'solar', label: 'Energia Solar' },
  { id: 'battery', label: 'Baterias e Storage' },
  { id: 'mobility', label: 'Mobilidade Elétrica' },
] as const;

type TabId = (typeof CATEGORY_TABS)[number]['id'];

const TYPE_LABELS: Record<UserSolution['type'], string> = {
  company: 'Empresa',
  product: 'Equipamento',
  service: 'Serviço',
  technology: 'Tecnologia',
};

const SUPPORTED_CATEGORIES = [
  'Energia Solar Fotovoltaica (Módulos, Inversores, Estruturas)',
  'Armazenamento de Energia (Baterias, BMS, Nobreaks)',
  'Mobilidade Elétrica (Carregadores EV, Wallboxes)',
  'Eficiência Energética e Monitoramento Inteligente',
];

function formatAddedDate(value?: string): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export interface SolutionsWorkspaceProps {
  initialHubTab?: 'solutions' | 'brands' | 'experience';
}

export function SolutionsWorkspace({ initialHubTab = 'solutions' }: SolutionsWorkspaceProps) {
  let urlTab: string | null = null;
  try {
    const searchParams = useSearchParams();
    urlTab = searchParams ? searchParams.get('tab') : null;
  } catch {
    urlTab = null;
  }

  const [hubTab, setHubTab] = useState<'solutions' | 'brands' | 'experience'>(() => {
    if (urlTab === 'experience') return 'experience';
    if (urlTab === 'brands') return 'brands';
    if (urlTab === 'solutions') return 'solutions';
    return initialHubTab;
  });

  const handleHubTabChange = (newTab: 'solutions' | 'brands' | 'experience') => {
    setHubTab(newTab);
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        if (newTab === 'brands' || newTab === 'experience') {
          url.searchParams.set('tab', newTab);
        } else {
          url.searchParams.delete('tab');
        }
        window.history.replaceState({}, '', url.toString());
      } catch {
        // window.location indisponível em alguns runners
      }
    }
  };

  const {
    solutions,
    solutionsLoading,
    solutionsError,
    addSolution,
    removeSolution,
    removingSolutionId,
    onRefresh,
  } = useDashboardContext();

  const [activeTab, setActiveTab] = useState<TabId>('all');
  const [modalOpen, setModalOpen] = useState(false);

  const metrics = useMemo(() => {
    const verified = solutions.filter((item) => item.verified === true).length;
    const selfDeclared = solutions.length - verified;
    const categories = new Set(
      solutions.map((item) => item.category?.trim()).filter(Boolean)
    ).size;

    return {
      total: solutions.length,
      verified,
      selfDeclared,
      categories,
    };
  }, [solutions]);

  const filtered = useMemo(() => {
    if (activeTab === 'all') return solutions;
    const term =
      activeTab === 'solar' ? 'solar' : activeTab === 'battery' ? 'bateria' : 'mobilidade';
    return solutions.filter((item) => item.category?.toLowerCase().includes(term));
  }, [activeTab, solutions]);

  const metricsUnavailable = Boolean(solutionsError) && solutions.length === 0;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 pb-8 text-foreground sm:space-y-5">
      <AddUserSolutionModal open={modalOpen} onOpenChange={setModalOpen} onAdd={addSolution} />

      <header className="border-l-[3px] border-primary bg-card px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-muted-foreground">
              Central do avaliador
            </p>
            <h1 className="mt-1.5 text-[22px] font-semibold leading-[1.2] tracking-tight text-foreground sm:text-2xl">
              {hubTab === 'brands'
                ? 'Marcas com que trabalho'
                : hubTab === 'experience'
                  ? 'Minha experiência e projetos'
                  : 'Soluções que uso'}
            </h1>
            <p className="mt-1.5 max-w-2xl text-xs leading-5 text-muted-foreground sm:text-sm">
              {hubTab === 'brands'
                ? 'Indique os fabricantes de equipamentos solares com quem você atua em projetos, instalações ou uso pessoal.'
                : hubTab === 'experience'
                  ? 'Comprove sua atuação prática, instalações realizadas e equipamentos operados no setor solar.'
                  : 'Registre equipamentos, marcas e serviços de energia sustentável que você realmente utiliza.'}
            </p>
          </div>

          {hubTab === 'solutions' && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-white transition-colors hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:min-h-[36px] sm:text-sm"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Adicionar solução</span>
            </button>
          )}
        </div>
      </header>

      {/* Navegação principal do Hub: Equipamentos e Soluções vs Marcas com que trabalho */}
      <div
        role="tablist"
        aria-label="Seções da Central do avaliador"
        className="flex items-center gap-1 border-b border-border/60 bg-card px-4 sm:px-6"
      >
        <button
          type="button"
          role="tab"
          aria-selected={hubTab === 'solutions'}
          onClick={() => handleHubTabChange('solutions')}
          className={cn(
            'inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-semibold transition-colors sm:text-sm',
            hubTab === 'solutions'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
        >
          <span>Equipamentos e soluções</span>
          {solutions.length > 0 && (
            <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] tabular-nums text-muted-foreground">
              {solutions.length}
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={hubTab === 'brands'}
          onClick={() => handleHubTabChange('brands')}
          className={cn(
            'inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-semibold transition-colors sm:text-sm',
            hubTab === 'brands'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
        >
          <span>Marcas com que trabalho</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={hubTab === 'experience'}
          onClick={() => handleHubTabChange('experience')}
          className={cn(
            'inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-semibold transition-colors sm:text-sm',
            hubTab === 'experience'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
        >
          <span>Minha experiência e projetos</span>
        </button>
      </div>

      {hubTab === 'brands' ? (
        <BrandsWorkspace />
      ) : hubTab === 'experience' ? (
        <ExperienceWorkspace />
      ) : (
        <>
          <SolutionMetricStrip
            total={metrics.total}
            verified={metrics.verified}
            selfDeclared={metrics.selfDeclared}
            categories={metrics.categories}
            loading={solutionsLoading}
            unavailable={metricsUnavailable}
          />

          {solutionsError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 border-l-[3px] border-danger bg-danger/10 px-4 py-3 text-xs text-danger"
            >
              <span className="flex items-center gap-2 font-medium">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{solutionsError}</span>
              </span>
              <button
                type="button"
                onClick={onRefresh}
                className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold underline underline-offset-2 hover:text-danger"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tentar novamente</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-5">
            <section className="min-w-0 space-y-3" aria-label="Lista de soluções cadastradas">
              <div
                role="tablist"
                aria-label="Filtrar soluções por categoria"
                className="flex items-center gap-1 overflow-x-auto border-b border-border/60"
              >
                {CATEGORY_TABS.map((tab) => {
                  const isSelected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        'inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3.5 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring sm:min-h-[36px] sm:text-sm',
                        isSelected
                          ? 'border-primary text-primary'
                          : 'border-transparent text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <span>{tab.label}</span>
                      {tab.id === 'all' && !solutionsLoading && !metricsUnavailable && (
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] tabular-nums text-muted-foreground">
                          {solutions.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {solutionsLoading && solutions.length === 0 ? (
                <div className="space-y-2" role="status" aria-label="Carregando soluções">
                  {[0, 1, 2].map((item) => (
                    <div
                      key={item}
                      className="h-16 animate-pulse rounded-lg border border-border/70 bg-muted"
                    />
                  ))}
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card px-6 py-10 text-center">
                  <p className="text-sm font-semibold text-foreground">
                    {solutions.length === 0
                      ? 'Nenhuma solução cadastrada.'
                      : 'Nenhuma solução encontrada nesta categoria.'}
                  </p>
                  <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
                    {solutions.length === 0
                      ? 'Adicione equipamentos ou serviços que você utiliza de fato.'
                      : 'Selecione outra categoria acima ou cadastre um novo item.'}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setModalOpen(true)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-white transition-colors hover:bg-primary/90 sm:min-h-[36px]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Adicionar primeira solução</span>
                    </button>
                    {activeTab !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('all')}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-border bg-card px-4 text-xs font-semibold text-foreground transition-colors hover:bg-primary/10 sm:min-h-[36px]"
                      >
                        Ver todas
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <ul className="space-y-2">
                  {filtered.map((solution) => {
                    const formattedDate = formatAddedDate(solution.created_at);
                    const typeLabel = TYPE_LABELS[solution.type] || 'Solução';
                    const isVerified = solution.verified === true;
                    const isRemoving = removingSolutionId === solution.id;

                    return (
                      <li
                        key={solution.id}
                        className="flex min-h-[64px] flex-wrap items-center justify-between gap-3 rounded-lg border border-border/70 bg-card px-4 py-3 transition-colors hover:border-primary/30"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <SolutionIdentityAvatar
                            name={solution.name || 'Solução'}
                            logoUrl={solution.logo_url}
                            size="md"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="truncate text-sm font-semibold text-foreground">
                                {solution.name || 'Solução sem nome'}
                              </h2>
                              {solution.category && (
                                <span className="inline-flex items-center rounded border border-border/70 bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                  {solution.category}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {typeLabel}
                              {formattedDate ? ` · Adicionado em ${formattedDate}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span
                            className={cn(
                              'inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-semibold',
                              isVerified
                                ? 'border-success/30 bg-success/10 text-success'
                                : 'border-primary/20 bg-primary/10 text-primary'
                            )}
                          >
                            {isVerified ? 'Verificada' : 'Uso declarado'}
                          </span>

                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm('Remover esta solução?')) {
                                void removeSolution(solution.id);
                              }
                            }}
                            disabled={isRemoving}
                            aria-label={`Remover ${solution.name || 'solução'}`}
                            className="inline-flex min-h-[44px] items-center gap-1 rounded px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-danger/10 hover:text-danger disabled:opacity-50 sm:min-h-[32px]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isRemoving ? 'Removendo...' : 'Remover'}</span>
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <aside className="space-y-4">
              <div className="rounded-lg border border-border/70 border-l-[3px] border-l-primary bg-card p-4">
                <h2 className="text-sm font-semibold text-foreground">
                  Como funciona o registro
                </h2>
                <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                  As soluções cadastradas registram equipamentos, marcas e serviços autodeclarados por
                  você e não concedem selo oficial automaticamente.
                </p>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">
                  O cálculo do Green Score considera exclusivamente avaliações aprovadas, votos úteis
                  recebidos e preenchimento do perfil.
                </p>
              </div>

              <div className="rounded-lg border border-border/70 bg-card p-4">
                <h2 className="text-sm font-semibold text-foreground">Categorias atendidas</h2>
                <ul className="mt-2.5 space-y-1.5 text-xs text-muted-foreground">
                  {SUPPORTED_CATEGORIES.map((category) => (
                    <li
                      key={category}
                      className="flex items-center gap-2 border-b border-muted pb-1.5 last:border-0 last:pb-0"
                    >
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 shrink-0 rounded-[1px] bg-primary"
                      />
                      <span>{category}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
