'use client';

import React, { useCallback, useEffect, useState, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowLeft, Loader2, Plus, X } from 'lucide-react';
import { companyMarketplaceProposalsApi, type MarketplaceProposal } from '@/lib/api';
import { useCompanyContext } from '@/context/CompanyContext';
import { cn } from '@/lib/utils';
import {
  matchesGroupedFilter,
  type ProposalGroupedFilter,
  type ProposalStudioTabId,
} from '@/lib/proposals/domain';
import { LeadDetailsDrawer } from './proposals/LeadDetailsDrawer';
import { ProposalWizardEditor } from './proposals/ProposalWizardEditor';
import { ProposalSuccessScreen } from './proposals/ProposalSuccessScreen';
import { ProposalListPane } from './proposals/ProposalListPane';
import { ProposalDetailsPane } from './proposals/ProposalDetailsPane';
import { SelectEligibleLeadDialog } from './proposals/SelectEligibleLeadDialog';
import { ProposalReadonlyPreview } from './proposals/ProposalReadonlyPreview';
import { ProposalSettingsStudio } from './proposals/ProposalSettingsStudio';

type Distribution = {
  id: number;
  status: string;
  assigned_at?: string;
  lead: MarketplaceProposal['lead'];
};

const PROPOSAL_PANES: ProposalStudioTabId[] = [
  'resumo',
  'itens',
  'formulario',
  'template_pdf',
  'digital',
  'comercial',
  'docs',
  'historico',
];

function parsePane(value?: string | null): ProposalStudioTabId {
  return PROPOSAL_PANES.includes(value as ProposalStudioTabId)
    ? (value as ProposalStudioTabId)
    : 'resumo';
}

// Atualiza parâmetros da URL sem recarregar (preserva aba/proposta em refresh e links).
function updateUrlParams(updates: Record<string, string | null>) {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  Object.entries(updates).forEach(([key, value]) => {
    if (value === null) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  });
  window.history.replaceState(window.history.state, '', url.toString());
}

interface CompanyMarketplaceProposalsWorkspaceProps {
  companyId?: string | number;
}

export function CompanyMarketplaceProposalsWorkspace({
  companyId: propCompanyId,
}: CompanyMarketplaceProposalsWorkspaceProps = {}) {
  const searchParams = useSearchParams();
  const urlProposalId = searchParams?.get('id');

  const { activeCompany, isLoading: companyLoading } = useCompanyContext();
  const effectiveCompanyId = propCompanyId || activeCompany?.id;

  const [proposals, setProposals] = useState<MarketplaceProposal[]>([]);
  const [distributions, setDistributions] = useState<Distribution[]>([]);

  // Selection & Deep Link
  const [selectedProposal, setSelectedProposal] = useState<MarketplaceProposal | null>(null);
  const [notFoundProposalId, setNotFoundProposalId] = useState<string | null>(null);

  // Wizard & Success
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [wizardMode, setWizardMode] = useState<'native' | 'pdf'>('native');
  const [publishedSuccessProposal, setPublishedSuccessProposal] =
    useState<MarketplaceProposal | null>(null);

  const tabParam = searchParams?.get('tab');

  // Workspace Navigation Tab (Minhas propostas | Modelos e configurações)
  const [activeWorkspaceTab, setActiveWorkspaceTabState] = useState<'proposals' | 'settings'>(
    tabParam === 'settings' ? 'settings' : 'proposals'
  );
  const setActiveWorkspaceTab = (tab: 'proposals' | 'settings') => {
    setActiveWorkspaceTabState(tab);
    updateUrlParams({ tab: tab === 'settings' ? 'settings' : null });
  };

  // Aba interna do painel de detalhes (persistida em ?pane=)
  const [initialPane, setInitialPane] = useState<ProposalStudioTabId>(() =>
    parsePane(searchParams?.get('pane'))
  );

  // Dialogs & Drawers
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [leadDetailTarget, setLeadDetailTarget] = useState<{
    distribution: Distribution | null;
    proposal: MarketplaceProposal | null;
  } | null>(null);

  // Mobile navigation stage (1 view per screen on mobile/PWA)
  const [mobileView, setMobileView] = useState<'list' | 'details'>('list');

  // Loading & Action states
  const [loading, setLoading] = useState(true);
  const [isCreatingLeadProposal, setIsCreatingLeadProposal] = useState(false);
  const [isCreatingVersion, setIsCreatingVersion] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filtering & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [groupedFilter, setGroupedFilter] = useState<ProposalGroupedFilter>('all');

  // Carregamento de dados com resolução estrita de deep link
  const load = useCallback(async () => {
    if (!effectiveCompanyId) return;
    setLoading(true);
    setError(null);
    try {
      const [proposalResponse, distributionResponse] = await Promise.all([
        companyMarketplaceProposalsApi.list(effectiveCompanyId),
        companyMarketplaceProposalsApi.distributions(effectiveCompanyId),
      ]);
      const fetchedProposals = proposalResponse.proposals || [];
      setProposals(fetchedProposals);
      setDistributions(distributionResponse.distributions || []);

      // Resolução segura de deep-link por ID
      if (urlProposalId) {
        const found = fetchedProposals.find(
          (p) => String(p.id) === urlProposalId || p.reference === urlProposalId
        );
        if (found) {
          setSelectedProposal(found);
          setNotFoundProposalId(null);
          // Deep link também abre o detalhe no mobile/PWA
          setMobileView('details');
        } else {
          // Tentar consulta individual para verificar se o ID existe
          try {
            const single = await companyMarketplaceProposalsApi.get(
              urlProposalId,
              effectiveCompanyId
            );
            if (single?.proposal) {
              setSelectedProposal(single.proposal);
              setNotFoundProposalId(null);
              setMobileView('details');
              setProposals((cur) => [
                single.proposal,
                ...cur.filter((p) => p.id !== single.proposal.id),
              ]);
            } else {
              setNotFoundProposalId(urlProposalId);
              setSelectedProposal(null);
            }
          } catch {
            // Falha ao encontrar: alertar explicitamente 404/403 sem selecionar outra proposta silenciosamente
            setNotFoundProposalId(urlProposalId);
            setSelectedProposal(null);
          }
        }
      } else if (
        typeof window !== 'undefined' &&
        window.innerWidth >= 1024 &&
        fetchedProposals.length > 0
      ) {
        setSelectedProposal(fetchedProposals[0]);
      }
    } catch {
      setError('Não foi possível carregar as propostas da sua empresa.');
    } finally {
      setLoading(false);
    }
  }, [effectiveCompanyId, urlProposalId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Limpar seleção ao trocar de empresa
  useEffect(() => {
    setSelectedProposal(null);
    setNotFoundProposalId(null);
    setMobileView('list');
  }, [effectiveCompanyId]);

  // Contadores por filtro agrupado (cobre 100% dos status de domínio)
  const counts = useMemo(() => {
    return {
      all: proposals.length,
      draft: proposals.filter((p) => matchesGroupedFilter(p.status, 'draft')).length,
      sent_or_review: proposals.filter((p) => matchesGroupedFilter(p.status, 'sent_or_review'))
        .length,
      negotiating: proposals.filter((p) => matchesGroupedFilter(p.status, 'negotiating')).length,
      accepted: proposals.filter((p) => matchesGroupedFilter(p.status, 'accepted')).length,
      closed: proposals.filter((p) => matchesGroupedFilter(p.status, 'closed')).length,
    };
  }, [proposals]);

  // Filtragem da lista
  const filteredProposals = useMemo(() => {
    return proposals.filter((proposal) => {
      // Filtro de status agrupado
      if (!matchesGroupedFilter(proposal.status, groupedFilter)) {
        return false;
      }

      // Filtro de busca textual
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesRef = proposal.reference?.toLowerCase().includes(q);
        const matchesLeadName = proposal.lead?.name?.toLowerCase().includes(q);
        const matchesLeadEmail = proposal.lead?.email?.toLowerCase().includes(q);
        const matchesCity = proposal.lead?.city?.toLowerCase().includes(q);
        const matchesState = proposal.lead?.state?.toLowerCase().includes(q);
        const matchesTitle = proposal.version?.title?.toLowerCase().includes(q);

        if (
          !matchesRef &&
          !matchesLeadName &&
          !matchesLeadEmail &&
          !matchesCity &&
          !matchesState &&
          !matchesTitle
        ) {
          return false;
        }
      }

      return true;
    });
  }, [proposals, groupedFilter, searchQuery]);

  // Selecionar proposta (atualiza URL e central de visualização)
  const handleSelectProposal = (proposal: MarketplaceProposal) => {
    if (proposal.id !== selectedProposal?.id) {
      setInitialPane('resumo');
      updateUrlParams({ id: String(proposal.id), pane: null });
    } else {
      updateUrlParams({ id: String(proposal.id) });
    }
    setSelectedProposal(proposal);
    setNotFoundProposalId(null);
    setMobileView('details');
  };

  const handlePaneChange = (pane: ProposalStudioTabId) => {
    setInitialPane(pane);
    updateUrlParams({ pane: pane === 'resumo' ? null : pane });
  };

  // Criação explícita de proposta a partir de distribuição confirmada
  const handleCreateProposal = async (distributionId: number, mode: 'native' | 'pdf' = 'native') => {
    if (!effectiveCompanyId) return;
    setIsCreatingLeadProposal(true);
    setError(null);
    try {
      const response = await companyMarketplaceProposalsApi.create(
        distributionId,
        effectiveCompanyId
      );
      setProposals((current) => [
        response.proposal,
        ...current.filter((item) => item.id !== response.proposal.id),
      ]);
      setSelectedProposal(response.proposal);
      setWizardMode(mode);
      setIsWizardOpen(true);
      setPublishedSuccessProposal(null);
      updateUrlParams({ id: String(response.proposal.id), pane: null });
    } catch {
      const message = 'Não foi possível criar a proposta para a oportunidade selecionada.';
      setError(message);
      throw new Error(message);
    } finally {
      setIsCreatingLeadProposal(false);
    }
  };

  // Criação de nova versão real via POST /proposals/:id/new_version
  const handleCreateNewVersion = async (proposal: MarketplaceProposal) => {
    if (!effectiveCompanyId) return;
    setIsCreatingVersion(true);
    setError(null);
    try {
      const response = await companyMarketplaceProposalsApi.newVersion(
        proposal.id,
        effectiveCompanyId
      );
      const updated = response.proposal;
      setProposals((cur) => cur.map((p) => (p.id === updated.id ? updated : p)));
      setSelectedProposal(updated);
      // Abre o editor imediatamente no novo rascunho de versão
      setWizardMode('native');
      setIsWizardOpen(true);
      setPublishedSuccessProposal(null);
    } catch {
      setError('Não foi possível gerar a nova versão para esta proposta.');
    } finally {
      setIsCreatingVersion(false);
    }
  };

  // Visualizar proposta (somente leitura / PDF e Digital)
  const handleViewProposal = (prop: MarketplaceProposal) => {
    setSelectedProposal(prop);
    setIsPreviewModalOpen(true);
  };

  // Abrir wizard de edição
  const handleOpenEditor = (prop: MarketplaceProposal) => {
    setSelectedProposal(prop);
    setWizardMode('native');
    setIsWizardOpen(true);
    setPublishedSuccessProposal(null);
  };

  // Fechar wizard
  const handleBackFromWizard = () => {
    setIsWizardOpen(false);
    setPublishedSuccessProposal(null);
    void load();
  };

  // Distribuições elegíveis que ainda não possuem proposta
  const eligibleDistributionsCount = distributions.filter(
    (d) => ['sent', 'viewed', 'accepted'].includes(d.status) && !proposals.some((p) => p.lead_distribution_id === d.id)
  ).length;

  // Telas de carregamento e estado vazio de empresa
  if (companyLoading || loading) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        <p className="mt-3 text-xs font-semibold text-slate-500">
          Carregando propostas empresariais...
        </p>
      </div>
    );
  }

  if (!effectiveCompanyId) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm font-semibold text-amber-800">
        Selecione uma empresa para gerenciar propostas e oportunidades.
      </div>
    );
  }

  // Se a tela de sucesso após publicação estiver ativa
  if (publishedSuccessProposal) {
    return (
      <ProposalSuccessScreen
        proposal={publishedSuccessProposal}
        onBackToList={handleBackFromWizard}
        onViewProposal={() => {
          setPublishedSuccessProposal(null);
          setIsWizardOpen(false);
          setIsPreviewModalOpen(true);
        }}
      />
    );
  }

  // Se o Wizard de edição estiver ativo
  if (isWizardOpen && selectedProposal) {
    return (
      <div className="h-full w-full overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-sm">
        <ProposalWizardEditor
          key={selectedProposal.id}
          proposal={selectedProposal}
          companyId={effectiveCompanyId}
          initialMode={wizardMode}
          onSaved={(updated) => {
            setProposals((cur) => cur.map((p) => (p.id === updated.id ? updated : p)));
            setSelectedProposal(updated);
          }}
          onBack={handleBackFromWizard}
          onPublishedSuccess={(pub) => {
            setProposals((cur) => cur.map((p) => (p.id === pub.id ? pub : p)));
            setSelectedProposal(pub);
            setIsWizardOpen(false);
            setPublishedSuccessProposal(pub);
          }}
          onOpenLeadDetails={() => {
            setLeadDetailTarget({
              proposal: selectedProposal,
              distribution: null,
            });
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col h-full w-full">
      {/* Workspace Header Bar */}
      <header className={cn("mb-[var(--dashboard-section-gap,8px)] flex min-w-0 flex-wrap items-center justify-between gap-2 shrink-0", activeWorkspaceTab === "proposals" && mobileView === "details" && "hidden lg:flex")}>
        <div className="flex min-w-0 w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
          <div className="min-w-0">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
              Portal da empresa
            </span>
            <h1 className="mt-0.5 text-[22px] font-semibold tracking-tight text-[hsl(var(--dashboard-ink))]">
              Propostas para clientes
            </h1>
          </div>

          {/* Top-Level Tabs (C.1: Minhas propostas | Modelos e configurações) */}
          <div
            role="tablist"
            aria-label="Área de propostas"
            className="grid min-w-0 max-w-full w-full grid-cols-2 gap-1 rounded-lg bg-[hsl(var(--dashboard-surface))] p-0.5 border border-[hsl(var(--dashboard-border))] sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeWorkspaceTab === 'proposals'}
              onClick={() => setActiveWorkspaceTab('proposals')}
              className={cn(
                'min-w-0 min-h-[48px] rounded-lg px-2 py-1 text-xs font-semibold leading-4 break-words transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                activeWorkspaceTab === 'proposals'
                  ? 'bg-[hsl(var(--dashboard-panel))] text-[hsl(var(--dashboard-accent))] shadow-xs'
                  : 'text-[hsl(var(--dashboard-muted))] hover:text-[hsl(var(--dashboard-ink))]'
              )}
            >
              Minhas propostas
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeWorkspaceTab === 'settings'}
              onClick={() => setActiveWorkspaceTab('settings')}
              className={cn(
                'min-w-0 min-h-[48px] rounded-lg px-2 py-1 text-xs font-semibold leading-4 break-words transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                activeWorkspaceTab === 'settings'
                  ? 'bg-[hsl(var(--dashboard-panel))] text-[hsl(var(--dashboard-accent))] shadow-xs'
                  : 'text-[hsl(var(--dashboard-muted))] hover:text-[hsl(var(--dashboard-ink))]'
              )}
            >
              Modelos e configurações
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeWorkspaceTab === 'proposals' && eligibleDistributionsCount > 0 && (
            <button
              type="button"
              onClick={() => setIsCreateDialogOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white shadow-sm hover:bg-blue-700 transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>Nova proposta</span>
            </button>
          )}
        </div>
      </header>

      {/* Alerta de Deep Link Não Encontrado (G-04) */}
      {notFoundProposalId && (
        <div className="mb-2.5 flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 shadow-xs shrink-0">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              A proposta com identificador <strong>{notFoundProposalId}</strong> não foi encontrada
              ou sua empresa não possui permissão para acessá-la.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setNotFoundProposalId(null);
              updateUrlParams({ id: null, pane: null });
            }}
            className="rounded-lg bg-amber-200/80 px-2.5 py-1 text-xs font-bold text-amber-900 hover:bg-amber-300 transition-colors"
          >
            Limpar filtro
          </button>
        </div>
      )}

      {/* Alerta de Erro Geral */}
      {error && (
        <div className="mb-2.5 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800 shrink-0">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Fechar alerta"
            className="text-rose-500 hover:text-rose-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* ============================================================== */}
      {/* ABA 1: MODELOS E CONFIGURAÇÕES                                 */}
      {/* ============================================================== */}
      {activeWorkspaceTab === 'settings' && (
        <div className="flex-1 min-h-0 w-full overflow-hidden">
          <ProposalSettingsStudio onClose={() => setActiveWorkspaceTab('proposals')} />
        </div>
      )}

      {/* ============================================================== */}
      {/* ABA 2: MINHAS PROPOSTAS (DESKTOP >= 1024px - 2 REGIÕES SEM CHAT) */}
      {/* ============================================================== */}
      {activeWorkspaceTab === 'proposals' && (
        <>
          <div className="hidden lg:flex flex-1 gap-3.5 overflow-hidden min-h-0 w-full">
            {/* Coluna 1: Lista e Filtros */}
            <div className="w-[280px] xl:w-[320px] shrink-0 h-full">
              <ProposalListPane
                proposals={filteredProposals}
                selectedProposalId={selectedProposal?.id || null}
                onSelectProposal={handleSelectProposal}
                groupedFilter={groupedFilter}
                onFilterChange={setGroupedFilter}
                counts={counts}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onOpenCreateDialog={() => setIsCreateDialogOpen(true)}
                hasEligibleDistributions={eligibleDistributionsCount > 0}
              />
            </div>

            {/* Coluna 2: Detalhes da Proposta (Ampla, Sem Chat Fixo) */}
            <div className="flex-1 min-w-0 h-full">
              <ProposalDetailsPane
                key={selectedProposal?.id ?? 'empty'}
                proposal={selectedProposal}
                companyId={effectiveCompanyId}
                initialTab={initialPane}
                onTabChange={handlePaneChange}
                onOpenEditor={handleOpenEditor}
                onViewProposalModal={handleViewProposal}
                onCreateNewVersion={handleCreateNewVersion}
                onProposalUpdated={(updated) => {
                  setProposals((cur) => cur.map((p) => (p.id === updated.id ? updated : p)));
                  setSelectedProposal(updated);
                }}
                isCreatingVersion={isCreatingVersion}
              />
            </div>
          </div>

          {/* ============================================================== */}
          {/* MOBILE / PWA PROGRESSIVE LAYOUT (< 1024px)                     */}
          {/* ============================================================== */}
          <div className="lg:hidden flex-1 flex flex-col min-h-0 w-full">
            {/* Barra de Navegação Progressiva */}
            {mobileView !== 'list' && (
              <div className="flex min-w-0 shrink-0 items-center gap-2 border-b border-border bg-background px-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileView('list');
                    updateUrlParams({ id: null, pane: null });
                  }}
                  aria-label="Voltar para lista de propostas" className="inline-flex min-h-12 min-w-12 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-primary focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Propostas</span>
                </button>
              </div>
            )}

            {/* View 1: Lista */}
            {mobileView === 'list' && (
              <div className="flex-1 min-h-0">
                <ProposalListPane
                  proposals={filteredProposals}
                  selectedProposalId={selectedProposal?.id || null}
                  onSelectProposal={handleSelectProposal}
                  groupedFilter={groupedFilter}
                  onFilterChange={setGroupedFilter}
                  counts={counts}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  onOpenCreateDialog={() => setIsCreateDialogOpen(true)}
                  hasEligibleDistributions={eligibleDistributionsCount > 0}
                />
              </div>
            )}

            {/* View 2: Detalhes da Proposta */}
            {mobileView === 'details' && selectedProposal && (
              <div className="flex-1 min-h-0">
                <ProposalDetailsPane
                  key={selectedProposal.id}
                  proposal={selectedProposal}
                  companyId={effectiveCompanyId}
                  initialTab={initialPane}
                  onTabChange={handlePaneChange}
                  onOpenEditor={handleOpenEditor}
                  onViewProposalModal={handleViewProposal}
                  onCreateNewVersion={handleCreateNewVersion}
                  onProposalUpdated={(updated) => {
                    setProposals((cur) => cur.map((p) => (p.id === updated.id ? updated : p)));
                    setSelectedProposal(updated);
                  }}
                  isCreatingVersion={isCreatingVersion}
                />
              </div>
            )}
          </div>
        </>
      )}

      {/* Modal de Criação Explícita de Proposta (G-05) */}
      <SelectEligibleLeadDialog
        isOpen={isCreateDialogOpen}
        onClose={() => setIsCreateDialogOpen(false)}
        distributions={distributions}
        existingProposals={proposals}
        onConfirm={handleCreateProposal}
        isCreating={isCreatingLeadProposal}
      />

      {/* Drawer de Detalhes do Lead */}
      <LeadDetailsDrawer
        isOpen={!!leadDetailTarget}
        onClose={() => setLeadDetailTarget(null)}
        distribution={leadDetailTarget?.distribution || null}
        proposal={leadDetailTarget?.proposal || null}
        onOpenProposal={({ proposal: p, distributionId }) => {
          if (p) handleOpenEditor(p);
          else if (distributionId) void handleCreateProposal(distributionId).catch(() => undefined);
        }}
      />

      {/* Modal de Pré-visualização Somente Leitura (PDF / Digital) */}
      <ProposalReadonlyPreview
        isOpen={isPreviewModalOpen}
        proposal={selectedProposal}
        companyId={effectiveCompanyId}
        onClose={() => setIsPreviewModalOpen(false)}
      />
    </div>
  );
}
