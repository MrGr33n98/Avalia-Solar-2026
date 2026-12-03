import React, { useState } from 'react';
import { sanitizeExternalHttpsUrl } from '../bridge/capabilities';
import { useHostBridge } from '../bridge/host-adapter';
import {
  calculateQuoteMetrics,
  sanitizeQuoteText,
  type CompanyIdentity,
  type IntelligenceEnvelopeMeta,
  type IntelligenceMetric,
} from './contracts';
import {
  ComparisonMatrixView,
  FormEditorView,
  IntegrationStatusView,
  ScorecardExecutiveView,
  type ComparisonRowData,
  type IntegrationCheckItem,
} from './families';
import {
  ASCompanyAvatar,
  ASCompanyIdentityRow,
  ASNumericValue,
  SDKWidgetShell,
} from './primitives';

/**
 * Spec 032 v0.5 — Public Commerce UI SDK (Seven Selected Widgets: PC01–PC07).
 * Strictly honors allowlisted public fields, isolated private session for quote analysis,
 * explicit unknown vs uncertified/zero states, and zero sponsor bias.
 */

/* PC01 — SmartCompanyMatch */
export interface MatchCandidate {
  company: CompanyIdentity;
  regionCoverage: string;
  criteriaMatched: readonly string[];
  scoreOrReason: string;
  missingCriteria: readonly string[];
}

export interface SmartCompanyMatchProps {
  meta: IntelligenceEnvelopeMeta;
  criteriaQuery: string;
  candidates: readonly MatchCandidate[];
  onRetry?: () => void;
}

export const SmartCompanyMatch: React.FC<SmartCompanyMatchProps> = ({
  meta,
  criteriaQuery,
  candidates,
  onRetry,
}) => {
  const { openExternalUrl } = useHostBridge();
  return (
    <SDKWidgetShell
      widgetId="PC01"
      moduleLabel="Public Discovery"
      title="Correspondência Inteligente de Empresas"
      subtitle={`Critérios ativos: ${criteriaQuery} (sem ordenação patrocinada ou vencedor absoluto)`}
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
        {candidates.map((cand) => {
          const safeUrl = sanitizeExternalHttpsUrl(cand.company.profile_url);
          return (
            <div key={cand.company.company_id} className="as-sdk-card as-sdk-stack" style={{ gap: '8px' }}>
              <ASCompanyIdentityRow
                company={cand.company}
                size={40}
                subtitle={`Cobertura: ${cand.regionCoverage}`}
                action={
                  safeUrl ? (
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
                      Ver perfil ↗
                    </a>
                  ) : undefined
                }
              />
              <div className="as-sdk-row as-sdk-wrap" style={{ gap: '6px' }}>
                {cand.criteriaMatched.map((c) => (
                  <span key={c} className="as-sdk-pill" data-tone="verified">
                    ✓ {c}
                  </span>
                ))}
                {cand.missingCriteria.map((m) => (
                  <span key={m} className="as-sdk-pill">
                    Não informado: {m}
                  </span>
                ))}
              </div>
              <p className="as-sdk-meta">{cand.scoreOrReason}</p>
            </div>
          );
        })}
      </div>
    </SDKWidgetShell>
  );
};

/* PC02 — ProductPassport */
export interface ProductPassportProps {
  meta: IntelligenceEnvelopeMeta;
  manufacturer: CompanyIdentity;
  productName: string;
  sku: string;
  categoryLabel: string;
  specs: readonly IntelligenceMetric[];
  publicQrDeepLink?: string | null;
  documents: ReadonlyArray<{ id: string; title: string; url: string | null }>;
  onRetry?: () => void;
}

export const ProductPassport: React.FC<ProductPassportProps> = ({
  meta,
  manufacturer,
  productName,
  sku,
  categoryLabel,
  specs,
  publicQrDeepLink,
  documents,
  onRetry,
}) => {
  const { openExternalUrl } = useHostBridge();
  const safeQrUrl = sanitizeExternalHttpsUrl(publicQrDeepLink);

  return (
    <SDKWidgetShell
      widgetId="PC02"
      moduleLabel="Product Passport"
      title={productName}
      subtitle={`SKU público: ${sku} · ${categoryLabel} (sem dados de proprietário ou serial privado)`}
      badgeText="Passaporte Público SKU"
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
        <ASCompanyIdentityRow
          company={manufacturer}
          size={40}
          subtitle={`Fabricante oficial · SKU ${sku}`}
          action={
            safeQrUrl ? (
              <a
                href={safeQrUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="as-sdk-btn"
                onClick={(e) => {
                  e.preventDefault();
                  void openExternalUrl(safeQrUrl);
                }}
              >
                Deep link QR público ↗
              </a>
            ) : undefined
          }
        />
        <ScorecardExecutiveView metrics={specs} />
        {documents.length > 0 ? (
          <div className="as-sdk-row as-sdk-wrap" style={{ gap: '6px' }}>
            {documents.map((doc) => {
              const safeDoc = sanitizeExternalHttpsUrl(doc.url);
              return safeDoc ? (
                <a
                  key={doc.id}
                  href={safeDoc}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="as-sdk-btn"
                  onClick={(e) => {
                    e.preventDefault();
                    void openExternalUrl(safeDoc);
                  }}
                >
                  {doc.title} ↗
                </a>
              ) : (
                <span key={doc.id} className="as-sdk-pill">
                  {doc.title} (link indisponível)
                </span>
              );
            })}
          </div>
        ) : null}
      </div>
    </SDKWidgetShell>
  );
};

/* PC03 — SolarQuoteAnalyzer (isolated private user session, untrusted text sanitization, no auto-sharing) */
export interface SolarQuoteAnalyzerProps {
  meta: IntelligenceEnvelopeMeta;
  identifiedBrands?: readonly CompanyIdentity[];
  initialTotalValueBrl?: number | null;
  initialPowerKwp?: number | null;
  initialRawNotes?: string;
  checklist: readonly IntegrationCheckItem[];
  onConfirmExtraction?: (confirmed: { totalValueBrl: number | null; powerKwp: number | null }) => void;
  onRetry?: () => void;
}

export const SolarQuoteAnalyzer: React.FC<SolarQuoteAnalyzerProps> = ({
  meta,
  identifiedBrands = [],
  initialTotalValueBrl = null,
  initialPowerKwp = null,
  initialRawNotes = '',
  checklist,
  onConfirmExtraction,
  onRetry,
}) => {
  const [totalValueInput, setTotalValueInput] = useState(
    initialTotalValueBrl !== null ? String(initialTotalValueBrl) : ''
  );
  const [powerKwpInput, setPowerKwpInput] = useState(
    initialPowerKwp !== null ? String(initialPowerKwp) : ''
  );
  const [rawNotes, setRawNotes] = useState(() =>
    initialRawNotes ? sanitizeQuoteText(initialRawNotes) : ''
  );
  const [confirmed, setConfirmed] = useState(false);

  const parsedValue = totalValueInput.trim() === '' ? null : Number(totalValueInput);
  const parsedPower = powerKwpInput.trim() === '' ? null : Number(powerKwpInput);

  const metrics = calculateQuoteMetrics(parsedValue, parsedPower);
  const sanitizedSummary = rawNotes.trim() ? sanitizeQuoteText(rawNotes) : '';

  return (
    <SDKWidgetShell
      widgetId="PC03"
      moduleLabel="Quote Analyzer"
      title="Analisador Privado de Orçamento Solar"
      subtitle="Análise documental isolada na sessão — sem envio automático ou venda de leads"
      badgeText="Sessão privada isolada"
      badgeTone="verified"
      state={meta.state}
      stateReason={meta.state_reason}
      scope={meta.scope}
      sourceType="private_user_session"
      dataAsOf={meta.data_as_of}
      methodology={meta.methodology}
      evidence={meta.evidence}
      limitations={meta.limitations}
      onRetry={onRetry}
    >
      <div className="as-sdk-stack">
        {identifiedBrands.length > 0 ? (
          <div className="as-sdk-row as-sdk-wrap">
            {identifiedBrands.map((brand) => (
              <span key={brand.company_id} className="as-sdk-pill">
                <ASCompanyAvatar company={brand} size={24} decorative />
                <span>{brand.name}</span>
              </span>
            ))}
          </div>
        ) : null}

        <ScorecardExecutiveView
          metrics={[
            {
              id: 'quote_total',
              label: 'Valor total informado',
              value: parsedValue !== null && Number.isFinite(parsedValue) ? parsedValue : null,
              unit: 'currency_brl',
              status: parsedValue !== null && Number.isFinite(parsedValue) ? 'observed' : 'unknown',
            },
            {
              id: 'quote_power',
              label: 'Potência do sistema',
              value: parsedPower !== null && Number.isFinite(parsedPower) && parsedPower > 0 ? parsedPower : null,
              unit: 'kwp',
              status: parsedPower !== null && Number.isFinite(parsedPower) && parsedPower > 0 ? 'observed' : 'unknown',
            },
            {
              id: 'quote_unit_price',
              label: 'Custo unitário (R$/kWp)',
              value: metrics.pricePerKwpBrl,
              unit: 'brl_per_kwp',
              status: metrics.pricePerKwpBrl !== null ? 'observed' : 'unknown',
            },
          ]}
        />

        <FormEditorView
          title="Revisão e confirmação manual dos dados extraídos"
          notice="Conteúdo textual é tratado apenas como dado (PII e instruções externas neutralizadas). Nenhum dado é publicado no catálogo."
        >
          <div className="as-sdk-kpi-grid" data-cols="2">
            <label className="as-sdk-stack" style={{ gap: '4px', fontSize: '0.75rem' }}>
              <span>Valor total (BRL)</span>
              <input
                type="number"
                min={0}
                className="as-input"
                value={totalValueInput}
                onChange={(e) => {
                  setConfirmed(false);
                  setTotalValueInput(e.target.value);
                }}
              />
            </label>
            <label className="as-sdk-stack" style={{ gap: '4px', fontSize: '0.75rem' }}>
              <span>Potência instalada (kWp)</span>
              <input
                type="number"
                min={0}
                step={0.1}
                className="as-input"
                value={powerKwpInput}
                onChange={(e) => {
                  setConfirmed(false);
                  setPowerKwpInput(e.target.value);
                }}
              />
            </label>
          </div>

          <label className="as-sdk-stack" style={{ gap: '4px', fontSize: '0.75rem' }}>
            <span>Trecho ou itens da proposta (sanitizados na sessão)</span>
            <textarea
              className="as-input"
              style={{ minHeight: '68px', padding: '8px 10px' }}
              value={rawNotes}
              onChange={(e) => setRawNotes(e.target.value)}
            />
          </label>

          {sanitizedSummary ? (
            <div className="as-sdk-disclaimer" data-testid="sanitized-quote-preview">
              <strong>Prévia sanitizada:</strong> {sanitizedSummary}
            </div>
          ) : null}

          <div className="as-sdk-row as-sdk-between">
            <button
              type="button"
              className="as-sdk-btn as-sdk-btn-primary"
              onClick={() => {
                setConfirmed(true);
                onConfirmExtraction?.({
                  totalValueBrl: parsedValue !== null && Number.isFinite(parsedValue) ? parsedValue : null,
                  powerKwp: parsedPower !== null && Number.isFinite(parsedPower) ? parsedPower : null,
                });
              }}
            >
              {confirmed ? 'Dados confirmados na sessão' : 'Confirmar valores revisados'}
            </button>
          </div>
        </FormEditorView>

        <IntegrationStatusView checks={checklist} />

        <div className="as-sdk-disclaimer">
          Análise documental comparativa — não substitui projeto elétrico, ART nem parecer técnico da concessionária.
        </div>
      </div>
    </SDKWidgetShell>
  );
};

/* PC04 — ProductCompatibilityChecker */
export type CompatibilityVerdict = 'compatible' | 'conditional' | 'incompatible' | 'unknown';

export interface CompatibilityPair {
  id: string;
  primaryProductName: string;
  secondaryProductName: string;
  firmwareVersion: string | null;
  verdict: CompatibilityVerdict;
  conditions: readonly string[];
  sourceTitle: string;
}

export interface ProductCompatibilityCheckerProps {
  meta: IntelligenceEnvelopeMeta;
  manufacturers: readonly CompanyIdentity[];
  pairs: readonly CompatibilityPair[];
  onRetry?: () => void;
}

export const ProductCompatibilityChecker: React.FC<ProductCompatibilityCheckerProps> = ({
  meta,
  manufacturers,
  pairs,
  onRetry,
}) => {
  const [selectedId, setSelectedId] = useState(pairs[0]?.id ?? '');
  const active = pairs.find((p) => p.id === selectedId) ?? pairs[0] ?? null;
  const resolvedVerdict: CompatibilityVerdict =
    !active || !active.firmwareVersion ? 'unknown' : active.verdict;

  const badgeMeta: Record<CompatibilityVerdict, { label: string; tone: 'verified' | 'warning' | 'danger' | 'neutral' }> = {
    compatible: { label: 'Compatível (documentado)', tone: 'verified' },
    conditional: { label: 'Compatível com condições', tone: 'warning' },
    incompatible: { label: 'Incompatível', tone: 'danger' },
    unknown: { label: 'Desconhecido (firmware/doc ausente)', tone: 'neutral' },
  };

  return (
    <SDKWidgetShell
      widgetId="PC04"
      moduleLabel="Technical Compatibility"
      title="Verificador de Compatibilidade Técnica"
      subtitle="Baseado exclusivamente em modelo exato e firmware documentado — nunca inferido pela marca"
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
        {manufacturers.length > 0 ? (
          <div className="as-sdk-row as-sdk-wrap">
            {manufacturers.map((m) => (
              <span key={m.company_id} className="as-sdk-pill">
                <ASCompanyAvatar company={m} size={24} decorative />
                <span>{m.name}</span>
              </span>
            ))}
          </div>
        ) : null}

        {pairs.length > 1 ? (
          <select
            aria-label="Selecionar par de equipamentos"
            className="as-select"
            value={active?.id ?? ''}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {pairs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.primaryProductName} + {p.secondaryProductName}
              </option>
            ))}
          </select>
        ) : null}

        {active ? (
          <div className="as-sdk-card as-sdk-stack" style={{ gap: '8px' }}>
            <div className="as-sdk-row as-sdk-between as-sdk-wrap">
              <strong>
                {active.primaryProductName} × {active.secondaryProductName}
              </strong>
              <span className="as-sdk-pill" data-tone={badgeMeta[resolvedVerdict].tone}>
                {badgeMeta[resolvedVerdict].label}
              </span>
            </div>
            <p className="as-sdk-meta">
              Firmware documentado: {active.firmwareVersion || 'Não informado'} · Fonte: {active.sourceTitle}
            </p>
            {(active.conditions ?? []).length > 0 ? (
              <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '0.8125rem' }}>
                {(active.conditions ?? []).map((cond, idx) => (
                  <li key={idx}>{cond}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : (
          <p className="as-sdk-meta">Nenhum par de modelos selecionado.</p>
        )}
      </div>
    </SDKWidgetShell>
  );
};

/* PC05 — WarrantyIntelligence */
export interface WarrantyIntelligenceProps {
  meta: IntelligenceEnvelopeMeta;
  termsVersion: string;
  companies: readonly CompanyIdentity[];
  rows: readonly ComparisonRowData[];
  onRetry?: () => void;
}

export const WarrantyIntelligence: React.FC<WarrantyIntelligenceProps> = ({
  meta,
  termsVersion,
  companies,
  rows,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="PC05"
    moduleLabel="Warranty Intelligence"
    title="Comparador de Garantias por SKU e Mercado"
    subtitle={`Termos versionados (${termsVersion}) — ausência de dado não equivale a ausência de garantia`}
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
      <ComparisonMatrixView companies={companies} rows={rows} />
      <div className="as-sdk-disclaimer">
        Garantia contratual declarada pelo fabricante/distribuidor distingue-se de direitos legais do consumidor e requer leitura dos termos originais.
      </div>
    </div>
  </SDKWidgetShell>
);

/* PC06 — CompanyDueDiligence */
export interface CompanyDueDiligenceProps {
  meta: IntelligenceEnvelopeMeta;
  company: CompanyIdentity;
  checks: readonly IntegrationCheckItem[];
  onRetry?: () => void;
}

export const CompanyDueDiligence: React.FC<CompanyDueDiligenceProps> = ({
  meta,
  company,
  checks,
  onRetry,
}) => (
  <SDKWidgetShell
    widgetId="PC06"
    moduleLabel="Trust Intelligence"
    title="Checklist Público de Due Diligence"
    subtitle="Verificação cadastral na plataforma não equivale a certificação ou garantia de execução"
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
      <ASCompanyIdentityRow company={company} size={48} />
      <IntegrationStatusView checks={checks} />
    </div>
  </SDKWidgetShell>
);

/* PC07 — AlternativeBrandsExplorer */
export interface AlternativeBrandItem {
  company: CompanyIdentity;
  categoryName: string;
  differenceSummary: string;
  metricValue?: number | null;
  metricUnit?: IntelligenceMetric['unit'];
}

export interface AlternativeBrandsExplorerProps {
  meta: IntelligenceEnvelopeMeta;
  focalCompany: CompanyIdentity;
  alternatives: readonly AlternativeBrandItem[];
  onRetry?: () => void;
}

export const AlternativeBrandsExplorer: React.FC<AlternativeBrandsExplorerProps> = ({
  meta,
  focalCompany,
  alternatives,
  onRetry,
}) => {
  const { openExternalUrl } = useHostBridge();
  return (
    <SDKWidgetShell
      widgetId="PC07"
      moduleLabel="Alternative Explorer"
      title="Alternativas Comparáveis no Mercado"
      subtitle="Alternativa não pressupõe equivalência técnica idêntica nem ordenação paga"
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
          subtitle="Empresa / marca de referência"
        />
        {alternatives.map((alt) => {
          const safeUrl = sanitizeExternalHttpsUrl(alt.company.profile_url);
          return (
            <div key={alt.company.company_id} className="as-sdk-card as-sdk-stack" style={{ gap: '6px' }}>
              <div className="as-sdk-row as-sdk-between as-sdk-wrap">
                <div className="as-sdk-row">
                  <ASCompanyAvatar company={alt.company} size={32} decorative />
                  <div>
                    <strong>{alt.company.name}</strong>
                    <div className="as-sdk-meta">{alt.categoryName}</div>
                  </div>
                </div>
                <div className="as-sdk-row">
                  {alt.metricValue !== undefined ? (
                    <ASNumericValue
                      value={alt.metricValue}
                      unit={alt.metricUnit ?? 'score'}
                      status={alt.metricValue === null ? 'unknown' : 'observed'}
                    />
                  ) : null}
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
              <p className="as-sdk-meta">{alt.differenceSummary}</p>
            </div>
          );
        })}
      </div>
    </SDKWidgetShell>
  );
};
