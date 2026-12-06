'use client';

import { useDashboardCopy } from '@/components/i18n/useDashboardCopy';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  BarChart2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  DollarSign,
  FileText,
  GitCompareArrows,
  Grid,
  Info,
  LayoutGrid,
  Lightbulb,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Table,
  Zap,
  AlertCircle,
  Shield,
  Plus,
} from 'lucide-react';
import { marketplaceProposalsApi, type MarketplaceProposal } from '@/lib/api';
import {
  canDecide,
  formatDate,
  formatMoney,
  getProposalDisplayPrice,
  getProposalLocation,
  getProposalRawTerm,
  isProjectComplete,
  proposalChatUrl,
  formatRelativeDay,
  getProposalSolutionLabel,
  isProposalActive,
  isProposalAwaiting,
  isProposalCompleted,
  isProposalReceived,
  groupProposalsByProject,
  type BuyerProjectGroup,
  projectProfileLabels,
  sortProposals,
  extractPowerKwp,
} from '@/lib/marketplace-proposals';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { CompanyMark, ProposalSummary, StatusBadge } from './proposals/ProposalSummary';
import { ProposalComparison } from './proposals/ProposalComparison';
import { ProposalMeeting } from './proposals/ProposalMeeting';
import { ProposalNegotiation } from './proposals/ProposalNegotiation';
import { ProposalProject } from './proposals/ProposalProject';
import { ProposalConversation } from './proposals/ProposalConversation';
import { ProposalChoose } from './proposals/ProposalChoose';
import { ProposalCompleted } from './proposals/ProposalCompleted';
import { ProposalReview } from './proposals/ProposalReview';
import { ModernProposalStepper, type Screen } from './proposals/ModernProposalStepper';
import {
  JOURNEY_STAGES,
  type ProposalJourneyStageId,
  SCREEN_TO_STAGE,
  getActiveJourneyStage,
} from './proposals/proposal-journey-config';
import {
  classifyProposalError,
  type ClassifiedProposalError,
  proposalStateMessages,
  normalizeProposalTab,
  type ProposalTab,
} from './proposals/proposal-state';
import {
  ProposalStatusSummary,
  type ProposalFilter,
} from './proposals/ProposalStatusSummary';
import { ProposalCompactCard } from './proposals/ProposalCompactCard';
import { ProjectJourneyStepper } from './proposals/ProjectJourneyStepper';
import densityStyles from './proposals/BuyerProposalsDensity.module.css';
import { useVirtualKeyboard } from '@/hooks/useVirtualKeyboard';
import { ProposalFiltersSheet, type SortOption } from './proposals/ProposalFiltersSheet';
import { ProposalRequestModal } from './proposals/ProposalRequestModal';
import { useBuyerProposalsList } from '@/hooks/reviewer/useBuyerProposalsList';
import { useBuyerProposalDetail } from '@/hooks/reviewer/useBuyerProposalDetail';
import { useProposalComparison } from '@/hooks/reviewer/useProposalComparison';

type Filter = ProposalFilter;
type ViewLayout = 'cards' | 'table';

const screens: Screen[] = [
  'summary',
  'complete',
  'meeting',
  'negotiation',
  'project',
  'compare',
  'conversation',
  'choose',
  'completed',
  'review',
];
const screenTitles: Record<Screen, string> = {
  summary: 'Detalhes da proposta',
  complete: 'Proposta completa',
  meeting: 'Agendar reunião',
  negotiation: 'Negociação da proposta',
  project: 'Acompanhamento do projeto',
  compare: 'Comparar propostas',
  conversation: 'Conversa com a empresa',
  choose: 'Escolher proposta',
  completed: 'Projeto concluído',
  review: 'Avaliação e feedback',
};

const filterTabs: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'active', label: 'Em andamento' },
  { id: 'received', label: 'Recebidas' },
  { id: 'completed', label: 'Concluídas' },
];

function activeJourneyStep(proposal: MarketplaceProposal | undefined, screen: Screen) {
  return getActiveJourneyStage(proposal, screen);
}

function CompanyAvatar({ proposal }: { proposal: MarketplaceProposal }) {
  if (proposal.company.logo_url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={proposal.company.logo_url}
        alt={proposal.company.name}
        className="h-full w-full object-contain"
      />
    );
  }
  return <CompanyMark proposal={proposal} />;
}


export function MarketplaceProposalsWorkspace() {
  const { t } = useDashboardCopy();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { isKeyboardOpen } = useVirtualKeyboard();
  const rawProposalParam = params.get('proposal');
  const parsedId = Number(rawProposalParam);
  const selectedId =
    rawProposalParam && Number.isSafeInteger(parsedId) && parsedId > 0 ? parsedId : null;
  const requestedScreen = params.get('view') as Screen;
  const screen = screens.includes(requestedScreen) ? requestedScreen : 'summary';
  // Aba interna na URL (?section=); `view=complete` é alias legado de summary (G-NAV-06/07).
  const activeSection = normalizeProposalTab(params.get('section'));

  const {
    proposals,
    loading,
    refreshing,
    error,
    load,
    updateProposal,
  } = useBuyerProposalsList();

  const {
    detailLoading,
    detailErrorState,
    retryDetail,
  } = useBuyerProposalDetail({
    selectedId,
    rawProposalParam,
    onProposalLoaded: updateProposal,
  });

  const {
    compareIds,
    setCompareIds,
    compareNotice,
    setCompareNotice,
    toggleCompare,
    removeCompareId,
    clearCompare,
  } = useProposalComparison([], proposals);

  // Filtro derivado da URL: voltar/avançar restauram a lista (G-NAV-05).
  const rawTab = params.get('tab');
  const filter: Filter =
    rawTab === 'awaiting' || filterTabs.some((tab) => tab.id === rawTab)
      ? (rawTab as Filter)
      : 'all';
  const [filtersSheetOpen, setFiltersSheetOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState('all');
  const [companyFilter, setCompanyFilter] = useState('all');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [viewLayout, setViewLayout] = useState<ViewLayout>('cards');
  const [choosing, setChoosing] = useState<MarketplaceProposal | null>(null);
  const [declining, setDeclining] = useState(false);
  const [decisionError, setDecisionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [infoDismissed, setInfoDismissed] = useState(false);
  const [projectDetailsOpen, setProjectDetailsOpen] = useState(false);
  const [projectsModalOpen, setProjectsModalOpen] = useState(false);
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [requestSupplier, setRequestSupplier] = useState<string>('Empresas parceiras');
  const [requestCompanyId, setRequestCompanyId] = useState<number | undefined>(undefined);
  // Sem potência arbitrária: só pré-preenche a partir do projeto real do comprador (G-REQ-01).
  const [requestDefaultPower, setRequestDefaultPower] = useState<string>('');

  const rawProjectParam = params.get('project');
  const projectGroups = useMemo(() => groupProposalsByProject(proposals), [proposals]);
  // Sem ?project usa o mais recente (API ordena por created_at desc); um ?project
  // inválido ou de outro dono NÃO cai silenciosamente em outro projeto (G-NAV-08).
  const activeProjectId = rawProjectParam ? Number(rawProjectParam) : projectGroups[0]?.id;
  const activeProject = useMemo(() => {
    return projectGroups.find((g) => g.id === activeProjectId) || null;
  }, [projectGroups, activeProjectId]);
  const projectNotFound = Boolean(rawProjectParam) && !loading && projectGroups.length > 0 && !activeProject;

  const submitting = useRef(false);
  const detailHeading = useRef<HTMLHeadingElement>(null);

  const selected = proposals.find((proposal) => proposal.id === selectedId);
  const selectedRef = useRef<MarketplaceProposal | undefined>(selected);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  const showingDetail =
    Boolean(selectedId) || Boolean(rawProposalParam) || screen === 'compare' || screen === 'choose';
  const comparisonIds = (params.get('compare') || '')
    .split(',')
    .map(Number)
    .filter((id) => Number.isSafeInteger(id) && id > 0)
    .slice(0, 3);
  const comparisonKey = comparisonIds.join(',');

  // Deep link/refresh da comparação hidrata a seleção local a partir da URL (G-PRO-01).
  useEffect(() => {
    if (screen !== 'compare' || !comparisonKey) return;
    setCompareIds((current) =>
      current.join(',') === comparisonKey ? current : comparisonKey.split(',').map(Number)
    );
  }, [screen, comparisonKey, setCompareIds]);

  useEffect(() => {
    if (showingDetail) detailHeading.current?.focus({ preventScroll: true });
  }, [selectedId, screen, showingDetail, detailLoading]);

  const handleOpenRequestModal = (supplierName?: string, companyId?: number, power?: string) => {
    setRequestSupplier(supplierName || 'Empresas parceiras');
    setRequestCompanyId(companyId);
    // Só pré-preenche com potência real (kWp/kW) do projeto; consumo em kWh não é potência (G-REQ-04).
    setRequestDefaultPower(extractPowerKwp(power) ?? extractPowerKwp(activeProject?.powerEstimate) ?? '');
    setRequestModalOpen(true);
  };

  function navigate(id: number | null, view: Screen = 'summary') {
    const query = new URLSearchParams(params.toString());
    query.delete('compare');
    // A URL é a fonte da comparação; a seleção local só vale enquanto não há ?compare (G-PRO-01).
    const idsToCompare = compareIds.length >= 2 ? compareIds : comparisonIds;
    if (view === 'compare' && idsToCompare.length >= 2) {
      query.set('compare', idsToCompare.join(','));
    }
    if (id) query.set('proposal', String(id));
    else query.delete('proposal');
    if (id !== selectedId) query.delete('section');
    if (view !== 'summary') query.set('view', view);
    else query.delete('view');
    const search = query.toString();
    router.push(pathname + (search ? '?' + search : ''), { scroll: false });
  }

  function handleSectionChange(tab: ProposalTab) {
    const query = new URLSearchParams(params.toString());
    if (tab === 'summary') query.delete('section');
    else query.set('section', tab);
    const search = query.toString();
    // replace: trocar de aba não deve poluir o histórico do voltar.
    router.replace(pathname + (search ? '?' + search : ''), { scroll: false });
  }

  function openProposal(proposal: MarketplaceProposal) {
    updateProposal(proposal);
    const targetScreen = isProjectComplete(proposal.project)
      ? 'completed'
      : proposal.status === 'accepted'
        ? 'project'
        : 'summary';
    navigate(proposal.id, targetScreen);
  }

  function handleFilterChange(newFilter: Filter) {
    const query = new URLSearchParams(params.toString());
    if (newFilter !== 'all') {
      query.set('tab', newFilter);
    } else {
      query.delete('tab');
    }
    const search = query.toString();
    router.replace(pathname + (search ? '?' + search : ''), { scroll: false });
  }

  async function decide(kind: 'accept' | 'decline') {
    const proposal = kind === 'accept' ? choosing : selected;
    if (!proposal || submitting.current) return;
    if (kind === 'accept' && !proposal.version) {
      setDecisionError('A empresa ainda não publicou uma versão disponível para escolha.');
      return;
    }
    submitting.current = true;
    setBusy(true);
    setDecisionError('');
    try {
      const response =
        kind === 'accept'
          ? await marketplaceProposalsApi.accept(proposal.id, proposal.version!.id)
          : await marketplaceProposalsApi.decline(proposal.id);
      updateProposal(response.proposal);
      setChoosing(null);
      setDeclining(false);
      navigate(proposal.id, kind === 'accept' ? 'project' : 'summary');
      await load();
    } catch {
      setDecisionError(
        'Não foi possível registrar sua decisão. Atualize a proposta e tente novamente.'
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  // Estatísticas calculadas exclusivamente a partir dos status reais
  const stats = useMemo(() => {
    return {
      active: proposals.filter(isProposalActive).length,
      received: proposals.filter(isProposalReceived).length,
      pending: proposals.filter(isProposalAwaiting).length,
    };
  }, [proposals]);

  // Lista dinâmica de empresas para o filtro
  const companiesList = useMemo(() => {
    return Array.from(new Set(proposals.map((p) => p.company.name).filter(Boolean)));
  }, [proposals]);

  // Filtragem e ordenação
  const filteredProposals = useMemo(() => {
    const filtered = proposals
      .filter((proposal) => {
        if (filter === 'all') return true;
        if (filter === 'active') return isProposalActive(proposal);
        if (filter === 'received') return isProposalReceived(proposal);
        if (filter === 'awaiting') return isProposalAwaiting(proposal);
        if (filter === 'completed') return isProposalCompleted(proposal);
        return true;
      })
      .filter((proposal) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        const name = (proposal.company.name || '').toLowerCase();
        const city = (proposal.company.city || '').toLowerCase();
        const ref = (proposal.reference || '').toLowerCase();
        const profile = (proposal.request?.project_profile || '').toLowerCase();
        return name.includes(q) || city.includes(q) || ref.includes(q) || profile.includes(q);
      })
      .filter((proposal) => {
        if (regionFilter === 'all') return true;
        const state = (proposal.company.state || '').toLowerCase();
        return state === regionFilter.toLowerCase();
      })
      .filter((proposal) => {
        if (companyFilter === 'all') return true;
        return proposal.company.name === companyFilter;
      });
    return sortProposals(filtered, sortBy);
  }, [proposals, filter, searchQuery, regionFilter, companyFilter, sortBy]);

  if (loading && !proposals.length) {
    return (
      <div role="status" className="mx-auto w-full max-w-6xl space-y-4 px-4 py-6 sm:px-6">
        <span className="sr-only">Carregando propostas…</span>
        <div className="h-8 w-64 animate-pulse rounded-lg bg-slate-100" />
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-100" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="Jornada de propostas"
      data-testid="marketplace-proposals-journey"
      className={cn("mx-auto w-full max-w-[1200px] px-0 pb-10 pt-0 text-slate-900 lg:px-2", densityStyles.root)}
    >
      {/* ── HEADER DA PÁGINA ────────────────────────────────────────── */}
      <header
        className={cn(
          'mb-3 flex items-start justify-between gap-3 border-b border-slate-200 pb-2 sm:mb-4 sm:pb-3',
          showingDetail && 'hidden'
        )}
      >
        <div className="min-w-0">
          <div className="mb-0.5 text-[11px] sm:text-xs font-semibold text-blue-600">
            Meu painel / Propostas
          </div>
          <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-slate-900 leading-tight">
            {t('Minhas propostas')}
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500 font-normal sm:font-medium">
            Acompanhe as respostas das empresas e escolha com mais segurança.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => void load()}
          disabled={refreshing}
          aria-label="Atualizar propostas"
          className="shrink-0 h-9 gap-1.5 rounded-xl border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
        >
          <RefreshCw className={cn('h-3.5 w-3.5 text-slate-500', refreshing && 'animate-spin')} />
          <span className="hidden sm:inline">{t('Atualizar')}</span>
        </Button>
      </header>

      {/* Modern Stepper Header em telas de detalhes (somente com proposta autorizada e sem erro) */}
      {showingDetail && !detailLoading && !detailErrorState && selected && screen !== 'conversation' && (
        <ModernProposalStepper
          proposal={selected}
          screen={screen}
          canCompare={compareIds.length >= 2}
          onList={() => navigate(null)}
          onNavigate={(view) => navigate(selectedId, view)}
          onChoose={() => {
            if (selected && canDecide(selected)) {
              setDecisionError('');
              setChoosing(selected);
            }
          }}
        />
      )}

      {/* Visor de detalhes quando uma proposta específica estiver aberta */}
      {screen === 'completed' && selected ? (
        <ProposalCompleted
          key={selected.id}
          proposal={selected}
          onViewProposal={() => navigate(selected.id, 'summary')}
          onList={() => navigate(null)}
          onReview={() => navigate(selected.id, 'review')}
          onConversation={() => navigate(selected.id, 'conversation')}
        />
      ) : screen === 'review' && selected ? (
        <ProposalReview
          key={selected.id}
          proposal={selected}
          onBack={() => navigate(selected.id, 'completed')}
          onViewProposal={() => navigate(selected.id, 'summary')}
          onConversation={() => navigate(selected.id, 'conversation')}
        />
      ) : screen === 'project' && selected ? (
        <ProposalProject
          key={selected.id}
          proposal={selected}
          onViewProposal={() => navigate(selected.id, 'summary')}
          onList={() => navigate(null)}
          onConversation={() => navigate(selected.id, 'conversation')}
          onMeeting={() => navigate(selected.id, 'meeting')}
        />
      ) : screen === 'conversation' && selected ? (
        <ProposalConversation
          key={selected.id}
          proposal={selected}
          onBack={() => navigate(selected.id, 'summary')}
          onViewProposal={() => navigate(selected.id, 'summary')}
          onMeeting={() => navigate(selected.id, 'meeting')}
          onNegotiate={() => navigate(selected.id, 'negotiation')}
        />
      ) : screen === 'choose' ? (
        <ProposalChoose
          proposals={proposals}
          initialSelectedId={selectedId || undefined}
          onBack={() => navigate(selectedId, 'summary')}
          onConfirm={(proposal) => {
            setDecisionError('');
            setChoosing(proposal);
          }}
          onConversation={(proposal) => navigate(proposal.id, 'conversation')}
          onViewDetails={(proposal) => navigate(proposal.id, 'summary')}
        />
      ) : showingDetail ? (
        <div className="min-w-0 space-y-6">
          {screen === 'compare' ? (
            <ProposalComparison
              ids={comparisonIds}
              onOpen={openProposal}
              onChoose={(proposal) => {
                setDecisionError('');
                navigate(proposal.id, 'choose');
              }}
              onRemoveId={(idToRemove) => {
                const newIds = comparisonIds.filter((id) => id !== idToRemove);
                setCompareIds(newIds);
                const query = new URLSearchParams(params.toString());
                if (newIds.length) {
                  query.set('compare', newIds.join(','));
                } else {
                  query.delete('compare');
                  query.delete('view');
                }
                router.push(pathname + '?' + query.toString(), { scroll: false });
              }}
              onClearAll={() => {
                setCompareIds([]);
                const query = new URLSearchParams(params.toString());
                query.delete('compare');
                query.delete('view');
                router.push(pathname + '?' + query.toString(), { scroll: false });
              }}
              onBack={() => navigate(null)}
              onConversation={(p) => navigate(p.id, 'conversation')}
              onMeeting={() => (selectedId ? navigate(selectedId, 'meeting') : undefined)}
            />
          ) : detailLoading ? (
            <div
              role="status"
              className="rounded-3xl border border-slate-200/80 bg-white p-12 text-center shadow-xs"
            >
              <p className="text-sm font-medium text-slate-500">
                Carregando os detalhes da proposta…
              </p>
            </div>
          ) : detailErrorState ? (
            <div
              role="alert"
              aria-live="polite"
              className={cn(
                'rounded-3xl border p-8 text-center space-y-4 max-w-xl mx-auto shadow-xs',
                detailErrorState.state === 'permission_denied'
                  ? 'border-amber-200 bg-amber-50/70'
                  : detailErrorState.state === 'not_found'
                  ? 'border-slate-200 bg-slate-50/90'
                  : 'border-rose-200 bg-rose-50/70'
              )}
            >
              <div
                className={cn(
                  'mx-auto flex h-12 w-12 items-center justify-center rounded-2xl',
                  detailErrorState.state === 'permission_denied'
                    ? 'bg-amber-100 text-amber-700'
                    : detailErrorState.state === 'not_found'
                    ? 'bg-slate-200 text-slate-700'
                    : 'bg-rose-100 text-rose-700'
                )}
              >
                {detailErrorState.state === 'permission_denied' ? (
                  <Shield className="h-6 w-6" />
                ) : (
                  <AlertCircle className="h-6 w-6" />
                )}
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {detailErrorState.config.title}
                </h3>
                <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                  {detailErrorState.message || detailErrorState.config.description}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {detailErrorState.canRetry && (
                  <Button
                    size="sm"
                    onClick={() => retryDetail()}
                    className="rounded-xl font-bold bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    Tentar novamente
                  </Button>
                )}
                {detailErrorState.state === 'unauthorized' && (
                  <Button
                    size="sm"
                    asChild
                    className="rounded-xl font-bold bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    <Link
                      href={`/login?redirect=${encodeURIComponent(
                        pathname + (params.toString() ? '?' + params.toString() : '')
                      )}`}
                    >
                      Entrar novamente
                    </Link>
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(null)}
                  className="rounded-xl font-bold border-slate-300 hover:bg-slate-100"
                >
                  {t('Minhas propostas')}
                </Button>
                {detailErrorState.config.secondaryAction?.href && (
                  <Button
                    variant="ghost"
                    size="sm"
                    asChild
                    className="rounded-xl font-medium text-slate-600 hover:bg-slate-100"
                  >
                    <Link href={detailErrorState.config.secondaryAction.href}>
                      {detailErrorState.config.secondaryAction.label}
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          ) : selected ? (
            <>
              {(screen === 'summary' || screen === 'complete') && (
                <ProposalSummary
                  key={selected.id}
                  proposal={selected}
                  activeTab={activeSection}
                  onTabChange={handleSectionChange}
                  onMeeting={() => navigate(selected.id, 'meeting')}
                  onChoose={() => navigate(selected.id, 'choose')}
                  onNegotiate={() => navigate(selected.id, 'negotiation')}
                  onProject={() => navigate(selected.id, 'project')}
                  onList={() => navigate(null)}
                  onConversation={() => navigate(selected.id, 'conversation')}
                />
              )}
              {screen === 'meeting' &&
                (canDecide(selected) || selected.status === 'accepted' ? (
                  <ProposalMeeting
                    key={selected.id}
                    proposal={selected}
                    onSaved={(meeting) =>
                      updateProposal({
                        ...selected,
                        status:
                          selected.status === 'accepted' ? 'accepted' : 'meeting_scheduled',
                        meetings: [meeting, ...(selected.meetings || [])],
                      })
                    }
                  />
                ) : (
                  <div className="rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-xs">
                    <p className="text-sm font-medium text-slate-500">
                      Esta proposta não permite novos agendamentos.
                    </p>
                  </div>
                ))}
              {screen === 'negotiation' && (
                <ProposalNegotiation
                  key={selected.id}
                  proposal={selected}
                  onUpdated={updateProposal}
                  onChoose={() => {
                    setDecisionError('');
                    setChoosing(selected);
                  }}
                />
              )}
            </>
          ) : (
            <div
              role="alert"
              className="rounded-3xl border border-slate-200/80 bg-slate-50/60 p-8 text-center space-y-4 shadow-xs"
            >
              <p className="text-sm font-medium text-slate-700">
                A proposta #{selectedId} não foi encontrada ou você não tem acesso a ela.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(null)}
                className="rounded-xl font-bold text-slate-800"
              >
                Voltar para minhas propostas
              </Button>
            </div>
          )}
        </div>
      ) : (
        /* ── VISUALIZAÇÃO PRINCIPAL DE PROPOSTAS ── */
        <div className="space-y-2 sm:space-y-3">
          {error && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs sm:text-sm font-medium text-red-700"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void load()}
                className="rounded-xl border-red-300 bg-white text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                Tentar novamente
              </Button>
            </div>
          )}

          {compareNotice && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs sm:text-sm font-medium text-amber-800"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>{compareNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setCompareNotice('')}
                className="text-xs font-bold text-amber-700 hover:text-amber-900"
              >
                ✕
              </button>
            </div>
          )}

          {projectNotFound && (
            <div
              role="status"
              data-testid="buyer-project-not-found"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
            >
              <span>Não encontramos esse projeto na sua conta.</span>
              <button
                type="button"
                className="min-h-11 rounded-lg px-3 font-semibold text-amber-900 underline-offset-2 hover:underline"
                onClick={() => {
                  const query = new URLSearchParams(params.toString());
                  query.delete('project');
                  const search = query.toString();
                  router.replace(pathname + (search ? '?' + search : ''), { scroll: false });
                }}
              >
                Ver projeto mais recente
              </button>
            </div>
          )}

          {/* ── CABEÇALHO DO PROJETO / RFP DO COMPRADOR ── */}
          {activeProject && (
            <div data-testid="buyer-project-header" className="rounded-lg border border-slate-200 bg-white p-2.5 shadow-none sm:p-3">
              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-0">
                    {projectGroups.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => setProjectsModalOpen(true)}
                        className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 sm:min-h-0"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>Meus projetos ({projectGroups.length})</span>
                      </button>
                    ) : (
                      <span className="text-[11px] font-bold text-blue-600 uppercase tracking-wider">
                        Projeto Ativo
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl font-bold leading-[26px] tracking-tight text-slate-900 [overflow-wrap:anywhere] sm:text-2xl sm:leading-7">
                    {activeProject.title}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium leading-[18px] text-slate-600 [overflow-wrap:anywhere] sm:text-sm">
                    {projectProfileLabels[activeProject.profile || 'residential'] || 'Residencial'} • {activeProject.location}
                    {activeProject.powerEstimate ? ` • ${activeProject.powerEstimate}` : ''}
                  </p>
                </div>
                <div className="grid w-full grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:flex sm:w-auto sm:shrink-0 sm:items-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setProjectDetailsOpen(true)}
                    className="h-11 !min-h-11 w-full rounded-lg border-slate-200 px-2 text-xs font-semibold text-slate-700 shadow-none hover:bg-slate-50 sm:w-auto"
                  >
                    <Info className="h-3.5 w-3.5 mr-1 text-slate-400" />
                    <span>Ver detalhes</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleOpenRequestModal()}
                    className="h-11 !min-h-11 w-full gap-1 rounded-lg bg-[#F5B800] px-2 text-xs font-bold text-slate-950 shadow-none transition hover:bg-[#E5AC00] sm:w-auto sm:px-3"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Solicitar proposta</span>
                  </Button>
                </div>
              </div>

              {/* Etapas compactas; rolagem limitada ao stepper em telas estreitas. */}
              <div className="mt-2 border-t border-slate-100 pt-2 sm:mt-3 sm:pt-2">
                <ProjectJourneyStepper
                  steps={[
                    { id: 1, label: 'Solicitação enviada', shortLabel: 'Enviada', done: true, active: false },
                    {
                      id: 2,
                      label: `Propostas recebidas (${activeProject.receivedCount})`,
                      shortLabel: 'Recebidas',
                      done: activeProject.acceptedCount > 0,
                      active: activeProject.acceptedCount === 0 && activeProject.receivedCount > 0,
                    },
                    {
                      id: 3,
                      label: `Em análise (${activeProject.underReviewCount})`,
                      shortLabel: 'Análise',
                      done: activeProject.acceptedCount > 0,
                      active:
                        activeProject.acceptedCount === 0 &&
                        activeProject.underReviewCount > 0 &&
                        activeProject.receivedCount === 0,
                    },
                    { id: 4, label: 'Decisão', shortLabel: 'Decisão', done: activeProject.acceptedCount > 0, active: false },
                    {
                      id: 5,
                      label: 'Projeto',
                      shortLabel: 'Projeto',
                      done: activeProject.proposals.some((p) => isProjectComplete(p.project)),
                      active:
                        activeProject.acceptedCount > 0 &&
                        !activeProject.proposals.some((p) => isProjectComplete(p.project)),
                    },
                  ]}
                />
              </div>
            </div>
          )}

          {/* Banner de Comparação Direta do Projeto */}
          {activeProject && activeProject.receivedCount >= 1 && (
            <div data-testid="buyer-proposal-alert" className="flex flex-col items-start justify-between gap-1.5 rounded-lg border border-blue-100 bg-blue-50/60 p-2 sm:flex-row sm:items-center sm:px-3">
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-blue-100 text-blue-600">
                  <GitCompareArrows className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-[13px] font-semibold leading-[18px] text-slate-900 sm:text-sm">
                    {activeProject.receivedCount === 1
                      ? '1 proposta recebida'
                      : `${activeProject.receivedCount} propostas recebidas`}
                  </h4>
                  <p className="mt-0.5 text-xs leading-[18px] text-slate-600">
                    Compare valor, garantia e potência.
                  </p>
                </div>
              </div>
              {activeProject.receivedCount >= 2 && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    const receivedProposals = activeProject.proposals.filter(isProposalReceived);
                    const topIds = receivedProposals.slice(0, 3).map((p) => p.id);
                    const query = new URLSearchParams(params.toString());
                    query.delete('proposal');
                    query.set('view', 'compare');
                    query.set('compare', topIds.join(','));
                    router.push(pathname + '?' + query.toString(), { scroll: false });
                  }}
                  className="h-11 !min-h-11 shrink-0 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white shadow-none hover:bg-blue-700"
                >
                  <GitCompareArrows className="h-4 w-4 mr-1.5" />
                  <span>Comparar propostas</span>
                </Button>
              )}
            </div>
          )}

          {/* ── VISÃO GERAL (STATUS RESUMO COM 3 COLUNAS FIXAS NO PWA) ── */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>{t('Visão geral')}</span>
              <span className="text-[11px] font-normal text-slate-500">Todas as propostas</span>
            </div>
            <ProposalStatusSummary
              stats={stats}
              currentFilter={filter}
              onSelectFilter={handleFilterChange}
            />
          </div>

          {/* ── EMPRESAS E PROPOSTAS ── */}
          <div className="space-y-1.5 pt-0 sm:space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>Empresas e propostas</span>
              {(filter !== 'all' || Boolean(searchQuery.trim()) || regionFilter !== 'all' || companyFilter !== 'all' || sortBy !== 'recent') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setRegionFilter('all');
                    setCompanyFilter('all');
                    setSortBy('recent');
                    const query = new URLSearchParams(params.toString());
                    query.delete('tab');
                    const search = query.toString();
                    router.replace(pathname + (search ? '?' + search : ''), { scroll: false });
                  }}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors"
                >
                  Limpar filtros
                </button>
              )}
            </div>

            {/* Abas em Pílula com rolagem horizontal controlada */}
            <div role="group" aria-label="Filtrar propostas por status" className="flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg border border-slate-200 bg-white p-0.5 scrollbar-none">
              {filterTabs.map((tab) => {
                const isActive = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleFilterChange(tab.id)}
                    aria-pressed={isActive}
                    className={cn(
                      'h-11 !min-h-11 shrink-0 rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap sm:h-9 sm:!min-h-9 sm:px-3 sm:text-xs',
                      isActive
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Barra de Ferramentas / Busca */}
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              {/* Campo de Busca (1 linha no mobile com min-w-0 flex-1) */}
              <div className="relative min-w-0 flex-1">
                <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="Buscar empresa ou proposta"
                  placeholder="Buscar empresa ou proposta..."
                  className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-8 text-base text-slate-900 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:text-sm"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Limpar busca"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:text-slate-600 text-xs"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Botão Filtros no Mobile (Abre Bottom Sheet Drawer) */}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setFiltersSheetOpen(true)}
                aria-label="Abrir filtros avançados"
                className={cn(
                  'h-11 w-11 !min-h-11 !min-w-11 shrink-0 rounded-lg border-slate-200 bg-white p-0 shadow-none sm:hidden',
                  (filter !== 'all' || regionFilter !== 'all' || companyFilter !== 'all' || sortBy !== 'recent') &&
                    'border-blue-500 bg-blue-50/60 text-blue-600 ring-1 ring-blue-500'
                )}
              >
                <SlidersHorizontal className="h-4 w-4 text-slate-600" />
              </Button>

              {/* Controles no Desktop (Filtros em linha) */}
              <div className="hidden sm:flex items-center gap-2 shrink-0">
                {/* Select Regiões */}
                <div className="relative">
                  <select
                    value={regionFilter}
                    onChange={(e) => setRegionFilter(e.target.value)}
                    className="h-11 appearance-none rounded-xl border border-slate-200 bg-white pl-3.5 pr-8 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 focus:border-blue-500 focus:outline-none cursor-pointer"
                  >
                    <option value="all">Todas as regiões</option>
                    <option value="sp">São Paulo, SP</option>
                    <option value="sc">Santa Catarina, SC</option>
                    <option value="mg">Minas Gerais, MG</option>
                    <option value="rj">Rio de Janeiro, RJ</option>
                    <option value="pr">Paraná, PR</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>

                {/* Select Empresas */}
                <div className="relative">
                  <select
                    value={companyFilter}
                    onChange={(e) => setCompanyFilter(e.target.value)}
                    className="h-11 appearance-none rounded-xl border border-slate-200 bg-white pl-3.5 pr-8 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 focus:border-blue-500 focus:outline-none cursor-pointer"
                  >
                    <option value="all">Todas as empresas</option>
                    {companiesList.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>

                {/* Alternador Cards/Lista */}
                <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1">
                  <button
                    type="button"
                    onClick={() => setViewLayout('cards')}
                    aria-label="Visualização em cards"
                    className={cn(
                      'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all',
                      viewLayout === 'cards'
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    )}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    <span>Cards</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewLayout('table')}
                    aria-label="Visualização em lista"
                    className={cn(
                      'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all',
                      viewLayout === 'table'
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    )}
                  >
                    <Table className="h-3.5 w-3.5" />
                    <span>Lista</span>
                  </button>
                </div>

                {/* Dropdown de Ordenação */}
                <div className="relative">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="h-11 appearance-none rounded-xl border border-slate-200 bg-white pl-3.5 pr-8 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 focus:border-blue-500 focus:outline-none cursor-pointer"
                  >
                    <option value="recent">Mais recentes</option>
                    <option value="oldest">{t('Mais antigas')}</option>
                    <option value="highest">Maior valor</option>
                    <option value="lowest">Menor valor</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>
              </div>
            </div>

            {/* Contador de Solicitações Encontradas */}
            <div className="flex items-center justify-between gap-2 pt-0 text-xs font-medium text-slate-600">
              <span>
                {filteredProposals.length}{' '}
                {filteredProposals.length === 1 ? 'proposta encontrada' : 'propostas encontradas'}
              </span>
              <span className="text-[11px] text-slate-400">
                {sortBy === 'recent'
                  ? 'Mais recentes'
                  : sortBy === 'oldest'
                  ? 'Mais antigas'
                  : sortBy === 'highest'
                  ? 'Maior valor'
                  : 'Menor valor'}
              </span>
            </div>
          </div>

          {/* ── LISTAGEM DE PROPOSTAS ──────────────────────── */}
          {filteredProposals.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
              <FileText className="mx-auto h-12 w-12 text-slate-300" />
              <h3 className="mt-3 text-base font-bold text-slate-900">
                {proposals.length === 0 ? 'Suas propostas ficam aqui' : 'Nenhuma proposta encontrada'}
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-slate-500">
                {proposals.length === 0
                  ? 'Assim que você solicitar um orçamento, as propostas recebidas aparecerão nesta página.'
                  : 'Tente ajustar os filtros ou a busca para encontrar o que procura.'}
              </p>
              {proposals.length === 0 && (
                <div className="mt-4 flex justify-center">
                  <Button
                    type="button"
                    onClick={() => handleOpenRequestModal()}
                    className="rounded-xl bg-[#F5B800] hover:bg-[#E5AC00] text-slate-950 font-bold text-xs h-9 px-4 gap-1.5 shadow-2xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Solicitar primeira proposta</span>
                  </Button>
                </div>
              )}
            </div>
          ) : viewLayout === 'table' ? (
            /* Modo Tabela */
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">{t('Empresa')}</th>
                    <th className="px-5 py-3.5">Sistema / Local</th>
                    <th className="px-5 py-3.5">Valor total</th>
                    <th className="px-5 py-3.5">{t('Status')}</th>
                    <th className="px-5 py-3.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredProposals.map((proposal) => {
                    const price = getProposalDisplayPrice(proposal);
                    const solution = getProposalSolutionLabel(proposal) || 'Categoria não informada';
                    return (
                      <tr key={proposal.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-5 py-3.5 font-bold text-slate-900">
                          <div className="flex items-center gap-2.5">
                            <div className="h-8 w-8 shrink-0 rounded-lg border border-slate-100 p-1 flex items-center justify-center">
                              <CompanyAvatar proposal={proposal} />
                            </div>
                            <span>{proposal.company.name}</span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-slate-500">
                          {solution} • {getProposalLocation(proposal)}
                        </td>
                        <td className="px-5 py-3.5 font-bold text-slate-900">
                          {price.formatted}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge proposal={proposal} />
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            aria-label={'Abrir proposta de ' + proposal.company.name}
                            onClick={() => openProposal(proposal)}
                            className="h-8 rounded-lg text-xs font-semibold text-blue-600 border-blue-200 hover:bg-blue-50"
                          >
                            Ver detalhes
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            /* Modo Cards Responsivo: 1 col PWA, 2 col tablet/md, até 3 col desktop */
            <div className={densityStyles.cardsContainer}><div data-testid="buyer-proposals-card-grid" className={densityStyles.cardsGrid}>
              {filteredProposals.map((proposal) => (
                <ProposalCompactCard
                  key={proposal.id}
                  proposal={proposal}
                  onOpen={openProposal}
                  onToggleCompare={toggleCompare}
                  isComparing={compareIds.includes(proposal.id)}
                  canCompare={isProposalReceived(proposal)}
                  onConversation={(p) => navigate(p.id, 'conversation')}
                  onChoose={(p) => {
                    if (canDecide(p)) {
                      setDecisionError('');
                      setChoosing(p);
                    }
                  }}
                />
              ))}
            </div></div>
          )}

          {/* ── CARD INFORMATIVO DE RODAPÉ "COMO FUNCIONA?" ─────────────── */}
          {!infoDismissed && (
            <div className="mt-8 rounded-2xl border border-blue-100 bg-blue-50/50 p-4 sm:p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100">
                  <Lightbulb className="h-5 w-5 text-blue-600" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                    Como funciona?
                  </h4>
                  <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
                    Você solicita orçamento, acompanha respostas e compara propostas com mais clareza.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setInfoDismissed(true)}
                className="text-xs sm:text-sm font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-0.5 shrink-0"
              >
                <span>Entendi</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Barra flutuante de comparação posicionada acima do rodapé mobile e respeitando safe-area */}
          {compareIds.length >= 1 && !isKeyboardOpen && (
            <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] left-1/2 z-40 flex w-[calc(100%-24px)] max-w-md -translate-x-1/2 flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white/95 p-2.5 shadow-lg backdrop-blur-md lg:bottom-6 lg:z-50">
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900">
                  Comparar propostas ({compareIds.length})
                </p>
                <p className="text-[11px] text-slate-500">Selecione de 2 a 3 propostas.</p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  disabled={compareIds.length < 2}
                  className="font-semibold gap-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
                  onClick={() => {
                    const query = new URLSearchParams(params.toString());
                    query.delete('proposal');
                    query.set('view', 'compare');
                    query.set('compare', compareIds.join(','));
                    router.push(pathname + '?' + query.toString(), { scroll: false });
                  }}
                >
                  <GitCompareArrows className="h-4 w-4" />
                  <span>Abrir comparação</span>
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setCompareIds([])}
                  className="rounded-xl px-2 text-xs text-slate-500 hover:text-slate-800"
                >
                  Limpar
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal Detalhes do Projeto / RFP */}
      <Dialog open={projectDetailsOpen} onOpenChange={setProjectDetailsOpen}>
        <DialogContent className="max-w-md rounded-2xl p-5 sm:p-6 bg-white">
          <DialogTitle className="text-lg font-bold text-slate-900">
            {activeProject ? activeProject.title : 'Detalhes do projeto'}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Informações da sua solicitação enviada aos instaladores credenciados.
          </DialogDescription>

          {activeProject && (
            <div className="mt-4 space-y-3 text-xs sm:text-sm">
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Perfil do projeto</span>
                <span className="font-bold text-slate-900">
                  {projectProfileLabels[activeProject.profile || 'residential'] || 'Residencial'}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Localização</span>
                <span className="font-bold text-slate-900">{activeProject.location}</span>
              </div>
              {activeProject.proposals[0]?.lead?.address_full && (
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">Endereço</span>
                  <span className="font-bold text-slate-900 truncate max-w-[200px]">
                    {activeProject.proposals[0].lead.address_full}
                  </span>
                </div>
              )}
              {activeProject.proposals[0]?.lead?.monthly_kwh != null && (
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">Consumo médio</span>
                  <span className="font-bold text-slate-900">
                    {new Intl.NumberFormat('pt-BR').format(activeProject.proposals[0].lead.monthly_kwh)} kWh/mês
                  </span>
                </div>
              )}
              {activeProject.proposals[0]?.lead?.bill_value != null && (
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">Valor médio da conta</span>
                  <span className="font-bold text-slate-900">
                    {formatMoney(activeProject.proposals[0].lead.bill_value * 100)}
                  </span>
                </div>
              )}
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Propostas recebidas</span>
                <span className="font-bold text-slate-900">
                  {activeProject.receivedCount} de {activeProject.totalProposals} empresas
                </span>
              </div>
              {activeProject.createdAt && (
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500 font-medium">Data do pedido</span>
                  <span className="font-bold text-slate-900">{formatDate(activeProject.createdAt)}</span>
                </div>
              )}
            </div>
          )}

          <div className="mt-4 flex justify-end">
            <Button
              type="button"
              size="sm"
              onClick={() => setProjectDetailsOpen(false)}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-4"
            >
              Fechar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Alternar Projetos */}
      {projectGroups.length > 1 && (
        <Dialog open={projectsModalOpen} onOpenChange={setProjectsModalOpen}>
          <DialogContent className="max-w-md rounded-2xl p-5 sm:p-6 bg-white">
            <DialogTitle className="text-lg font-bold text-slate-900">
              Meus projetos ({projectGroups.length})
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Selecione qual projeto você deseja acompanhar agora.
            </DialogDescription>

            <div className="mt-4 space-y-2 max-h-60 overflow-y-auto">
              {projectGroups.map((pGroup) => {
                const isCurrent = pGroup.id === activeProject?.id;
                return (
                  <button
                    key={pGroup.id}
                    type="button"
                    onClick={() => {
                      const query = new URLSearchParams(params.toString());
                      query.set('project', String(pGroup.id));
                      query.delete('proposal');
                      router.push(pathname + '?' + query.toString(), { scroll: false });
                      setProjectsModalOpen(false);
                    }}
                    className={cn(
                      'w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all',
                      isCurrent
                        ? 'border-blue-600 bg-blue-50/70 font-bold text-blue-900'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800'
                    )}
                  >
                    <div>
                      <p className="text-sm font-bold">{pGroup.title}</p>
                      <p className="text-xs text-slate-500">
                        {pGroup.location} • {pGroup.receivedCount} propostas recebidas
                      </p>
                    </div>
                    {isCurrent && <Check className="h-4 w-4 text-blue-600 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Drawer de Filtros Mobile */}
      <ProposalFiltersSheet
        open={filtersSheetOpen}
        onClose={() => setFiltersSheetOpen(false)}
        currentFilter={filter}
        onFilterChange={handleFilterChange}
        regionFilter={regionFilter}
        onRegionFilterChange={setRegionFilter}
        companyFilter={companyFilter}
        onCompanyFilterChange={setCompanyFilter}
        sortBy={sortBy}
        onSortByChange={setSortBy}
        companiesList={companiesList}
        onReset={() => {
          setSearchQuery('');
          setRegionFilter('all');
          setCompanyFilter('all');
          setSortBy('recent');
          const query = new URLSearchParams(params.toString());
          query.delete('tab');
          const search = query.toString();
          router.replace(pathname + (search ? '?' + search : ''), { scroll: false });
        }}
        hasActiveFilters={
          filter !== 'all' ||
          Boolean(searchQuery.trim()) ||
          regionFilter !== 'all' ||
          companyFilter !== 'all' ||
          sortBy !== 'recent'
        }
      />

      {/* ── MODAL DE CONFIRMAÇÃO DE DECISÃO ─────────────────────────── */}
      <Dialog
        open={Boolean(choosing) || declining}
        onOpenChange={(open) => {
          if (!open && !busy) {
            setChoosing(null);
            setDeclining(false);
            setDecisionError('');
          }
        }}
      >
        <DialogContent
          className="w-[calc(100%-2rem)] max-w-md px-5 py-6"
          onEscapeKeyDown={(event) => {
            if (busy) event.preventDefault();
          }}
          onPointerDownOutside={(event) => {
            if (busy) event.preventDefault();
          }}
        >
          <CheckCircle2 className="h-12 w-12 text-blue-600" />
          <DialogTitle className="text-slate-900 font-bold">
            {declining ? 'Recusar esta proposta?' : 'Confirmar interesse?'}
          </DialogTitle>
          <DialogDescription className="text-slate-600 text-sm">
            {declining
              ? 'A proposta será encerrada para você. Para retomar, será necessário conversar com a empresa.'
              : 'Você deseja avançar com a proposta da ' + choosing?.company.name + '?'}
          </DialogDescription>
          {!declining && choosing && (
            <>
              <p className="text-2xl font-bold tabular-nums text-blue-600">
                {formatMoney(
                  choosing.version?.total_cents ?? choosing.total_cents,
                  choosing.currency
                )}
              </p>
              <p className="text-sm text-slate-500">
                A escolha sinaliza seu interesse em prosseguir. O contrato e o pagamento continuam
                sendo definidos diretamente com a empresa.
              </p>
              <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs sm:text-sm text-amber-900 border border-amber-200">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  As outras propostas desta mesma solicitação serão marcadas como não escolhidas.
                </span>
              </p>
            </>
          )}
          {decisionError && (
            <p role="alert" className="text-sm font-medium text-red-600">
              {decisionError}
            </p>
          )}
          <div className="flex items-center justify-end gap-2.5 mt-2">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                setChoosing(null);
                setDeclining(false);
              }}
              className="rounded-xl border-slate-200"
            >
              Voltar
            </Button>
            <Button
              disabled={busy}
              onClick={() => void decide(declining ? 'decline' : 'accept')}
              className={cn(
                'rounded-xl text-white font-semibold',
                declining ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'
              )}
            >
              {busy ? 'Registrando…' : declining ? 'Recusar proposta' : 'Confirmar interesse'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal de Solicitação de Proposta (Telas 4 e 5 da Referência) */}
      <ProposalRequestModal
        isOpen={requestModalOpen}
        onClose={() => setRequestModalOpen(false)}
        targetSupplier={requestSupplier}
        targetCompanyId={requestCompanyId}
        defaultPower={requestDefaultPower}
        onSubmitted={async () => {
          await load();
        }}
        onSuccessNavigateChat={(supplierName) => {
          setRequestModalOpen(false);
          // Por ID da empresa quando disponível; nunca abre a conversa de outra empresa (G-NAV-09).
          const found = requestCompanyId
            ? proposals.find((p) => p.company.id === requestCompanyId)
            : proposals.find((p) => p.company.name.toLowerCase() === supplierName.toLowerCase());
          if (found) navigate(found.id, 'conversation');
          else navigate(null);
        }}
        onSuccessNavigateCompare={() => {
          setRequestModalOpen(false);
          if (compareIds.length >= 2) {
            navigate(null, 'compare');
          } else if ((activeProject?.proposals.filter(isProposalReceived).length ?? 0) >= 2) {
            // Só compara propostas recebidas do mesmo projeto (o backend recusa projetos misturados).
            const topIds = activeProject!.proposals
              .filter(isProposalReceived)
              .slice(0, 3)
              .map((p) => p.id);
            setCompareIds(topIds);
            const query = new URLSearchParams(params.toString());
            query.delete('proposal');
            query.set('view', 'compare');
            query.set('compare', topIds.join(','));
            router.push(pathname + '?' + query.toString(), { scroll: false });
          } else {
            navigate(null);
          }
        }}
        onSuccessNavigateHub={() => {
          setRequestModalOpen(false);
          navigate(null);
        }}
      />
    </section>
  );
}
