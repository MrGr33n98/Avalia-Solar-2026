import React, { useState } from 'react';
import { sanitizeExternalHttpsUrl } from '../bridge/capabilities';
import { useHostBridge } from '../bridge/host-adapter';
import type {
  CompanyIdentity,
  IntelligenceEnvelopeMeta,
  IntelligenceMetric,
} from './contracts';
import { calculateRevenueSimulation } from './domain';
import {
  ActionPlanView,
  ComparisonMatrixView,
  IntegrationStatusView,
  MatrixPlotView,
  RankingBarsView,
  ScorecardExecutiveView,
  SimulatorView,
  TrendTimelineView,
  type ActionPlanItem,
  type BarRankingItem,
  type ComparisonRowData,
  type IntegrationCheckItem,
  type MatrixPoint,
  type TimelinePoint,
} from './families';
import {
  ASCompanyAvatar,
  ASCompanyIdentityRow,
  ASNumericValue,
  SDKWidgetShell,
} from './primitives';

/**
 * Spec 032 v0.4 — Enterprise Intelligence UI SDK (9 Priority UI v2 Blueprints).
 */

export interface CompetitorGapIntelligenceProps {
  meta: IntelligenceEnvelopeMeta;
  focalCompany: CompanyIdentity;
  companies: readonly CompanyIdentity[];
  rows: readonly ComparisonRowData[];
  gaps: readonly ActionPlanItem[];
  onRetry?: () => void;
}

export const CompetitorGapIntelligence: React.FC<CompetitorGapIntelligenceProps> = ({
  meta,
  focalCompany,
  companies,
  rows,
  gaps,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="EI06"
    moduleLabel="Inteligência competitiva"
    title="Análise de lacunas competitivas"
    subtitle="Diferença para o melhor resultado entre empresas parecidas"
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
        company={focalCompany}
        size={40}
        subtitle="Empresa focal comparada com coorte equivalente"
      />
      <ComparisonMatrixView
        companies={companies}
        rows={rows}
        focalCompanyId={focalCompany.company_id}
      />
      {gaps.length > 0 ? <ActionPlanView items={gaps} /> : null}
    </div>
  </SDKWidgetShell>
);

export interface GrowthOpportunityPrioritizerProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  points: readonly MatrixPoint[];
  prioritizedActions: readonly ActionPlanItem[];
  onRetry?: () => void;
}

export const GrowthOpportunityPrioritizer: React.FC<GrowthOpportunityPrioritizerProps> = ({
  meta,
  company,
  points,
  prioritizedActions,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="EI11"
    moduleLabel="Inteligência de crescimento"
    title="Priorizador de Oportunidades de Crescimento"
    subtitle="Impacto estimado versus esforço de cada ação"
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
      <MatrixPlotView xAxisLabel="Esforço estimado" yAxisLabel="Impacto estimado" points={points} />
      <ActionPlanView items={prioritizedActions} />
    </div>
  </SDKWidgetShell>
);

export interface RevenueOpportunitySimulatorProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  initialVisits?: number | null;
  initialConversionRatePct?: number | null;
  initialCloseRatePct?: number | null;
  initialAverageTicketBrl?: number | null;
  onRetry?: () => void;
}

function parseOptionalNumber(raw: string): number | null {
  if (raw.trim() === '') return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

export const RevenueOpportunitySimulator: React.FC<RevenueOpportunitySimulatorProps> = ({
  meta,
  company,
  // Sem valores inventados: o que o backend não informa fica vazio para o usuário preencher.
  initialVisits = null,
  initialConversionRatePct = null,
  initialCloseRatePct = null,
  initialAverageTicketBrl = null,
  onRetry,
}) => {
  const [visits, setVisits] = useState<number | null>(initialVisits);
  const [conversionRatePct, setConversionRatePct] = useState<number | null>(initialConversionRatePct);
  const [closeRatePct, setCloseRatePct] = useState<number | null>(initialCloseRatePct);
  const [averageTicketBrl, setAverageTicketBrl] = useState<number | null>(initialAverageTicketBrl);

  const result = calculateRevenueSimulation({
    visits,
    conversionRatePct,
    closeRatePct,
    averageTicketBrl,
  });

  const handleReset = () => {
    setVisits(initialVisits);
    setConversionRatePct(initialConversionRatePct);
    setCloseRatePct(initialCloseRatePct);
    setAverageTicketBrl(initialAverageTicketBrl);
  };

  return (
    <SDKWidgetShell
      widgetId="EI16"
      moduleLabel="Inteligência de receita"
      title="Simulador de Oportunidade de Receita"
      subtitle="Vendas = visitas × conversão × fechamento"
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
        <SimulatorView
          onReset={handleReset}
          results={[
            {
              id: 'sim_contacts',
              label: 'Contatos estimados',
              value: result.contacts,
              unit: 'count',
              status: result.valid ? 'observed' : 'unknown',
            },
            {
              id: 'sim_sales',
              label: 'Vendas esperadas',
              value: result.expectedSales,
              unit: 'score',
              status: result.valid ? 'observed' : 'unknown',
            },
            {
              id: 'sim_revenue',
              label: 'Receita bruta estimada',
              value: result.grossRevenueBrl,
              unit: 'currency_brl',
              status: result.valid ? 'observed' : 'unknown',
            },
          ]}
          controls={
            <div className="as-sdk-kpi-grid" data-cols="2">
              <label className="as-sdk-stack" style={{ gap: '4px', fontSize: '0.75rem' }}>
                <span>Visitas mensais</span>
                <input
                  type="number"
                  min={0}
                  step={10}
                  className="as-input"
                  value={visits ?? ''}
                  placeholder="Informe"
                  onChange={(e) => setVisits(parseOptionalNumber(e.target.value))}
                />
              </label>
              <label className="as-sdk-stack" style={{ gap: '4px', fontSize: '0.75rem' }}>
                <span>Taxa de contato (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.1}
                  className="as-input"
                  value={conversionRatePct ?? ''}
                  placeholder="Informe"
                  onChange={(e) => setConversionRatePct(parseOptionalNumber(e.target.value))}
                />
              </label>
              <label className="as-sdk-stack" style={{ gap: '4px', fontSize: '0.75rem' }}>
                <span>Taxa de fechamento (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  className="as-input"
                  value={closeRatePct ?? ''}
                  placeholder="Informe"
                  onChange={(e) => setCloseRatePct(parseOptionalNumber(e.target.value))}
                />
              </label>
              <label className="as-sdk-stack" style={{ gap: '4px', fontSize: '0.75rem' }}>
                <span>Ticket médio (BRL)</span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  className="as-input"
                  value={averageTicketBrl ?? ''}
                  placeholder="Informe"
                  onChange={(e) => setAverageTicketBrl(parseOptionalNumber(e.target.value))}
                />
              </label>
            </div>
          }
          assumptions={[
            'Simulação linear sem arredondamento intermediário',
            'Cenário ilustrativo — não constitui garantia contratual de receita ou lucro',
          ]}
        />
      </div>
    </SDKWidgetShell>
  );
};

export interface ProductBCGMatrixProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  usesRealShareAndGrowth: boolean;
  points: readonly MatrixPoint[];
  onRetry?: () => void;
}

export const ProductBCGMatrix: React.FC<ProductBCGMatrixProps> = ({
  meta,
  company,
  usesRealShareAndGrowth,
  points,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="EI21"
    moduleLabel="Inteligência de produtos"
    title={usesRealShareAndGrowth ? 'Matriz BCG de Portfólio' : 'Matriz de Demanda e Adoção (Proxy)'}
    subtitle={
      usesRealShareAndGrowth
        ? 'Participação relativa e crescimento reais por linha de produto'
        : 'Sinais internos da plataforma (sem alegar participação de mercado nacional)'
    }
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
      <MatrixPlotView
        xAxisLabel={usesRealShareAndGrowth ? 'Participação relativa' : 'Demanda relativa na plataforma'}
        yAxisLabel={usesRealShareAndGrowth ? 'Crescimento observado' : 'Tendência de interesse'}
        points={points}
      />
    </div>
  </SDKWidgetShell>
);

export interface LostOpportunityIntelligenceProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  totalLost: number;
  withReasonCount: number;
  withoutReasonCount: number;
  reasons: readonly BarRankingItem[];
  recommendedActions: readonly ActionPlanItem[];
  onRetry?: () => void;
}

export const LostOpportunityIntelligence: React.FC<LostOpportunityIntelligenceProps> = ({
  meta,
  company,
  totalLost,
  withReasonCount,
  withoutReasonCount,
  reasons,
  recommendedActions,
  onRetry,
}) => {
  const reconciled = withReasonCount + withoutReasonCount === totalLost;
  return (
    <SDKWidgetShell
      widgetId="EI17"
      moduleLabel="Recuperação de receita"
      title="Inteligência de Oportunidades Perdidas"
      subtitle="Oportunidades perdidas e motivos registrados"
      badgeText={reconciled ? 'Totais reconciliados' : 'Divergência de reconciliação'}
      badgeTone={reconciled ? 'verified' : 'warning'}
      state={meta.state}
      stateReason={meta.state_reason}
      scope={meta.scope}
      sourceType={meta.source_type}
      dataAsOf={meta.data_as_of}
      methodology={meta.methodology}
      evidence={meta.evidence}
      limitations={meta.limitations}
      sampleSize={totalLost}
      denominator={totalLost}
      onRetry={onRetry}
    >
      <div className="as-sdk-stack">
        <ASCompanyIdentityRow company={company} size={40} />
        <ScorecardExecutiveView
          metrics={[
            { id: 'lost_total', label: 'Total perdidas', value: totalLost, unit: 'count', status: 'observed' },
            { id: 'lost_reason', label: 'Com motivo registrado', value: withReasonCount, unit: 'count', status: 'observed' },
            { id: 'lost_unknown', label: 'Sem motivo (desconhecido)', value: withoutReasonCount, unit: 'count', status: 'observed' },
          ]}
        />
        <RankingBarsView items={reasons} denominator={totalLost > 0 ? totalLost : null} />
        {recommendedActions.length > 0 ? <ActionPlanView items={recommendedActions} /> : null}
      </div>
    </SDKWidgetShell>
  );
};

export interface PartnerCandidate {
  company: CompanyIdentity;
  regionLabel: string;
  affinityScore: number | null;
  rationale: string;
  uncertaintyNote?: string | null;
}

export interface PartnerMatchIntelligenceProps {
  meta: IntelligenceEnvelopeMeta;
  focalCompany: CompanyIdentity;
  partners: readonly PartnerCandidate[];
  onRetry?: () => void;
}

export const PartnerMatchIntelligence: React.FC<PartnerMatchIntelligenceProps> = ({
  meta,
  focalCompany,
  partners,
  onRetry,
}) => {
  const { openExternalUrl } = useHostBridge();
  return (
    <SDKWidgetShell
      widgetId="EI26"
      moduleLabel="Inteligência de parceiros"
      title="Compatibilidade de Parceiros Comerciais"
      subtitle="Afinidade por região atendida e categoria"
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
        <ASCompanyIdentityRow company={focalCompany} size={40} subtitle="Empresa solicitante" />
        {partners.map((partner) => {
          const safeUrl = sanitizeExternalHttpsUrl(partner.company.profile_url);
          return (
            <div key={partner.company.company_id} className="as-sdk-card as-sdk-stack" style={{ gap: '6px' }}>
              <div className="as-sdk-row as-sdk-between as-sdk-wrap">
                <div className="as-sdk-row">
                  <ASCompanyAvatar company={partner.company} size={32} decorative />
                  <div>
                    <strong style={{ fontSize: '0.875rem' }}>{partner.company.name}</strong>
                    <div className="as-sdk-meta">{partner.regionLabel}</div>
                  </div>
                </div>
                <div className="as-sdk-row">
                  <ASNumericValue
                    value={partner.affinityScore}
                    unit="percent"
                    status={partner.affinityScore === null ? 'unknown' : 'observed'}
                  />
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
                      Perfil ↗
                    </a>
                  ) : null}
                </div>
              </div>
              <p className="as-sdk-meta">{partner.rationale}</p>
              {partner.uncertaintyNote ? (
                <div className="as-sdk-disclaimer">{partner.uncertaintyNote}</div>
              ) : null}
            </div>
          );
        })}
      </div>
    </SDKWidgetShell>
  );
};

export interface SubscriptionValueReportProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  headlineMetric: IntelligenceMetric;
  kpis: readonly IntelligenceMetric[];
  trend: readonly TimelinePoint[];
  onRetry?: () => void;
}

export const SubscriptionValueReport: React.FC<SubscriptionValueReportProps> = ({
  meta,
  company,
  headlineMetric,
  kpis,
  trend,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="EI46"
    moduleLabel="Valor da assinatura"
    title="Relatório de Valor da Assinatura"
    subtitle="Recursos usados e retorno atribuído no período"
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
            value={headlineMetric.value}
            unit={headlineMetric.unit}
            status={headlineMetric.status}
            className="as-sdk-kpi-value"
          />
        }
      />
      <ScorecardExecutiveView metrics={kpis} />
      <TrendTimelineView points={trend} unitLabel="Evolução do uso e atribuição no período" />
    </div>
  </SDKWidgetShell>
);

export interface AIAgentReadinessAuditProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  readinessScore: IntelligenceMetric | null;
  checks: readonly IntegrationCheckItem[];
  onRetry?: () => void;
}

export const AIAgentReadinessAudit: React.FC<AIAgentReadinessAuditProps> = ({
  meta,
  company,
  readinessScore,
  checks,
  onRetry,
}) => {
  const showScore = Boolean(meta.methodology?.approved && readinessScore);
  return (
    <SDKWidgetShell
      widgetId="EI36"
      moduleLabel="Comércio assistido"
      title="Auditoria de Prontidão para Agentes IA"
      subtitle="Requisitos do perfil para aparecer em assistentes de IA"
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
            showScore && readinessScore ? (
              <ASNumericValue
                value={readinessScore.value}
                unit={readinessScore.unit}
                status={readinessScore.status}
                className="as-sdk-kpi-value"
              />
            ) : (
              <span className="as-sdk-pill" data-tone="warning">
                Checklist sem score composto
              </span>
            )
          }
        />
        <IntegrationStatusView checks={checks} />
      </div>
    </SDKWidgetShell>
  );
};

export interface AnnualBusinessReviewProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  performanceMetrics: readonly IntelligenceMetric[];
  marketMetrics: readonly IntelligenceMetric[];
  reputationMetrics: readonly IntelligenceMetric[];
  executivePlan: readonly ActionPlanItem[];
  onRetry?: () => void;
}

export const AnnualBusinessReview: React.FC<AnnualBusinessReviewProps> = ({
  meta,
  company,
  performanceMetrics,
  marketMetrics,
  reputationMetrics,
  executivePlan,
  onRetry,
}) => {
  const [activeTab, setActiveTab] = useState<'performance' | 'market' | 'reputation'>('performance');
  const activeMetrics =
    activeTab === 'performance'
      ? performanceMetrics
      : activeTab === 'market'
        ? marketMetrics
        : reputationMetrics;

  return (
    <SDKWidgetShell
      widgetId="EI50"
      moduleLabel="Revisão executiva"
      title="Revisão Executiva de Negócio"
      subtitle="Resumo do período e próximos passos sugeridos"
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
        <ASCompanyIdentityRow company={company} size={56} />
        <div className="as-sdk-filter-bar" role="tablist" aria-label="Dimensões da revisão">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'performance'}
            className="as-sdk-btn"
            onClick={() => setActiveTab('performance')}
          >
            Performance
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'market'}
            className="as-sdk-btn"
            onClick={() => setActiveTab('market')}
          >
            Mercado
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'reputation'}
            className="as-sdk-btn"
            onClick={() => setActiveTab('reputation')}
          >
            Reputação
          </button>
        </div>
        <ScorecardExecutiveView metrics={activeMetrics} />
        <ActionPlanView items={executivePlan} />
      </div>
    </SDKWidgetShell>
  );
};
