import React, { useState } from 'react';
import type { CompareIntegratorsPayload } from '../contracts/schemas';
import type {
  CompanyIdentity,
  IntelligenceEnvelopeMeta,
  IntelligenceMetric,
} from './contracts';
import {
  ActionPlanView,
  ComparisonMatrixView,
  FunnelStageView,
  MatrixPlotView,
  RadarBenchmarkView,
  RankingBarsView,
  ScorecardExecutiveView,
  TrendTimelineView,
  type ActionPlanItem,
  type BarRankingItem,
  type ComparisonRowData,
  type FunnelStep,
  type MatrixPoint,
  type RadarSeries,
  type TimelinePoint,
} from './families';
import {
  ASCompanyAvatar,
  ASCompanyIdentityRow,
  ASNumericValue,
  SDKWidgetShell,
} from './primitives';

/**
 * Spec 032 — Market Intelligence SDK (MI01–MI12).
 * Every widget renders ASWidgetBrandHeader + ASCompanyAvatar + ASEvidenceFooter,
 * separates unknown/null from zero, and never fabricates unapproved scores.
 */

export interface MarketQuadrantProps {
  meta: IntelligenceEnvelopeMeta;
  xAxisLabel: string;
  yAxisLabel: string;
  points: readonly MatrixPoint[];
  /** Linhas divisórias em 0–100 (mediana da coorte enviada pelo backend). */
  xMid?: number | null;
  yMid?: number | null;
  segments?: ReadonlyArray<{ id: string; label: string }>;
  onSegmentChange?: (segmentId: string) => void;
  onRetry?: () => void;
}

export const MarketQuadrant: React.FC<MarketQuadrantProps> = ({
  meta,
  xAxisLabel,
  yAxisLabel,
  points,
  xMid,
  yMid,
  segments = [],
  onSegmentChange,
  onRetry,
}) => {
  const [selectedSegment, setSelectedSegment] = useState(
    meta.scope?.segment_id ?? segments[0]?.id ?? 'all'
  );
  const methodologyUnapproved = meta.methodology ? !meta.methodology.approved : true;
  const resolvedState =
    meta.state === 'ready' && methodologyUnapproved ? 'insufficient' : meta.state;
  const resolvedReason =
    meta.state_reason ||
    (methodologyUnapproved
      ? 'Posicionamento em quadrante requer motor metodológico aprovado e snapshot versionado.'
      : null);

  return (
    <SDKWidgetShell
      widgetId="MI01"
      moduleLabel="Inteligência de mercado"
      title="Quadrante de Mercado"
      subtitle="Volume e nota de avaliações aprovadas por empresa"
      state={resolvedState}
      stateReason={resolvedReason}
      scope={meta.scope}
      sourceType={meta.source_type}
      dataAsOf={meta.data_as_of}
      methodology={meta.methodology}
      evidence={meta.evidence}
      limitations={meta.limitations}
      onRetry={onRetry}
      headerAction={
        segments.length > 0 ? (
          <select
            aria-label="Filtrar segmento"
            className="as-select"
            style={{ minHeight: '34px', width: 'auto', fontSize: '0.75rem' }}
            value={selectedSegment}
            onChange={(e) => {
              setSelectedSegment(e.target.value);
              onSegmentChange?.(e.target.value);
            }}
          >
            {segments.map((seg) => (
              <option key={seg.id} value={seg.id}>
                {seg.label}
              </option>
            ))}
          </select>
        ) : undefined
      }
    >
      <MatrixPlotView
        xAxisLabel={xAxisLabel}
        yAxisLabel={yAxisLabel}
        points={points}
        xMid={xMid ?? undefined}
        yMid={yMid ?? undefined}
      />
    </SDKWidgetShell>
  );
};

export interface CompetitiveRadarProps {
  meta: IntelligenceEnvelopeMeta;
  dimensions: ReadonlyArray<{ id: string; label: string; unit?: IntelligenceMetric['unit'] }>;
  series: readonly RadarSeries[];
  onRetry?: () => void;
}

export const CompetitiveRadar: React.FC<CompetitiveRadarProps> = ({
  meta,
  dimensions,
  series,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="MI02"
    moduleLabel="Inteligência competitiva"
    title="Radar Competitivo"
    subtitle="Comparação lado a lado de 2 ou 3 empresas"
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
    <RadarBenchmarkView dimensions={dimensions} series={series.slice(0, 3)} />
  </SDKWidgetShell>
);

export interface CompetitiveBattlecardProps {
  comparePayload?: CompareIntegratorsPayload | null;
  meta?: IntelligenceEnvelopeMeta;
  companies?: readonly CompanyIdentity[];
  rows?: readonly ComparisonRowData[];
  focalCompanyId?: number | null;
  onRetry?: () => void;
}

/**
 * MI03 — CompetitiveBattlecard (W1 priority slice).
 * Reuses the public CompareIntegratorsPayload directly without creating duplicate schemas.
 */
export const CompetitiveBattlecard: React.FC<CompetitiveBattlecardProps> = ({
  comparePayload,
  meta,
  companies: explicitCompanies,
  rows: explicitRows,
  focalCompanyId,
  onRetry,
}) => {
  const companies: CompanyIdentity[] = explicitCompanies
    ? [...explicitCompanies]
    : (comparePayload?.data.companies ?? []).map((c) => ({
        company_id: c.id,
        name: c.name,
        slug: c.slug,
        logo_url: c.logo_url ?? null,
        profile_url: c.profile_url,
        verification_state: c.verification_state,
      }));

  const rows: ComparisonRowData[] = explicitRows
    ? [...explicitRows]
    : comparePayload
      ? comparePayload.data.criteria_used.map((criterion) => {
          const rowMap = comparePayload.data.comparison_matrix[criterion] ?? {};
          const values: ComparisonRowData['values'] = {};
          for (const c of companies) {
            const raw = rowMap[String(c.company_id)];
            if (criterion === 'reputation' && raw && typeof raw === 'object') {
              const rep = raw as { total_approved?: number; average_rating?: number | null };
              const hasReviews = Number(rep.total_approved ?? 0) > 0 && rep.average_rating !== null;
              values[String(c.company_id)] = hasReviews
                ? {
                    value: rep.average_rating ?? null,
                    status: 'observed',
                    displayText: `${Number(rep.average_rating).toFixed(1)} (${rep.total_approved})`,
                  }
                : { value: null, status: 'unknown', displayText: 'Sem avaliações (0)' };
            } else if (raw === null || raw === undefined) {
              values[String(c.company_id)] = { value: null, status: 'unknown' };
            } else if (Array.isArray(raw)) {
              const label = raw
                .map((x) => (typeof x === 'object' && x && 'name' in x ? String((x as { name: unknown }).name) : String(x)))
                .slice(0, 3)
                .join(', ');
              values[String(c.company_id)] = {
                value: null,
                status: raw.length > 0 ? 'observed' : 'unknown',
                displayText: label || 'Não informado',
              };
            } else if (typeof raw === 'object') {
              const rec = raw as { city?: string; state?: string; states?: string[] };
              const txt = rec.city || rec.state
                ? [rec.city, rec.state].filter(Boolean).join(' – ')
                : Array.isArray(rec.states) && rec.states.length > 0
                  ? rec.states.join(', ')
                  : 'Não informado';
              values[String(c.company_id)] = {
                value: null,
                status: txt === 'Não informado' ? 'unknown' : 'observed',
                displayText: txt,
              };
            } else {
              values[String(c.company_id)] = {
                value: typeof raw === 'number' ? raw : null,
                status: 'observed',
                displayText: String(raw),
              };
            }
          }
          return {
            id: criterion,
            label:
              criterion === 'reputation'
                ? 'Reputação'
                : criterion === 'headquarters'
                  ? 'Sede'
                  : criterion === 'declared_coverage'
                    ? 'Cobertura declarada'
                    : criterion === 'categories'
                      ? 'Categorias'
                      : criterion === 'services'
                        ? 'Serviços'
                        : criterion,
            unit: criterion === 'reputation' ? 'score' : 'text',
            values,
          };
        })
      : [];

  const resolvedMeta: IntelligenceEnvelopeMeta = meta ?? {
    schema_version: '1.0.0',
    data_as_of: comparePayload?.data_as_of ?? new Date().toISOString(),
    source_type: comparePayload?.source_type ?? 'unknown',
    evidence: [],
    limitations: comparePayload?.limitations ?? [
      'Sem vencedor automático ou ordenação patrocinada; ausência de dado permanece explícita.',
    ],
    state: companies.length >= 2 ? 'ready' : 'empty',
    execution_enabled: false,
  };

  return (
    <SDKWidgetShell
      widgetId="MI03"
      moduleLabel="Inteligência de vendas"
      title="Battlecard Competitivo"
      subtitle="Comparação factual objetiva sem vencedor absoluto"
      state={resolvedMeta.state}
      stateReason={resolvedMeta.state_reason}
      scope={resolvedMeta.scope}
      sourceType={resolvedMeta.source_type}
      dataAsOf={resolvedMeta.data_as_of}
      methodology={resolvedMeta.methodology}
      evidence={resolvedMeta.evidence}
      limitations={resolvedMeta.limitations}
      onRetry={onRetry}
    >
      <ComparisonMatrixView
        companies={companies}
        rows={rows}
        focalCompanyId={focalCompanyId}
      />
    </SDKWidgetShell>
  );
};

export interface BuyerIntentRadarProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  metrics: readonly IntelligenceMetric[];
  signals: readonly BarRankingItem[];
  onRetry?: () => void;
}

export const BuyerIntentRadar: React.FC<BuyerIntentRadarProps> = ({
  meta,
  company,
  metrics,
  signals,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="MI04"
    moduleLabel="Inteligência de compradores"
    title="Radar de Intenção de Compra"
    subtitle="Sinais agregados de interesse, sem identificar pessoas"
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
      <RankingBarsView items={signals} />
    </div>
  </SDKWidgetShell>
);

export interface CompetitiveShareOfVoiceProps {
  meta: IntelligenceEnvelopeMeta;
  universeLabel: string;
  denominator: number;
  entries: readonly BarRankingItem[];
  onRetry?: () => void;
}

export const CompetitiveShareOfVoice: React.FC<CompetitiveShareOfVoiceProps> = ({
  meta,
  universeLabel,
  denominator,
  entries,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="MI05"
    moduleLabel="Inteligência de mercado"
    title="Participação na visibilidade"
    subtitle={`Universo: ${universeLabel} (não equivale a market share nacional)`}
    state={meta.state}
    stateReason={meta.state_reason}
    scope={meta.scope}
    sourceType={meta.source_type}
    dataAsOf={meta.data_as_of}
    methodology={meta.methodology}
    evidence={meta.evidence}
    limitations={meta.limitations}
    sampleSize={denominator}
    denominator={denominator}
    onRetry={onRetry}
  >
    <RankingBarsView items={entries} denominator={denominator} />
  </SDKWidgetShell>
);

export interface MarketOpportunityMatrixProps {
  meta: IntelligenceEnvelopeMeta;
  focalCompany?: CompanyIdentity | null;
  points: readonly MatrixPoint[];
  onRetry?: () => void;
}

export const MarketOpportunityMatrix: React.FC<MarketOpportunityMatrixProps> = ({
  meta,
  focalCompany,
  points,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="MI06"
    moduleLabel="Inteligência de expansão"
    title="Matriz de Oportunidade de Mercado"
    subtitle="Oferta de empresas versus procura na plataforma"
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
      {focalCompany ? <ASCompanyIdentityRow company={focalCompany} size={32} /> : null}
      <MatrixPlotView xAxisLabel="Oferta ativa" yAxisLabel="Demanda observada" points={points} />
    </div>
  </SDKWidgetShell>
);

export interface ProductValueMatrixProps {
  meta: IntelligenceEnvelopeMeta;
  equivalentClass: string;
  points: readonly MatrixPoint[];
  onRetry?: () => void;
}

export const ProductValueMatrix: React.FC<ProductValueMatrixProps> = ({
  meta,
  equivalentClass,
  points,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="MI07"
    moduleLabel="Inteligência de produtos"
    title="Matriz Valor vs Desempenho"
    subtitle={`Classe equivalente: ${equivalentClass}`}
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
    <MatrixPlotView xAxisLabel="Preço relativo" yAxisLabel="Desempenho documentado" points={points} />
  </SDKWidgetShell>
);

export interface AIVisibilityBenchmarkProps {
  meta: IntelligenceEnvelopeMeta;
  querySetId: string;
  modelHost: string;
  metrics: readonly IntelligenceMetric[];
  trend: readonly TimelinePoint[];
  companies: readonly CompanyIdentity[];
  onRetry?: () => void;
}

export const AIVisibilityBenchmark: React.FC<AIVisibilityBenchmarkProps> = ({
  meta,
  querySetId,
  modelHost,
  metrics,
  trend,
  companies,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="MI08"
    moduleLabel="Inteligência assistida"
    title="Benchmark de Visibilidade em IA"
    subtitle={`Amostra controlada: ${querySetId} · Host: ${modelHost}`}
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
      <div className="as-sdk-row as-sdk-wrap">
        {companies.map((c) => (
          <span key={c.company_id} className="as-sdk-pill">
            <ASCompanyAvatar company={c} size={32} decorative />
            <span>{c.name}</span>
          </span>
        ))}
      </div>
      <ScorecardExecutiveView metrics={metrics} />
      <TrendTimelineView points={trend} unitLabel="Menções / citações (%)" />
    </div>
  </SDKWidgetShell>
);

export interface ReputationBenchmarkProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  cohortName: string;
  metrics: readonly IntelligenceMetric[];
  rows: readonly ComparisonRowData[];
  cohortEntities: readonly CompanyIdentity[];
  onRetry?: () => void;
}

export const ReputationBenchmark: React.FC<ReputationBenchmarkProps> = ({
  meta,
  company,
  cohortName,
  metrics,
  rows,
  cohortEntities,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="MI09"
    moduleLabel="Inteligência de reputação"
    title="Benchmark de Reputação"
    subtitle={`Comparação da empresa frente à coorte: ${cohortName}`}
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
      <ASCompanyIdentityRow company={company} size={40} subtitle={`Coorte: ${cohortName}`} />
      <ScorecardExecutiveView metrics={metrics} />
      <ComparisonMatrixView
        companies={cohortEntities}
        rows={rows}
        focalCompanyId={company.company_id}
      />
    </div>
  </SDKWidgetShell>
);

export interface BrandGrowthIntelligenceProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  metrics: readonly IntelligenceMetric[];
  funnelSteps: readonly FunnelStep[];
  cohortLabel: string;
  onRetry?: () => void;
}

export const BrandGrowthIntelligence: React.FC<BrandGrowthIntelligenceProps> = ({
  meta,
  company,
  metrics,
  funnelSteps,
  cohortLabel,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="MI10"
    moduleLabel="Inteligência de crescimento"
    title="Inteligência de Crescimento da Marca"
    subtitle="Visitas e contatos gerados pela página da empresa"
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
      <FunnelStageView steps={funnelSteps} cohortLabel={cohortLabel} />
    </div>
  </SDKWidgetShell>
);

export interface SmartReviewsIntelligenceProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  metrics: readonly IntelligenceMetric[];
  channels: readonly BarRankingItem[];
  onRetry?: () => void;
}

export const SmartReviewsIntelligence: React.FC<SmartReviewsIntelligenceProps> = ({
  meta,
  company,
  metrics,
  channels,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="MI11"
    moduleLabel="Avaliações inteligentes"
    title="Inteligência de Coleta de Avaliações"
    subtitle="Convites por QR, NFC, link e WhatsApp, sem pedir nota alta"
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

export interface ExecutiveCompanyScorecardProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  compositeScore: IntelligenceMetric | null;
  dimensions: readonly IntelligenceMetric[];
  actions?: readonly ActionPlanItem[];
  onRetry?: () => void;
}

export const ExecutiveCompanyScorecard: React.FC<ExecutiveCompanyScorecardProps> = ({
  meta,
  company,
  compositeScore,
  dimensions,
  actions = [],
  onRetry,
}) => {
  const showComposite = Boolean(meta.methodology?.approved && compositeScore);
  return (
    <SDKWidgetShell
      widgetId="MI12"
      moduleLabel="Inteligência executiva"
      title="Scorecard Executivo da Empresa"
      subtitle="Dimensões verificadas e ações sugeridas com evidência"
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
            showComposite && compositeScore ? (
              <div className="as-sdk-card" style={{ padding: '8px 12px', textAlign: 'right' }}>
                <div className="as-sdk-meta">{compositeScore.label}</div>
                <ASNumericValue
                  value={compositeScore.value}
                  unit={compositeScore.unit}
                  status={compositeScore.status}
                  className="as-sdk-kpi-value"
                />
              </div>
            ) : (
              <span className="as-sdk-pill" data-tone="warning">
                Índice composto não publicado
              </span>
            )
          }
        />
        <ScorecardExecutiveView metrics={dimensions} />
        {actions.length > 0 ? <ActionPlanView items={actions} /> : null}
      </div>
    </SDKWidgetShell>
  );
};
