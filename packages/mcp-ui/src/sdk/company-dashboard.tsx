import React, { useState } from 'react';
import { sanitizeExternalHttpsUrl } from '../bridge/capabilities';
import { useHostBridge } from '../bridge/host-adapter';
import type {
  CompanyIdentity,
  IntelligenceEnvelopeMeta,
  IntelligenceMetric,
} from './contracts';
import {
  ActionPlanView,
  FormEditorView,
  MatrixPlotView,
  NetworkMapView,
  RankingBarsView,
  ScorecardExecutiveView,
  TrendTimelineView,
  type ActionPlanItem,
  type BarRankingItem,
  type MatrixPoint,
  type NetworkEdgeItem,
  type TimelinePoint,
} from './families';
import {
  ASCompanyIdentityRow,
  ASNumericValue,
  SDKWidgetShell,
} from './primitives';

/**
 * Spec 032 v0.3 — Company Dashboard Agentic SDK (CD00–CD13).
 * All 14 priority blueprints inherit ASWidgetBrandHeader, ASCompanyAvatar, ASEvidenceFooter,
 * read-only / human-confirmed safety guards, and strict tenant boundary states.
 */

export interface CompanyCopilotProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  briefingSummary: string;
  suggestions: readonly string[];
  actions: readonly ActionPlanItem[];
  onSelectQuery?: (query: string) => void;
  onRetry?: () => void;
}

export const CompanyCopilot: React.FC<CompanyCopilotProps> = ({
  meta,
  company,
  briefingSummary,
  suggestions,
  actions,
  onSelectQuery,
  onRetry,
}) => {
  const [selectedPrompt, setSelectedPrompt] = useState<string | null>(null);
  return (
    <SDKWidgetShell
      widgetId="CD00"
      moduleLabel="Copiloto da empresa"
      title="Copiloto da Empresa"
      subtitle="Resumo e ações sugeridas; nada é feito sem você"
      state={meta.state}
      stateReason={meta.state_reason}
      scope={meta.scope}
      sourceType={meta.source_type}
      dataAsOf={meta.data_as_of}
      methodology={meta.methodology}
      evidence={meta.evidence}
      limitations={meta.limitations}
      onRetry={onRetry}
    >
      <div className="as-sdk-stack">
        <ASCompanyIdentityRow company={company} size={40} subtitle={briefingSummary} />
        {suggestions.length > 0 ? (
          <div className="as-sdk-filter-bar" aria-label="Consultas sugeridas">
            {suggestions.map((q) => (
              <button
                key={q}
                type="button"
                className="as-sdk-btn as-sdk-btn-content"
                aria-pressed={selectedPrompt === q}
                onClick={() => {
                  setSelectedPrompt(q);
                  onSelectQuery?.(q);
                }}
              >
                {q}
              </button>
            ))}
          </div>
        ) : null}
        <ActionPlanView items={actions} />
      </div>
    </SDKWidgetShell>
  );
};

export interface CompanySuccessScoreProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  adoptionScore: IntelligenceMetric | null;
  dimensions: readonly IntelligenceMetric[];
  nextActions: readonly ActionPlanItem[];
  onRetry?: () => void;
}

export const CompanySuccessScore: React.FC<CompanySuccessScoreProps> = ({
  meta,
  company,
  adoptionScore,
  dimensions,
  nextActions,
  onRetry,
}) => {
  const showAdoption = Boolean(meta.methodology?.approved && adoptionScore);
  return (
    <SDKWidgetShell
      widgetId="CD01"
      moduleLabel="Inteligência de sucesso"
      title="Score de Adoção e Sucesso"
      subtitle="Uso dos recursos da plataforma pela empresa"
      state={meta.state}
      stateReason={meta.state_reason}
      scope={meta.scope}
      sourceType={meta.source_type}
      dataAsOf={meta.data_as_of}
      methodology={meta.methodology}
      evidence={meta.evidence}
      limitations={meta.limitations}
      onRetry={onRetry}
    >
      <div className="as-sdk-stack">
        <ASCompanyIdentityRow
          company={company}
          size={56}
          action={
            showAdoption && adoptionScore ? (
              <ASNumericValue
                value={adoptionScore.value}
                unit={adoptionScore.unit}
                status={adoptionScore.status}
                className="as-sdk-kpi-value"
              />
            ) : undefined
          }
        />
        <ScorecardExecutiveView metrics={dimensions} />
        {nextActions.length > 0 ? <ActionPlanView items={nextActions} /> : null}
      </div>
    </SDKWidgetShell>
  );
};

export interface SaaSROIIntelligenceProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  metrics: readonly IntelligenceMetric[];
  trend: readonly TimelinePoint[];
  onRetry?: () => void;
}

export const SaaSROIIntelligence: React.FC<SaaSROIIntelligenceProps> = ({
  meta,
  company,
  metrics,
  trend,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="CD02"
    moduleLabel="Inteligência de valor"
    title="Atribuição e Valor da Assinatura"
    subtitle="Receita atribuída e contatos registrados (receita bruta)"
    state={meta.state}
    stateReason={meta.state_reason}
    scope={meta.scope}
    sourceType={meta.source_type}
    dataAsOf={meta.data_as_of}
    methodology={meta.methodology}
    evidence={meta.evidence}
    limitations={meta.limitations}
    onRetry={onRetry}
  >
    <div className="as-sdk-stack">
      <ASCompanyIdentityRow company={company} size={40} />
      <ScorecardExecutiveView metrics={metrics} />
      <TrendTimelineView points={trend} unitLabel="Receita atribuída / contatos no período" />
    </div>
  </SDKWidgetShell>
);

export interface RankingIntelligenceProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  categoryName: string;
  positionMetric: IntelligenceMetric;
  factors: readonly BarRankingItem[];
  history: readonly TimelinePoint[];
  onRetry?: () => void;
}

export const RankingIntelligence: React.FC<RankingIntelligenceProps> = ({
  meta,
  company,
  categoryName,
  positionMetric,
  factors,
  history,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="CD03"
    moduleLabel="Inteligência de ranking"
    title={`Posição em ${categoryName}`}
    subtitle="Posição orgânica; patrocínio não muda o ranking"
    state={meta.state}
    stateReason={meta.state_reason}
    scope={meta.scope}
    sourceType={meta.source_type}
    dataAsOf={meta.data_as_of}
    methodology={meta.methodology}
    evidence={meta.evidence}
    limitations={meta.limitations}
    onRetry={onRetry}
  >
    <div className="as-sdk-stack">
      <ASCompanyIdentityRow
        company={company}
        size={40}
        subtitle={`Categoria: ${categoryName}`}
        action={
          <ASNumericValue
            value={positionMetric.value}
            unit={positionMetric.unit}
            status={positionMetric.status}
            displayText={positionMetric.display_text}
            delta={positionMetric.delta}
            deltaUnit="points"
            className="as-sdk-kpi-value"
          />
        }
      />
      <RankingBarsView items={factors} />
      <TrendTimelineView points={history} unitLabel="Histórico de posição observada" />
    </div>
  </SDKWidgetShell>
);

export interface BuyerJourneyGraphProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  journeys: readonly NetworkEdgeItem[];
  onRetry?: () => void;
}

export const BuyerJourneyGraph: React.FC<BuyerJourneyGraphProps> = ({
  meta,
  company,
  journeys,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="CD04"
    moduleLabel="Inteligência de compradores"
    title="Jornada e Atribuição de Compradores"
    subtitle="Da origem do visitante ao contato pela página da empresa"
    state={meta.state}
    stateReason={meta.state_reason}
    scope={meta.scope}
    sourceType={meta.source_type}
    dataAsOf={meta.data_as_of}
    methodology={meta.methodology}
    evidence={meta.evidence}
    limitations={meta.limitations}
    onRetry={onRetry}
  >
    <div className="as-sdk-stack">
      <ASCompanyIdentityRow company={company} size={40} />
      <NetworkMapView items={journeys} />
    </div>
  </SDKWidgetShell>
);

export interface ReviewCollectionCenterProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  metrics: readonly IntelligenceMetric[];
  channels: readonly BarRankingItem[];
  onRetry?: () => void;
}

export const ReviewCollectionCenter: React.FC<ReviewCollectionCenterProps> = ({
  meta,
  company,
  metrics,
  channels,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="CD05"
    moduleLabel="Coleta de avaliações"
    title="Central de Coleta de Avaliações"
    subtitle="Convites por link, QR e NFC e quantos viram avaliação"
    state={meta.state}
    stateReason={meta.state_reason}
    scope={meta.scope}
    sourceType={meta.source_type}
    dataAsOf={meta.data_as_of}
    methodology={meta.methodology}
    evidence={meta.evidence}
    limitations={meta.limitations}
    onRetry={onRetry}
  >
    <div className="as-sdk-stack">
      <ASCompanyIdentityRow company={company} size={40} />
      <ScorecardExecutiveView metrics={metrics} />
      <RankingBarsView items={channels} />
    </div>
  </SDKWidgetShell>
);

export interface ReputationActionCenterProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  metrics: readonly IntelligenceMetric[];
  pendingReviews: ReadonlyArray<{ id: string; authorLabel: string; rating: number; excerpt: string }>;
  onRetry?: () => void;
}

export const ReputationActionCenter: React.FC<ReputationActionCenterProps> = ({
  meta,
  company,
  metrics,
  pendingReviews,
  onRetry,
}) => {
  const [selectedReviewId, setSelectedReviewId] = useState(pendingReviews[0]?.id ?? '');
  const [draftReply, setDraftReply] = useState('');

  return (
    <SDKWidgetShell
      widgetId="CD06"
      moduleLabel="Gestão de reputação"
      title="Central de Reputação e Respostas"
      subtitle="Rascunho para você revisar antes de publicar"
      state={meta.state}
      stateReason={meta.state_reason}
      scope={meta.scope}
      sourceType={meta.source_type}
      dataAsOf={meta.data_as_of}
      methodology={meta.methodology}
      evidence={meta.evidence}
      limitations={meta.limitations}
      onRetry={onRetry}
    >
      <div className="as-sdk-stack">
        <ASCompanyIdentityRow company={company} size={40} />
        <ScorecardExecutiveView metrics={metrics} />
        {pendingReviews.length > 0 ? (
          <FormEditorView
            title="Rascunho de resposta humana"
            notice="Rascunho mantido somente em estado local até revisão explícita no painel."
          >
            <select
              aria-label="Selecionar avaliação"
              className="as-select"
              value={selectedReviewId}
              onChange={(e) => setSelectedReviewId(e.target.value)}
            >
              {pendingReviews.map((rev) => (
                <option key={rev.id} value={rev.id}>
                  {rev.authorLabel} — {rev.rating.toFixed(1)}★
                </option>
              ))}
            </select>
            <textarea
              aria-label="Rascunho da resposta"
              className="as-input"
              style={{ minHeight: '72px', padding: '8px 10px' }}
              placeholder="Escreva uma resposta objetiva e cordial..."
              value={draftReply}
              onChange={(e) => setDraftReply(e.target.value)}
            />
          </FormEditorView>
        ) : null}
      </div>
    </SDKWidgetShell>
  );
};

export interface LeadOpportunityMatrixProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  metrics: readonly IntelligenceMetric[];
  cohorts: readonly MatrixPoint[];
  onRetry?: () => void;
}

export const LeadOpportunityMatrix: React.FC<LeadOpportunityMatrixProps> = ({
  meta,
  company,
  metrics,
  cohorts,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="CD07"
    moduleLabel="Inteligência de oportunidades"
    title="Matriz de Oportunidades de Leads"
    subtitle="Grupos de contatos, sem dados pessoais"
    state={meta.state}
    stateReason={meta.state_reason}
    scope={meta.scope}
    sourceType={meta.source_type}
    dataAsOf={meta.data_as_of}
    methodology={meta.methodology}
    evidence={meta.evidence}
    limitations={meta.limitations}
    onRetry={onRetry}
  >
    <div className="as-sdk-stack">
      <ASCompanyIdentityRow company={company} size={40} />
      <ScorecardExecutiveView metrics={metrics} />
      <MatrixPlotView xAxisLabel="Prontidão" yAxisLabel="Potencial do projeto" points={cohorts} />
    </div>
  </SDKWidgetShell>
);

export interface ProposalIntelligenceProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  metrics: readonly IntelligenceMetric[];
  pipelineByState: readonly BarRankingItem[];
  onRetry?: () => void;
}

export const ProposalIntelligence: React.FC<ProposalIntelligenceProps> = ({
  meta,
  company,
  metrics,
  pipelineByState,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="CD08"
    moduleLabel="Inteligência de propostas"
    title="Inteligência de Propostas"
    subtitle="Situação, volume e taxas dos seus contatos"
    state={meta.state}
    stateReason={meta.state_reason}
    scope={meta.scope}
    sourceType={meta.source_type}
    dataAsOf={meta.data_as_of}
    methodology={meta.methodology}
    evidence={meta.evidence}
    limitations={meta.limitations}
    onRetry={onRetry}
  >
    <div className="as-sdk-stack">
      <ASCompanyIdentityRow company={company} size={40} />
      <ScorecardExecutiveView metrics={metrics} />
      <RankingBarsView items={pipelineByState} />
    </div>
  </SDKWidgetShell>
);

export interface BrandPageHealthAuditProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  completenessMetric: IntelligenceMetric;
  checklist: ReadonlyArray<{ id: string; section: string; complete: boolean; editUrl?: string | null }>;
  onRetry?: () => void;
}

export const BrandPageHealthAudit: React.FC<BrandPageHealthAuditProps> = ({
  meta,
  company,
  completenessMetric,
  checklist,
  onRetry,
}) => {
  const { openExternalUrl } = useHostBridge();
  return (
    <SDKWidgetShell
      widgetId="CD09"
      moduleLabel="Inteligência de marca"
      title="Auditoria da Brand Page"
      subtitle="Quanto de cada seção do perfil está preenchido"
      state={meta.state}
      stateReason={meta.state_reason}
      scope={meta.scope}
      sourceType={meta.source_type}
      dataAsOf={meta.data_as_of}
      methodology={meta.methodology}
      evidence={meta.evidence}
      limitations={meta.limitations}
      onRetry={onRetry}
    >
      <div className="as-sdk-stack">
        <ASCompanyIdentityRow
          company={company}
          size={40}
          action={
            <ASNumericValue
              value={completenessMetric.value}
              unit={completenessMetric.unit}
              status={completenessMetric.status}
              className="as-sdk-kpi-value"
            />
          }
        />
        <div className="as-sdk-stack" style={{ gap: '6px' }}>
          {checklist.map((item) => {
            const safeUrl = sanitizeExternalHttpsUrl(item.editUrl);
            return (
              <div key={item.id} className="as-sdk-card as-sdk-row as-sdk-between as-sdk-wrap">
                <span style={{ fontWeight: 500 }}>{item.section}</span>
                <div className="as-sdk-row">
                  <span className="as-sdk-pill" data-tone={item.complete ? 'verified' : 'warning'}>
                    {item.complete ? 'Completo' : 'Pendente'}
                  </span>
                  {safeUrl ? (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="as-sdk-btn"
                      onClick={(e) => {
                        e.preventDefault();
                        void openExternalUrl(safeUrl);
                      }}
                    >
                      Editar ↗
                    </a>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </SDKWidgetShell>
  );
};

export interface ProductPortfolioIntelligenceProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  metrics: readonly IntelligenceMetric[];
  skus: ReadonlyArray<{
    id: string;
    name: string;
    sku: string;
    status: string;
    interestCount: number | null;
  }>;
  onRetry?: () => void;
}

export const ProductPortfolioIntelligence: React.FC<ProductPortfolioIntelligenceProps> = ({
  meta,
  company,
  metrics,
  skus,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="CD10"
    moduleLabel="Inteligência de catálogo"
    title="Portfólio e Interesse em Produtos"
    subtitle="Produtos cadastrados e interesse observado"
    state={meta.state}
    stateReason={meta.state_reason}
    scope={meta.scope}
    sourceType={meta.source_type}
    dataAsOf={meta.data_as_of}
    methodology={meta.methodology}
    evidence={meta.evidence}
    limitations={meta.limitations}
    onRetry={onRetry}
  >
    <div className="as-sdk-stack">
      <ASCompanyIdentityRow company={company} size={40} />
      <ScorecardExecutiveView metrics={metrics} />
      <div className="as-comp-scroll">
        <table className="as-comp-table">
          <thead>
            <tr>
              <th scope="col">Produto / SKU</th>
              <th scope="col">Status</th>
              <th scope="col" data-num="true">Interesse</th>
            </tr>
          </thead>
          <tbody>
            {skus.map((item) => (
              <tr key={item.id}>
                <td>
                  <strong>{item.name}</strong> <span className="as-sdk-meta">({item.sku})</span>
                </td>
                <td>
                  <span className="as-sdk-pill">{item.status}</span>
                </td>
                <td data-num="true">
                  <ASNumericValue
                    value={item.interestCount}
                    unit="count"
                    status={item.interestCount === null ? 'unknown' : 'observed'}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  </SDKWidgetShell>
);

export interface GatedContentIntelligenceProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  metrics: readonly IntelligenceMetric[];
  materials: readonly BarRankingItem[];
  onRetry?: () => void;
}

export const GatedContentIntelligence: React.FC<GatedContentIntelligenceProps> = ({
  meta,
  company,
  metrics,
  materials,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="CD11"
    moduleLabel="Inteligência de conteúdo"
    title="Materiais e Conteúdo Técnico"
    subtitle="Downloads e contatos gerados por materiais"
    state={meta.state}
    stateReason={meta.state_reason}
    scope={meta.scope}
    sourceType={meta.source_type}
    dataAsOf={meta.data_as_of}
    methodology={meta.methodology}
    evidence={meta.evidence}
    limitations={meta.limitations}
    onRetry={onRetry}
  >
    <div className="as-sdk-stack">
      <ASCompanyIdentityRow company={company} size={40} />
      <ScorecardExecutiveView metrics={metrics} />
      <RankingBarsView items={materials} />
    </div>
  </SDKWidgetShell>
);

export interface AdsIntelligenceProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  paidMetrics: readonly IntelligenceMetric[];
  organicMetrics: readonly IntelligenceMetric[];
  onRetry?: () => void;
}

export const AdsIntelligence: React.FC<AdsIntelligenceProps> = ({
  meta,
  company,
  paidMetrics,
  organicMetrics,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="CD12"
    moduleLabel="Inteligência de anúncios"
    title="Campanhas Patrocinadas vs Orgânico"
    subtitle="Resultado patrocinado e orgânico, sempre separados"
    badgeText="Segregado: Pago vs Orgânico"
    badgeTone="accent"
    state={meta.state}
    stateReason={meta.state_reason}
    scope={meta.scope}
    sourceType={meta.source_type}
    dataAsOf={meta.data_as_of}
    methodology={meta.methodology}
    evidence={meta.evidence}
    limitations={meta.limitations}
    onRetry={onRetry}
  >
    <div className="as-sdk-stack">
      <ASCompanyIdentityRow company={company} size={40} />
      <h2 className="as-sdk-section-title">Campanhas Patrocinadas</h2>
      <ScorecardExecutiveView metrics={paidMetrics} />
      <h2 className="as-sdk-section-title">Desempenho Orgânico</h2>
      <ScorecardExecutiveView metrics={organicMetrics} />
    </div>
  </SDKWidgetShell>
);

export interface PlanEntitlementProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  planName: string;
  usageMetrics: readonly IntelligenceMetric[];
  features: ReadonlyArray<{ id: string; label: string; eligible: boolean | 'unknown' }>;
  onRetry?: () => void;
}

export const PlanEntitlement: React.FC<PlanEntitlementProps> = ({
  meta,
  company,
  planName,
  usageMetrics,
  features,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="CD13"
    moduleLabel="Inteligência de assinatura"
    title={`Plano Atual: ${planName}`}
    subtitle="Uso do seu plano e limites disponíveis"
    state={meta.state}
    stateReason={meta.state_reason}
    scope={meta.scope}
    sourceType={meta.source_type}
    dataAsOf={meta.data_as_of}
    methodology={meta.methodology}
    evidence={meta.evidence}
    limitations={meta.limitations}
    onRetry={onRetry}
  >
    <div className="as-sdk-stack">
      <ASCompanyIdentityRow company={company} size={40} subtitle={`Plano ativo: ${planName}`} />
      <ScorecardExecutiveView metrics={usageMetrics} />
      <div className="as-sdk-stack" style={{ gap: '6px' }}>
        {features.map((feat) => (
          <div key={feat.id} className="as-sdk-card as-sdk-row as-sdk-between">
            <span style={{ fontSize: '0.8125rem' }}>{feat.label}</span>
            <span
              className="as-sdk-pill"
              data-tone={
                feat.eligible === true ? 'verified' : feat.eligible === false ? 'danger' : 'neutral'
              }
            >
              {feat.eligible === true
                ? 'Habilitado'
                : feat.eligible === false
                  ? 'Bloqueado no plano'
                  : 'Não informado'}
            </span>
          </div>
        ))}
      </div>
    </div>
  </SDKWidgetShell>
);
