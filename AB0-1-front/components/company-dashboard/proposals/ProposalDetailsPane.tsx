'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  FileText,
  Download,
  Upload,
  Plus,
  CheckCircle2,
  AlertCircle,
  MapPin,
  Edit2,
  Eye,
  Loader2,
  Trash2,
  MessageSquare,
  Send,
  Check,
  SlidersHorizontal,
  MoreHorizontal,
  Info,
} from 'lucide-react';
import { companyMarketplaceProposalsApi, type MarketplaceProposal } from '@/lib/api';
import {
  getStatusInfo,
  formatBrlCurrency,
  type ProposalStudioTabId,
  type ProposalStudioState,
  type ProposalFormFieldConfig,
  ORIGINAL_PDF_TEMPLATES,
  buildProposalStudioState,
  serializeProposalStudioToTerms,
  getProposalApiErrorMessage,
  getProposalEventLabel,
  getProposalVersionStatusLabel,
  getMeetingTypeLabel,
  getMeetingStatusLabel,
} from '@/lib/proposals/domain';
import { cn } from '@/lib/utils';
import { Switch } from '@/components/ui/switch';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { ProposalSettingsStudio } from './ProposalSettingsStudio';
import { useCompanyProposalSettings } from './useCompanyProposalSettings';

interface ProposalDetailsPaneProps {
  proposal: MarketplaceProposal | null;
  companyId: number | string;
  onOpenEditor: (proposal: MarketplaceProposal) => void;
  onViewProposalModal: (proposal: MarketplaceProposal) => void;
  onCreateNewVersion: (proposal: MarketplaceProposal) => Promise<void>;
  onProposalUpdated: (updatedProposal: MarketplaceProposal) => void;
  onOpenChatMobile?: () => void;
  isCreatingVersion?: boolean;
  initialTab?: ProposalStudioTabId;
  onTabChange?: (tab: ProposalStudioTabId) => void;
}

const EDITABLE_STUDIO_TABS: ProposalStudioTabId[] = [
  'formulario',
  'template_pdf',
  'digital',
  'comercial',
];

export function ProposalDetailsPane({
  proposal,
  companyId,
  onOpenEditor,
  onViewProposalModal,
  onCreateNewVersion,
  onProposalUpdated,
  onOpenChatMobile,
  isCreatingVersion,
  initialTab = 'resumo',
  onTabChange,
}: ProposalDetailsPaneProps) {
  const router = useRouter();
  const [activeTab, setActiveTabState] = useState<ProposalStudioTabId>(initialTab);
  const railRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const positions = useRef<Partial<Record<ProposalStudioTabId, number>>>({});
  useEffect(() => {
    const rail = railRef.current;
    const selected = rail?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (rail && selected) {
      const bounds = rail.getBoundingClientRect();
      const tab = selected.getBoundingClientRect();
      if (tab.left < bounds.left) rail.scrollLeft += tab.left - bounds.left;
      else if (tab.right > bounds.right) rail.scrollLeft += tab.right - bounds.right;
    }
    if (panelRef.current) panelRef.current.scrollTop = positions.current[activeTab] ?? 0;
  }, [activeTab]);
  const setActiveTab = (tab: ProposalStudioTabId) => {
    if (panelRef.current) positions.current[activeTab] = panelRef.current.scrollTop;
    setActiveTabState(tab);
    onTabChange?.(tab);
  };
  const [documentToRemove, setDocumentToRemove] = useState<number | null>(null);
  const [isConfirmSendOpen, setIsConfirmSendOpen] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [showConfirmNewVersion, setShowConfirmNewVersion] = useState(false);
  const [isSendingProposal, setIsSendingProposal] = useState(false);

  // Proposal Studio state
  const currentVersion = proposal?.version;
  const companySettings = useCompanyProposalSettings(companyId);
  const [studioState, setStudioState] = useState<ProposalStudioState>(() =>
    buildProposalStudioState(currentVersion, companySettings)
  );
  const [isSavingStudio, setIsSavingStudio] = useState(false);
  const [studioSaveSuccess, setStudioSaveSuccess] = useState<string | null>(null);
  const [studioSaveError, setStudioSaveError] = useState<string | null>(null);
  const [isSettingsStudioOpen, setIsSettingsStudioOpen] = useState(false);

  // Add custom field modal/inline state
  const [isAddingField, setIsAddingField] = useState(false);
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<ProposalFormFieldConfig['type']>('text');
  const [newFieldRequired, setNewFieldRequired] = useState(false);

  // Expandable section editor states in PDF Template tab
  const [editingSection, setEditingSection] = useState<string | null>(null);

  // Sync studio state on proposal/version change
  useEffect(() => {
    setStudioState(buildProposalStudioState(currentVersion, companySettings));
  }, [currentVersion, companySettings]);

  if (!proposal) {
    return (
      <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center shadow-sm">
        <FileText className="h-10 w-10 text-slate-300 mb-3" />
        <h3 className="text-sm font-bold text-slate-800">Nenhuma proposta selecionada</h3>
        <p className="text-xs text-slate-500 mt-1 max-w-sm">
          Selecione uma proposta na lista ao lado para visualizar os detalhes comerciais, documentos
          técnicos e histórico.
        </p>
      </div>
    );
  }

  const statusInfo = getStatusInfo(proposal.status);
  const lead = proposal.lead;
  const isDraft = proposal.status === 'draft';
  const documents = currentVersion?.documents || [];
  const today = new Date();
  const localDate = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, "0"), String(today.getDate()).padStart(2, "0")].join("-");
  const validity = currentVersion?.valid_until || proposal.expires_at;
  const validityElapsed = !!validity && /^\d{4}-\d{2}-\d{2}/.test(validity) && validity.slice(0, 10) < localDate;

  // Salvar estado do Studio persistindo nos terms da versão
  const handleSaveStudio = async (
    updatedState: ProposalStudioState,
    message = 'Configurações salvas!'
  ) => {
    if (!isDraft) return;
    setIsSavingStudio(true);
    setStudioSaveSuccess(null);
    setStudioSaveError(null);
    try {
      const serializedTerms = serializeProposalStudioToTerms(updatedState, currentVersion?.terms);
      const response = await companyMarketplaceProposalsApi.update(
        proposal.id,
        {
          terms: serializedTerms,
          valid_until: updatedState.validityDate || currentVersion?.valid_until || null,
        },
        companyId
      );
      setStudioState(updatedState);
      onProposalUpdated(response.proposal);
      setStudioSaveSuccess(message);
      setTimeout(() => setStudioSaveSuccess(null), 3000);
    } catch (error) {
      setStudioSaveError(
        getProposalApiErrorMessage(
          error,
          'Não foi possível salvar as configurações. Tente novamente.'
        )
      );
    } finally {
      setIsSavingStudio(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentVersion) return;

    if (file.type !== 'application/pdf') {
      setDocError('Apenas arquivos em formato PDF são aceitos.');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setDocError('O arquivo deve ter no máximo 10MB.');
      return;
    }

    setUploadingDoc(true);
    setDocError(null);
    try {
      const response = await companyMarketplaceProposalsApi.uploadDocument(
        proposal.id,
        currentVersion.id,
        file,
        companyId
      );
      onProposalUpdated(response.proposal);
    } catch {
      setDocError('Erro ao enviar o documento PDF da proposta.');
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleRemoveDoc = async (documentId: number) => {
    if (!currentVersion) return;
    setDocError(null);
    try {
      const response = await companyMarketplaceProposalsApi.removeDocument(
        proposal.id,
        currentVersion.id,
        documentId,
        companyId
      );
      onProposalUpdated(response.proposal);
    } catch (error) {
      setDocError(getProposalApiErrorMessage(error, 'Não foi possível remover o documento.'));
    }
  };

  const handleSendProposal = async () => {
    setIsSendingProposal(true);
    setStudioSaveSuccess(null);
    setStudioSaveError(null);
    try {
      const response = await companyMarketplaceProposalsApi.send(proposal.id, companyId);
      onProposalUpdated(response.proposal);
      setStudioSaveSuccess('Proposta enviada ao comprador.');
    } catch (error) {
      setStudioSaveError(
        getProposalApiErrorMessage(
          error,
          'Não foi possível enviar a proposta. Confira itens ou PDF anexado, condições comerciais e validade futura.'
        )
      );
    } finally {
      setIsSendingProposal(false);
    }
  };

  // Tabs do Proposal Studio Enterprise A+++
  const studioTabs: Array<{ id: ProposalStudioTabId; label: string; badge?: string | number }> = [
    { id: 'resumo', label: 'Resumo' },
    { id: 'itens', label: 'Itens & Técnico' },
    { id: 'formulario', label: 'Formulário' },
    { id: 'template_pdf', label: 'Template PDF' },
    { id: 'digital', label: 'Proposta Digital' },
    { id: 'comercial', label: 'Condições Comerciais' },
    { id: 'docs', label: 'Documentos', badge: documents.length || undefined },
    { id: 'historico', label: 'Histórico', badge: proposal.versions?.length || undefined },
  ];

  return (
    <div data-testid="proposal-details-pane" className="flex min-h-0 min-w-0 flex-col h-full bg-background overflow-hidden rounded-xl border border-border">
      {/* Header Bar */}
      <div className="min-w-0 shrink-0 border-b border-border bg-background px-3 py-2 sm:px-4">
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <span className="min-w-0 break-all text-xs font-mono font-medium text-muted-foreground">
                {proposal.reference}
              </span>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold border',
                  statusInfo.bg,
                  statusInfo.text,
                  statusInfo.border
                )}
              >
                <span className={cn('h-1.5 w-1.5 rounded-full', statusInfo.dot)} />
                {statusInfo.label}
              </span>
              {currentVersion?.number && (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
                  v{currentVersion.number}
                </span>
              )}
            </div>

            <h2 className="mt-1 break-words text-lg font-semibold tracking-tight text-foreground sm:text-xl">
              {currentVersion?.title || 'Proposta comercial'}
            </h2>

            <div className="mt-1 flex flex-wrap items-center gap-y-1 gap-x-3 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">
                {lead?.name || 'Comprador sem nome'}
              </span>
              {lead?.email && <span className="min-w-0 break-all">{lead.email}</span>}
              {(lead?.city || lead?.state) && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-slate-400" />
                  {[lead.city, lead.state].filter(Boolean).join(' - ')}
                </span>
              )}
            </div>
          </div>

          {/* Action CTAs */}
          <div className="flex flex-wrap items-center gap-2">
            {proposal.conversation_id ? (
              <button
                type="button"
                onClick={() =>
                  router.push(`/dashboard/inbox?conversation_id=${proposal.conversation_id}`)
                }
                className="inline-flex items-center gap-1.5 min-h-12 rounded-lg border border-border bg-background px-2 text-xs font-medium text-foreground hover:bg-muted hover:text-blue-600 transition-colors shadow-sm"
                title="Abrir conversa com o lead na Central de Mensagens"
              >
                <MessageSquare className="h-4 w-4 text-blue-600" />
                <span>Abrir conversa</span>
              </button>
            ) : (
              <div
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-400 cursor-not-allowed select-none"
                title="Nenhuma conversa vinculada a esta proposta"
              >
                <MessageSquare className="h-4 w-4 text-slate-300" />
                <span>Sem conversa vinculada</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => onViewProposalModal(proposal)}
              className="inline-flex items-center gap-1.5 min-h-12 rounded-lg border border-border bg-background px-2 text-xs font-medium text-foreground hover:bg-muted transition-colors shadow-sm"
              title="Pré-visualizar proposta em PDF ou Digital"
            >
              <Eye className="h-4 w-4 text-slate-500" />
              <span>Pré-visualizar</span>
            </button>

            {isDraft ? (
              <>
                <button
                  type="button"
                  onClick={() => onOpenEditor(proposal)}
                  className="inline-flex items-center gap-1.5 min-h-12 rounded-lg border border-border bg-background px-2 text-xs font-medium text-foreground hover:bg-muted transition-colors shadow-sm"
                >
                  <Edit2 className="h-4 w-4 text-slate-500" />
                  <span>Editar rascunho</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsConfirmSendOpen(true)}
                  disabled={isSendingProposal}
                  className="inline-flex items-center gap-1.5 min-h-12 rounded-lg bg-primary px-3 py-1 text-xs font-medium text-primary-foreground shadow-sm hover:bg-blue-700 transition-colors disabled:opacity-50"
                >
                  {isSendingProposal ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span>Enviar proposta</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setShowConfirmNewVersion(true)}
                disabled={isCreatingVersion}
                className="hidden min-h-12 items-center gap-1.5 rounded-lg border border-border bg-background px-2 text-xs font-medium text-primary hover:bg-muted transition-colors disabled:opacity-50 lg:inline-flex"
              >
                {isCreatingVersion ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span>Criar nova versão</span>
              </button>
            )}
            {!isDraft && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" aria-label="Mais ações da proposta" className="flex min-h-12 min-w-12 items-center justify-center rounded-lg border border-border text-foreground focus-visible:ring-2 focus-visible:ring-ring lg:hidden"><MoreHorizontal className="h-5 w-5" aria-hidden="true" /></button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem disabled={isCreatingVersion} onSelect={() => setShowConfirmNewVersion(true)} className="min-h-12 gap-2"><Plus className="h-4 w-4" aria-hidden="true" /> Criar nova versão</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>

        {/* Notificações de Sucesso/Erro do Studio */}
        {studioSaveSuccess && (
          <div
            role="status"
            className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-bold text-emerald-800 animate-in fade-in"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{studioSaveSuccess}</span>
          </div>
        )}
        {studioSaveError && (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs font-bold text-rose-800 animate-in fade-in"
          >
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            <span>{studioSaveError}</span>
          </div>
        )}

        {/* Abas: quebram linha em vez de esconder itens em scroll horizontal oculto */}
        <div
          role="tablist"
          aria-label="Seções da proposta"
          ref={railRef} data-testid="proposal-studio-tab-rail" onKeyDown={event => {
            const index = studioTabs.findIndex(tab => tab.id === activeTab);
            const next = event.key === "ArrowRight" ? (index + 1) % studioTabs.length : event.key === "ArrowLeft" ? (index + studioTabs.length - 1) % studioTabs.length : event.key === "Home" ? 0 : event.key === "End" ? studioTabs.length - 1 : -1;
            if (next < 0) return;
            event.preventDefault();
            setActiveTab(studioTabs[next].id);
            railRef.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[next]?.focus({ preventScroll: true });
          }} className="mt-2 flex min-w-0 max-w-full flex-nowrap items-center gap-2 overflow-x-auto overscroll-x-contain border-t border-border"
        >
          {studioTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`proposal-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              tabIndex={activeTab === tab.id ? 0 : -1}
              aria-controls="proposal-tabpanel"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'inline-flex min-h-12 shrink-0 items-center gap-1 whitespace-nowrap border-b-2 px-2 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                activeTab === tab.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={cn(
                    'rounded-full px-1.5 text-xs font-bold',
                    activeTab === tab.id
                      ? 'bg-blue-200/80 text-blue-800'
                      : 'bg-slate-200/80 text-slate-700'
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Pane Scrollable Content */}
      <div
        id="proposal-tabpanel"
        role="tabpanel"
        aria-labelledby={`proposal-tab-${activeTab}`}
        ref={panelRef} data-testid="proposal-studio-panel" className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4 space-y-3"
      >
        {!isDraft && EDITABLE_STUDIO_TABS.includes(activeTab) && (
          <div
            role="note"
            className="flex items-start gap-2 rounded-lg border border-border bg-muted px-2 py-2 text-xs text-foreground"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>
              Esta proposta já foi enviada ao comprador e não pode ser alterada. Use{' '}
              <strong>Criar nova versão</strong> para editar o conteúdo.
            </span>
          </div>
        )}
        {/* ============================================================== */}
        {/* TAB 1: RESUMO                                                  */}
        {/* ============================================================== */}
        {activeTab === 'resumo' && (
          <div className="min-w-0 space-y-3">
            {/* Top Cards Grid */}
            <div className="grid min-w-0 grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-4">
              <div className="min-w-0 bg-background p-2.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Valor Total
                </span>
                <p className="mt-1 text-base sm:text-lg font-semibold tabular-nums text-foreground">
                  {proposal.total_cents ? formatBrlCurrency(proposal.total_cents) : 'A calcular'}
                </p>
              </div>

              <div className="min-w-0 bg-background p-2.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Validade
                </span>
                <p className="mt-1 text-xs sm:text-sm font-bold text-slate-800">
                  {proposal.expires_at || currentVersion?.valid_until
                    ? new Date(
                        proposal.expires_at || currentVersion?.valid_until || ''
                      ).toLocaleDateString('pt-BR')
                    : 'Não informada'}
                </p>
              </div>

              <div className="min-w-0 bg-background p-2.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Publicação
                </span>
                <p className="mt-1 text-xs sm:text-sm font-bold text-slate-800">
                  {proposal.published_at
                    ? new Date(proposal.published_at).toLocaleDateString('pt-BR')
                    : 'Em rascunho'}
                </p>
              </div>

              <div className="min-w-0 bg-background p-2.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Consumo Estimado
                </span>
                <p className="mt-1 text-xs sm:text-sm font-bold text-slate-800">
                  {lead?.monthly_kwh ? `${lead.monthly_kwh} kWh/mês` : 'Não informado'}
                </p>
              </div>
            </div>

            {/* Resumo da Proposta */}
            {currentVersion?.summary && (
              <div className="rounded-xl border border-slate-200/80 bg-white p-4 space-y-1.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Descrição e Escopo
                </h4>
                <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {currentVersion.summary}
                </p>
              </div>
            )}

            {/* Informações do Comprador */}
            <div className="rounded-xl border border-slate-200/80 bg-white p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Dados do Comprador / Solicitação
              </h4>
              <div className="grid gap-2 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-slate-400">Nome: </span>
                  <span className="font-semibold text-slate-800">
                    {lead?.name || 'Não informado'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">E-mail: </span>
                  <span className="font-semibold text-slate-800">
                    {lead?.email || 'Não informado'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Telefone: </span>
                  <span className="font-semibold text-slate-800">
                    {lead?.phone || 'Não informado'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Perfil: </span>
                  <span className="font-semibold text-slate-800">
                    {lead?.project_profile || 'Não informado'}
                  </span>
                </div>
                {lead?.address_full && (
                  <div className="sm:col-span-2">
                    <span className="text-slate-400">Endereço de instalação: </span>
                    <span className="font-semibold text-slate-800">{lead.address_full}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Timeline de Eventos Reais */}
            <div className="rounded-xl border border-slate-200/80 bg-white p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Timeline de Eventos
              </h4>
              {proposal.events && proposal.events.length > 0 ? (
                <div className="space-y-3 relative pl-4 border-l border-slate-200 ml-2">
                  {proposal.events.map((ev) => (
                    <div key={ev.id} className="relative text-xs">
                      <div className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-blue-600 ring-4 ring-white" />
                      <div className="font-bold text-slate-800">
                        {getProposalEventLabel(ev.event_type)}
                      </div>
                      <div className="text-xs text-slate-400">
                        {new Date(ev.occurred_at).toLocaleString('pt-BR')}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">Nenhum evento registrado até o momento.</p>
              )}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 2: ITENS & TÉCNICO                                         */}
        {/* ============================================================== */}
        {activeTab === 'itens' && (
          <div className="min-w-0 space-y-3">
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Lista de Itens, Equipamentos e Serviços
              </h4>
              {currentVersion?.items && currentVersion.items.length > 0 ? (
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50/80 font-bold text-slate-600">
                      <tr>
                        <th className="px-3.5 py-2.5">Item</th>
                        <th className="px-3.5 py-2.5">Tipo</th>
                        <th className="px-3.5 py-2.5 text-center">Qtd</th>
                        <th className="px-3.5 py-2.5 text-right">Valor Unitário</th>
                        <th className="px-3.5 py-2.5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {currentVersion.items.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/40">
                          <td className="px-3.5 py-2.5 font-medium text-slate-900">
                            {item.name}
                            {item.description && (
                              <p className="text-xs text-slate-400 mt-0.5">{item.description}</p>
                            )}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-500">
                            {item.kind === 'product' ? 'Equipamento' : 'Serviço'}
                          </td>
                          <td className="px-3.5 py-2.5 text-center text-slate-700 font-semibold">
                            {item.quantity || 1} {item.unit || 'un'}
                          </td>
                          <td className="px-3.5 py-2.5 text-right text-slate-700">
                            {formatBrlCurrency(item.unit_price_cents)}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-bold text-slate-900">
                            {formatBrlCurrency(
                              item.total_cents ||
                                (item.unit_price_cents || 0) * (item.quantity || 1)
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                  Nenhum item individual cadastrado nesta proposta.
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Condições e Termos Específicos
              </h4>
              {currentVersion?.terms && currentVersion.terms.length > 0 ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {currentVersion.terms.map((term, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3"
                    >
                      <span className="text-xs font-bold text-slate-500">{term.label}</span>
                      <p className="text-xs font-semibold text-slate-800 mt-0.5">{term.value}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                  Nenhum termo ou condição adicional especificado.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 3: FORMULÁRIO (2)                                          */}
        {/* ============================================================== */}
        {activeTab === 'formulario' && (
          <div className="min-w-0 space-y-3">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Construtor de Campos do Formulário
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ative ou desative os campos que serão solicitados e exibidos na proposta para o
                  comprador.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!isDraft} onClick={() => setIsAddingField(!isAddingField)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5 text-blue-600" />
                  <span>Adicionar Campo</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleSaveStudio(studioState, 'Formulário atualizado com sucesso!')
                  }
                  disabled={isSavingStudio || !isDraft}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700 disabled:opacity-50"
                >
                  {isSavingStudio ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  <span>Salvar Formulário</span>
                </button>
              </div>
            </div>

            {/* Adicionar Campo Personalizado Form Inline */}
            {isDraft && isAddingField && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-3 animate-in fade-in">
                <h4 className="text-xs font-bold uppercase tracking-wider text-blue-900">
                  Novo Campo Personalizado
                </h4>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="text-xs font-bold text-slate-700">Rótulo do Campo</label>
                    <input
                      type="text"
                      value={newFieldLabel}
                      onChange={(e) => setNewFieldLabel(e.target.value)}
                      placeholder="Ex.: Padrão de Entrada Bifásico"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700">Tipo de Dado</label>
                    <select
                      value={newFieldType}
                      onChange={(e) =>
                        setNewFieldType(e.target.value as ProposalFormFieldConfig['type'])
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                    >
                      <option value="text">Texto Curto</option>
                      <option value="number">Numérico</option>
                      <option value="currency">Valor Monetário (R$)</option>
                      <option value="boolean">Sim / Não (Booleano)</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2 pt-5">
                    <input
                      type="checkbox"
                      id="newFieldReq"
                      checked={newFieldRequired}
                      onChange={(e) => setNewFieldRequired(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <label htmlFor="newFieldReq" className="text-xs font-bold text-slate-700">
                      Obrigatório para o comprador
                    </label>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAddingField(false)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!newFieldLabel.trim()) return;
                      const customField: ProposalFormFieldConfig = {
                        id: `cust_${Date.now()}`,
                        key: newFieldLabel
                          .toLowerCase()
                          .replace(/\s+/g, '_')
                          .replace(/[^a-z0-9_]/g, ''),
                        label: newFieldLabel.trim(),
                        type: newFieldType,
                        category: 'personalizado',
                        enabled: true,
                        required: newFieldRequired,
                      };
                      setStudioState((prev) => ({
                        ...prev,
                        formFields: [...prev.formFields, customField],
                      }));
                      setNewFieldLabel('');
                      setIsAddingField(false);
                    }}
                    className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-bold text-white hover:bg-blue-700"
                  >
                    Inserir Campo
                  </button>
                </div>
              </div>
            )}

            {/* Lista de Campos do Formulário com Switches */}
            <div className="space-y-3">
              {Array.from(new Set(studioState.formFields.map(field => field.category))).map(category => (
                <section key={category} className="min-w-0 space-y-1">
                  <h4 className="px-1 text-xs font-medium capitalize text-muted-foreground">{category === 'imovel' ? 'Imóvel' : category === 'tecnico' ? 'Técnico' : category}</h4>
                  <div className="divide-y divide-border rounded-xl border border-border bg-background">
              {studioState.formFields.filter(field => field.category === category).map((field) => (
                <div
                  key={field.id}
                  className={cn(
                    'flex min-w-0 items-center gap-1.5 px-2 py-1 transition-colors',
                    field.enabled ? 'bg-background' : 'bg-muted/30'
                  )}
                >
                  <div data-testid="proposal-form-field-row" className="flex min-w-0 flex-1 items-center gap-2">
                    <Switch compact
                      checked={field.enabled}
                      disabled={!isDraft}
                      onCheckedChange={() => {
                        setStudioState((prev) => ({
                          ...prev,
                          formFields: prev.formFields.map((f) =>
                            f.id === field.id ? { ...f, enabled: !f.enabled } : f
                          ),
                        }));
                      }}
                      aria-label={`Solicitar campo ${field.label}`}
                    />

                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-medium text-foreground">{field.label}{field.required && <><span aria-hidden="true" className="ml-1 text-rose-700">*</span><span className="sr-only"> (Obrigatório)</span></>}</p>
                      {field.helperText && (
                        <p className="text-xs text-slate-500 mt-0.5">{field.helperText}</p>
                      )}
                    </div>
                  </div>

                  {isDraft && field.category === 'personalizado' && (
                    <button
                      type="button"
                      onClick={() => {
                        setStudioState((prev) => ({
                          ...prev,
                          formFields: prev.formFields.filter((f) => f.id !== field.id),
                        }));
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label={`Remover campo ${field.label}`} title="Remover campo personalizado"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
                  </div>
                </section>
              ))}
              {studioState.formFields.some(field => field.required) && <p className="text-xs text-muted-foreground">* Campo obrigatório para o comprador.</p>}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 4: TEMPLATE PDF (3)                                        */}
        {/* ============================================================== */}
        {activeTab === 'template_pdf' && (
          <div className="min-w-0 space-y-3">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Estúdio de Template e Identidade do PDF
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Escolha o modelo oficial Avalia Solar e personalize cores, seções modulares e
                  capas institucionais.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsSettingsStudioOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs hover:bg-slate-50 transition-colors"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
                  <span>Definições da Empresa</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleSaveStudio(studioState, 'Modelo e seções do PDF salvos com sucesso!')
                  }
                  disabled={isSavingStudio || !isDraft}
                  className="inline-flex items-center gap-1.5 min-h-12 rounded-lg bg-primary px-3 py-1 text-xs font-medium text-primary-foreground shadow-xs hover:bg-blue-700 disabled:opacity-50"
                >
                  {isSavingStudio ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  <span>Salvar Configurações do PDF</span>
                </button>
              </div>
            </div>

            {/* Modelos Oficiais Avalia Solar (5 opções) */}
            <div className="space-y-3">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                1. Selecione o Modelo Base Original
              </label>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {ORIGINAL_PDF_TEMPLATES.map((tmpl) => (
                  <button
                    type="button"
                    key={tmpl.id}
                    disabled={!isDraft}
                    aria-pressed={studioState.templateId === tmpl.id}
                    onClick={() => setStudioState((prev) => ({ ...prev, templateId: tmpl.id }))}
                    className={cn(
                      'cursor-pointer rounded-xl border p-4 text-left transition-all relative disabled:cursor-not-allowed',
                      studioState.templateId === tmpl.id
                        ? 'border-blue-600 bg-blue-50/30 ring-2 ring-blue-500/20 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">{tmpl.name}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
                        {tmpl.badge}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">{tmpl.tagline}</p>
                    <div className="mt-3 flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-400">
                      <span>{tmpl.recommendedFor}</span>
                      {studioState.templateId === tmpl.id && (
                        <CheckCircle2 className="h-4 w-4 text-blue-600" />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Identidade Visual: Cor Principal da Marca */}
            <div className="space-y-3 border-t border-slate-200/80 pt-5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                2. Cor Principal da Marca (Destaque em Cabeçalhos e Títulos)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                {['#0066FF', '#0F172A', '#0284C7', '#475569', '#D97706'].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    disabled={!isDraft}
                    aria-label={`Usar cor ${hex}`}
                    aria-pressed={studioState.mainColor.toLowerCase() === hex.toLowerCase()}
                    onClick={() => setStudioState((prev) => ({ ...prev, mainColor: hex }))}
                    className={cn(
                      'h-8 w-8 rounded-full border-2 transition-transform',
                      studioState.mainColor.toLowerCase() === hex.toLowerCase()
                        ? 'scale-110 border-slate-900 shadow-sm'
                        : 'border-white hover:scale-105'
                    )}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <div className="flex items-center gap-1.5 ml-2">
                  <label htmlFor="studio-main-color" className="text-xs text-slate-500">
                    Hex:
                  </label>
                  <input disabled={!isDraft}
                    id="studio-main-color"
                    type="text"
                    value={studioState.mainColor}
                    onChange={(e) =>
                      setStudioState((prev) => ({ ...prev, mainColor: e.target.value }))
                    }
                    className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-xs font-mono font-bold"
                  />
                </div>
              </div>
            </div>

            {/* Seções Modulares do PDF com Validação e Editores Expansíveis */}
            <div className="space-y-3 border-t border-slate-200/80 pt-5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                3. Seções Modulares do Documento PDF
              </label>

              {/* Seção Sobre a Empresa */}
              <div className="min-w-0 rounded-lg border border-border bg-background p-2 space-y-2">
                <div className="flex min-w-0 items-center justify-between gap-1">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Switch compact
                      checked={studioState.sectionAboutCompany}
                      disabled={!isDraft}
                      onCheckedChange={() =>
                        setStudioState((prev) => ({
                          ...prev,
                          sectionAboutCompany: !prev.sectionAboutCompany,
                        }))
                      }
                      aria-label="Exibir seção Sobre a empresa no PDF"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-900">Sobre a Empresa</span>
                      <p className="text-xs text-slate-500">
                        Apresenta o histórico e diferenciais técnicos do integrador
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditingSection(editingSection === 'about' ? null : 'about')}
                    className="min-h-12 min-w-12 shrink-0 rounded-lg px-1 text-xs font-medium text-primary hover:bg-muted"
                  >
                    {editingSection === 'about' ? 'Ocultar editor' : 'Editar texto'}
                  </button>
                </div>

                {editingSection === 'about' && (
                  <div className="pt-2">
                    <textarea readOnly={!isDraft}
                      rows={3}
                      value={studioState.sectionAboutCompanyContent}
                      onChange={(e) =>
                        setStudioState((prev) => ({
                          ...prev,
                          sectionAboutCompanyContent: e.target.value,
                        }))
                      }
                      placeholder="Descreva sua empresa, tempo de mercado e diferenciais..."
                      className="w-full rounded-lg border border-slate-300 p-2 text-xs leading-relaxed focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Seção Garantias */}
              <div className="min-w-0 rounded-lg border border-border bg-background p-2 space-y-2">
                <div className="flex min-w-0 items-center justify-between gap-1">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Switch compact
                      checked={studioState.sectionWarranties}
                      disabled={!isDraft}
                      onCheckedChange={() =>
                        setStudioState((prev) => ({
                          ...prev,
                          sectionWarranties: !prev.sectionWarranties,
                        }))
                      }
                      aria-label="Exibir seção Garantias no PDF"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-900">
                        Garantias Asseguradas
                      </span>
                      <p className="text-xs text-slate-500">
                        Garantias de módulos, inversores e instalação do integrador
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setEditingSection(editingSection === 'warranties' ? null : 'warranties')
                    }
                    className="min-h-12 min-w-12 shrink-0 rounded-lg px-1 text-xs font-medium text-primary hover:bg-muted"
                  >
                    {editingSection === 'warranties' ? 'Ocultar editor' : 'Editar texto'}
                  </button>
                </div>

                {editingSection === 'warranties' && (
                  <div className="pt-2">
                    <textarea readOnly={!isDraft}
                      rows={3}
                      value={studioState.sectionWarrantiesContent}
                      onChange={(e) =>
                        setStudioState((prev) => ({
                          ...prev,
                          sectionWarrantiesContent: e.target.value,
                        }))
                      }
                      placeholder="Especifique os prazos e termos de garantia..."
                      className="w-full rounded-lg border border-slate-300 p-2 text-xs leading-relaxed focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Seção Cronograma */}
              <div className="min-w-0 rounded-lg border border-border bg-background p-2 space-y-2">
                <div className="flex min-w-0 items-center justify-between gap-1">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Switch compact
                      checked={studioState.sectionSchedule}
                      disabled={!isDraft}
                      onCheckedChange={() =>
                        setStudioState((prev) => ({
                          ...prev,
                          sectionSchedule: !prev.sectionSchedule,
                        }))
                      }
                      aria-label="Exibir seção Cronograma no PDF"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-900">
                        Cronograma de Implantação
                      </span>
                      <p className="text-xs text-slate-500">
                        Passos desde a assinatura até a homologação na concessionária
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setEditingSection(editingSection === 'schedule' ? null : 'schedule')
                    }
                    className="min-h-12 min-w-12 shrink-0 rounded-lg px-1 text-xs font-medium text-primary hover:bg-muted"
                  >
                    {editingSection === 'schedule' ? 'Ocultar editor' : 'Editar texto'}
                  </button>
                </div>

                {editingSection === 'schedule' && (
                  <div className="pt-2">
                    <textarea readOnly={!isDraft}
                      rows={3}
                      value={studioState.sectionScheduleContent}
                      onChange={(e) =>
                        setStudioState((prev) => ({
                          ...prev,
                          sectionScheduleContent: e.target.value,
                        }))
                      }
                      placeholder="Passos e prazos de instalação e ligação..."
                      className="w-full rounded-lg border border-slate-300 p-2 text-xs leading-relaxed focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Seção Termos e Condições */}
              <div className="min-w-0 rounded-lg border border-border bg-background p-2 space-y-2">
                <div className="flex min-w-0 items-center justify-between gap-1">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Switch compact
                      checked={studioState.sectionTerms}
                      disabled={!isDraft}
                      onCheckedChange={() =>
                        setStudioState((prev) => ({
                          ...prev,
                          sectionTerms: !prev.sectionTerms,
                        }))
                      }
                      aria-label="Exibir seção Termos e condições no PDF"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-900">
                        Termos e Condições Comerciais
                      </span>
                      <p className="text-xs text-slate-500">
                        Cláusulas de responsabilidade e regras contratuais
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditingSection(editingSection === 'terms' ? null : 'terms')}
                    className="min-h-12 min-w-12 shrink-0 rounded-lg px-1 text-xs font-medium text-primary hover:bg-muted"
                  >
                    {editingSection === 'terms' ? 'Ocultar editor' : 'Editar texto'}
                  </button>
                </div>

                {editingSection === 'terms' && (
                  <div className="pt-2">
                    <textarea readOnly={!isDraft}
                      rows={3}
                      value={studioState.sectionTermsContent}
                      onChange={(e) =>
                        setStudioState((prev) => ({
                          ...prev,
                          sectionTermsContent: e.target.value,
                        }))
                      }
                      placeholder="Condições comerciais e técnicas..."
                      className="w-full rounded-lg border border-slate-300 p-2 text-xs leading-relaxed focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 5: PROPOSTA DIGITAL (4)                                    */}
        {/* ============================================================== */}
        {activeTab === 'digital' && (
          <div className="min-w-0 space-y-3">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Configurações da Proposta Digital Web
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Governa a experiência do comprador quando visualizar a proposta pelo smartphone ou
                  navegador.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  handleSaveStudio(studioState, 'Configurações digitais salvas com sucesso!')
                }
                disabled={isSavingStudio || !isDraft}
                className="inline-flex items-center gap-1.5 min-h-12 rounded-lg bg-primary px-3 py-1 text-xs font-medium text-primary-foreground shadow-xs hover:bg-blue-700 disabled:opacity-50"
              >
                {isSavingStudio ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                <span>Salvar Configurações Digitais</span>
              </button>
            </div>

            <div className="space-y-3">
              {/* Hero Banner Switch */}
              <div className="flex min-w-0 items-center justify-between rounded-lg border border-border bg-background p-2">
                <div className="flex items-center gap-3">
                  <Switch compact
                    checked={studioState.digitalHeroBanner}
                    disabled={!isDraft}
                    onCheckedChange={() =>
                      setStudioState((prev) => ({
                        ...prev,
                        digitalHeroBanner: !prev.digitalHeroBanner,
                      }))
                    }
                    aria-label="Exibir banner de destaque na proposta digital"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900">
                      Banner de Destaque (Hero)
                    </span>
                    <p className="text-xs text-slate-500">
                      Exibe cartão moderno com degradê da marca, valor e informações principais do
                      cliente
                    </p>
                  </div>
                </div>
              </div>

              {/* ROI & Payback Switch */}
              <div className="flex min-w-0 items-center justify-between rounded-lg border border-border bg-background p-2">
                <div className="flex items-center gap-3">
                  <Switch compact
                    checked={studioState.digitalDisplayRoi}
                    disabled={!isDraft}
                    onCheckedChange={() =>
                      setStudioState((prev) => ({
                        ...prev,
                        digitalDisplayRoi: !prev.digitalDisplayRoi,
                      }))
                    }
                    aria-label="Exibir payback estimado na proposta digital"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900">
                      Métricas de Retorno (Payback Estimado)
                    </span>
                    <p className="text-xs text-slate-500">
                      Apresenta estimativa transparente do tempo de retorno do investimento
                      fotovoltaico
                    </p>
                  </div>
                </div>
              </div>

              {/* Detalhes Técnicos Switch */}
              <div className="flex min-w-0 items-center justify-between rounded-lg border border-border bg-background p-2">
                <div className="flex items-center gap-3">
                  <Switch compact
                    checked={studioState.digitalProductConfigDetailed}
                    disabled={!isDraft}
                    onCheckedChange={() =>
                      setStudioState((prev) => ({
                        ...prev,
                        digitalProductConfigDetailed: !prev.digitalProductConfigDetailed,
                      }))
                    }
                    aria-label="Exibir detalhamento técnico dos equipamentos"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900">
                      Detalhamento Técnico de Equipamentos
                    </span>
                    <p className="text-xs text-slate-500">
                      Permite ao comprador ver marcas, modelos e garantias detalhadas de cada
                      equipamento
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-blue-900">
                  Visualização da Proposta Digital
                </h4>
                <p className="text-xs text-blue-700 mt-0.5">
                  Clique para conferir exatamente como o comprador interagirá com a proposta no
                  navegador.
                </p>
              </div>

              <button
                type="button"
                onClick={() => onViewProposalModal(proposal)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Abrir Prévia Digital</span>
              </button>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 6: CONDIÇÕES COMERCIAIS (5)                                */}
        {/* ============================================================== */}
        {activeTab === 'comercial' && (
          <div className="min-w-0 space-y-3">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Condições Comerciais e Formas de Pagamento
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure prazos de validade, regras de faturamento e descontos especiais
                  aplicados nesta proposta.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  handleSaveStudio(studioState, 'Condições comerciais salvas com sucesso!')
                }
                disabled={isSavingStudio || !isDraft}
                className="inline-flex items-center gap-1.5 min-h-12 rounded-lg bg-primary px-3 py-1 text-xs font-medium text-primary-foreground shadow-xs hover:bg-blue-700 disabled:opacity-50"
              >
                {isSavingStudio ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                <span>Salvar Condições</span>
              </button>
            </div>

            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <div className="min-w-0">
                <label htmlFor="studio-validity" className="text-xs font-bold text-slate-700">
                  Validade da Proposta
                </label>
                <input
                  id="studio-validity" readOnly={!isDraft} disabled={!isDraft}
                  type="date"
                  value={studioState.validityDate}
                  onChange={(e) =>
                    setStudioState((prev) => ({ ...prev, validityDate: e.target.value }))
                  }
                  className="mt-1 block min-w-0 w-full max-w-full min-h-12 rounded-lg border border-input bg-background px-2 py-1 text-base text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                />
                <p className="text-xs text-slate-400 mt-1">
                  Data limite para aprovação pelo comprador
                </p>
                {!isDraft && validityElapsed && <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-300">Prazo de validade encerrado.</p>}
              </div>

              <div>
                <label htmlFor="studio-payment" className="text-xs font-bold text-slate-700">
                  Formas de Pagamento Aceitas
                </label>
                <input
                  id="studio-payment" readOnly={!isDraft}
                  type="text"
                  value={studioState.paymentCondition}
                  onChange={(e) =>
                    setStudioState((prev) => ({ ...prev, paymentCondition: e.target.value }))
                  }
                  placeholder="Ex.: À vista via Pix ou financiamento bancário"
                  className="mt-1 block min-w-0 w-full max-w-full min-h-12 rounded-lg border border-input bg-background px-2 py-1 text-base text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                />
                <p className="text-xs text-slate-400 mt-1">
                  Exibido no documento PDF e na proposta web
                </p>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="studio-notes" className="text-xs font-bold text-slate-700">
                  Notas internas (visíveis só para sua equipe)
                </label>
                <textarea
                  id="studio-notes" readOnly={!isDraft}
                  rows={3}
                  value={studioState.commercialNotes}
                  onChange={(e) =>
                    setStudioState((prev) => ({ ...prev, commercialNotes: e.target.value }))
                  }
                  placeholder="Ex.: margem negociada, contato do decisor... Não aparece para o comprador."
                  className="mt-1 block min-w-0 w-full max-w-full rounded-lg border border-input bg-background p-2 text-base leading-relaxed text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              <div className="sm:col-span-2 flex min-w-0 items-center justify-between rounded-lg border border-border bg-background p-2">
                <div className="flex min-w-0 items-center gap-2">
                  <Switch compact
                    checked={studioState.displayConditionsOnDoc}
                    disabled={!isDraft}
                    onCheckedChange={() =>
                      setStudioState((prev) => ({
                        ...prev,
                        displayConditionsOnDoc: !prev.displayConditionsOnDoc,
                      }))
                    }
                    aria-label="Exibir condições de pagamento e validade no PDF"
                  />
                  <span className="text-xs font-bold text-slate-900">
                    Exibir condições de pagamento e validade no documento PDF impresso
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 7: DOCUMENTOS (PDF)                                        */}
        {/* ============================================================== */}
        {activeTab === 'docs' && (
          <div className="min-w-0 space-y-3">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-xs font-semibold text-slate-600">
                  Documentos Anexados (PDF da Proposta)
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Documentos vinculados à versão atual (v{currentVersion?.number || 1})
                </p>
              </div>

              {isDraft && (
                <label className="cursor-pointer inline-flex min-h-12 items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700 transition-colors">
                  <Upload className="h-4 w-4" />
                  <span>{uploadingDoc ? 'Enviando...' : 'Anexar PDF Próprio'}</span>
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={handleFileUpload}
                    disabled={uploadingDoc}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {docError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-medium text-rose-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{docError}</span>
              </div>
            )}

            {documents.length > 0 ? (
              <div className="space-y-2.5">
                {documents.map((doc) => {
                  const downloadUrl = companyMarketplaceProposalsApi.documentDownloadUrl(
                    proposal.id,
                    currentVersion?.id || 0,
                    doc.id,
                    companyId
                  );

                  return (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-sm"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {doc.filename || 'Documento da proposta'}
                          </p>
                          <p className="text-xs text-slate-400">
                            {doc.byte_size ? `${(doc.byte_size / 1024).toFixed(1)} KB` : 'PDF'}
                            {doc.created_at &&
                              ` · ${new Date(doc.created_at).toLocaleDateString('pt-BR')}`}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={downloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                        >
                          <Download className="h-3.5 w-3.5 text-slate-500" />
                          <span>Baixar</span>
                        </a>

                        {isDraft && (
                          <button
                            type="button"
                            onClick={() => setDocumentToRemove(doc.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                            title="Remover documento"
                            aria-label={`Remover ${doc.filename || 'documento'}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-400">
                <FileText className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                <p className="font-semibold text-slate-700">Nenhum documento PDF anexado</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Você pode anexar seu próprio PDF ou gerar usando o modelo oficial Avalia Solar.
                </p>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 8: HISTÓRICO                                               */}
        {/* ============================================================== */}
        {activeTab === 'historico' && (
          <div className="min-w-0 space-y-3">
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Versões Desta Proposta
              </h4>
              {proposal.versions && proposal.versions.length > 0 ? (
                <div className="space-y-2">
                  {proposal.versions.map((ver) => (
                    <div
                      key={ver.id}
                      className={cn(
                        'flex items-center justify-between rounded-xl border p-3.5 text-xs',
                        ver.id === currentVersion?.id
                          ? 'border-blue-500 bg-blue-50/30'
                          : 'border-slate-200 bg-white'
                      )}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">Versão {ver.number}</span>
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
                            {getProposalVersionStatusLabel(ver.status)}
                          </span>
                          {ver.id === currentVersion?.id && (
                            <span className="text-xs font-bold text-blue-700 bg-blue-100/60 px-1.5 py-0.5 rounded">
                              Atual
                            </span>
                          )}
                        </div>
                        <p className="text-slate-500 text-xs mt-0.5">{ver.title}</p>
                      </div>

                      <div className="text-right">
                        <span className="font-bold text-slate-900">
                          {formatBrlCurrency(ver.total_cents)}
                        </span>
                        <p className="text-xs text-slate-400">
                          {ver.published_at
                            ? new Date(ver.published_at).toLocaleDateString('pt-BR')
                            : 'Rascunho'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">Nenhuma versão anterior.</p>
              )}
            </div>

            {/* Reuniões Agendadas */}
            {proposal.meetings && proposal.meetings.length > 0 && (
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Reuniões Agendadas
                </h4>
                <div className="space-y-2">
                  {proposal.meetings.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-slate-200 p-3 text-xs bg-slate-50/50"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800">
                          {getMeetingTypeLabel(m.meeting_type)}
                        </span>
                        <span className="font-semibold text-slate-600">
                          {getMeetingStatusLabel(m.status)}
                        </span>
                      </div>
                      {m.scheduled_at && (
                        <p className="text-slate-500 text-xs mt-1">
                          Data: {new Date(m.scheduled_at).toLocaleString('pt-BR')}
                        </p>
                      )}
                      {m.notes && <p className="text-slate-600 text-xs mt-0.5">{m.notes}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Confirmação de nova versão */}
      <AlertDialog open={showConfirmNewVersion} onOpenChange={setShowConfirmNewVersion}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Criar nova versão da proposta?</AlertDialogTitle>
            <AlertDialogDescription>
              Será criado um rascunho (versão {(currentVersion?.number || 1) + 1}). A versão
              publicada continua intacta no histórico do comprador.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={isCreatingVersion}
              onClick={() => {
                void onCreateNewVersion(proposal);
              }}
            >
              Criar versão
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmação de envio ao comprador */}
      <AlertDialog open={isConfirmSendOpen} onOpenChange={setIsConfirmSendOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Enviar proposta ao comprador?</AlertDialogTitle>
            <AlertDialogDescription>
              A versão atual será publicada e ficará visível para {lead?.name || 'o comprador'}.
              Depois disso, alterações exigem uma nova versão.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleSendProposal()}>
              Enviar proposta
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmação de remoção de documento */}
      <AlertDialog
        open={documentToRemove !== null}
        onOpenChange={(open) => {
          if (!open) setDocumentToRemove(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover documento?</AlertDialogTitle>
            <AlertDialogDescription>
              O PDF será removido desta versão em rascunho. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (documentToRemove !== null) void handleRemoveDoc(documentToRemove);
                setDocumentToRemove(null);
              }}
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Configurações da empresa em diálogo acessível (Escape, foco preso, rótulo) */}
      <Dialog open={isSettingsStudioOpen} onOpenChange={setIsSettingsStudioOpen}>
        <DialogContent
          hideCloseButton
          className="flex h-[92dvh] w-[calc(100vw-1rem)] max-w-7xl flex-col gap-0 overflow-hidden rounded-xl p-0"
        >
          <DialogTitle className="sr-only">Modelos e configurações de propostas</DialogTitle>
          <ProposalSettingsStudio onClose={() => setIsSettingsStudioOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
