import React, { useState } from 'react';
import { sanitizeExternalHttpsUrl } from '../bridge/capabilities';
import { useHostBridge } from '../bridge/host-adapter';
import type {
  CompanyIdentity,
  IntelligenceMetric,
  MetricStatus,
} from './contracts';
import { computeCohortBestDelta } from './domain';
import { ASCompanyAvatar, ASMetricTile, ASNumericValue } from './primitives';

/**
 * Spec 032 — All 14 UI v2 Layout Family Renderers.
 * Shared across MI01-MI12, CD00-CD13, EI01-EI50 (9 priority), and PC01-PC07.
 */

/* 1. Comparison / Heatmap Grid (G16 rigid numeric tracks + mobile criterion fallback) */
export interface ComparisonRowData {
  id: string;
  label: string;
  unit?: IntelligenceMetric['unit'];
  higherIsBetter?: boolean;
  values: Record<
    string,
    {
      value: number | null;
      displayText?: string | null;
      status?: MetricStatus;
      note?: string | null;
    }
  >;
}

export const ComparisonMatrixView: React.FC<{
  companies: readonly CompanyIdentity[];
  rows: readonly ComparisonRowData[];
  focalCompanyId?: number | null;
  differencesOnlyDefault?: boolean;
  emptyReason?: string;
}> = ({ companies, rows, focalCompanyId, differencesOnlyDefault = false, emptyReason }) => {
  const [differencesOnly, setDifferencesOnly] = useState(differencesOnlyDefault);
  const [selectedCriterion, setSelectedCriterion] = useState<string>(rows[0]?.id ?? '');

  if (companies.length === 0 || rows.length === 0) {
    return <p className="as-sdk-meta">{emptyReason || 'Sem critérios comparáveis disponíveis.'}</p>;
  }

  const visibleRows = differencesOnly
    ? rows.filter((row) => {
        const vals = companies.map((c) => {
          const cell = row.values[String(c.company_id)];
          return cell?.displayText ?? String(cell?.value ?? 'unknown');
        });
        return new Set(vals).size > 1;
      })
    : rows;

  const activeCriterion =
    visibleRows.find((r) => r.id === selectedCriterion) ?? visibleRows[0] ?? rows[0];

  return (
    <div className="as-sdk-stack" data-layout-family="comparison">
      <div className="as-sdk-filter-bar as-sdk-between">
        <div className="as-sdk-row as-sdk-wrap" role="group" aria-label="Modo de comparação">
          <button
            type="button"
            className="as-sdk-btn"
            aria-pressed={!differencesOnly}
            onClick={() => setDifferencesOnly(false)}
          >
            Todos os critérios ({rows.length})
          </button>
          <button
            type="button"
            className="as-sdk-btn"
            aria-pressed={differencesOnly}
            onClick={() => setDifferencesOnly(true)}
          >
            Apenas diferenças
          </button>
        </div>

        <label className="as-sdk-row" style={{ fontSize: '0.75rem', color: 'var(--as-text-muted)' }}>
          <span>Critério em foco:</span>
          <select
            className="as-select"
            style={{ minHeight: '34px', width: 'auto', fontSize: '0.75rem' }}
            value={activeCriterion?.id ?? ''}
            onChange={(e) => setSelectedCriterion(e.target.value)}
          >
            {visibleRows.map((row) => (
              <option key={row.id} value={row.id}>
                {row.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div
        className="as-comp-scroll"
        tabIndex={0}
        role="region"
        aria-label="Matriz comparativa com rolagem horizontal"
      >
        <table className="as-comp-table">
          <caption className="as-sr-only">Matriz comparativa entre empresas</caption>
          <thead>
            <tr>
              <th scope="col">Critério</th>
              {companies.map((company) => (
                <th
                  key={company.company_id}
                  scope="col"
                  data-num="true"
                  aria-current={focalCompanyId === company.company_id ? 'true' : undefined}
                >
                  <div
                    className="as-sdk-row"
                    style={{ justifyContent: 'flex-end', gap: '8px', minWidth: '140px' }}
                  >
                    <ASCompanyAvatar company={company} size={32} decorative />
                    <span className="as-name" title={company.name} style={{ maxWidth: '160px', textAlign: 'left' }}>
                      {company.name}
                    </span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => {
              const cohortVals = companies.map((c) => row.values[String(c.company_id)]?.value ?? null);
              return (
                <tr key={row.id}>
                  <th scope="row">{row.label}</th>
                  {companies.map((company) => {
                    const cell = row.values[String(company.company_id)];
                    const isTextRow = row.unit === 'text';
                    const isFocal = focalCompanyId === company.company_id;
                    const delta =
                      !isTextRow && isFocal
                        ? computeCohortBestDelta(
                            cell?.value ?? null,
                            cohortVals,
                            row.higherIsBetter !== false
                          )
                        : null;
                    return (
                      <td key={company.company_id} data-num={!isTextRow ? 'true' : undefined}>
                        {isTextRow ? (
                          <span
                            className={cell?.status === 'unknown' || !cell ? 'as-num-unknown' : undefined}
                          >
                            {cell?.displayText || 'Não informado'}
                          </span>
                        ) : (
                          <ASNumericValue
                            value={cell?.value ?? null}
                            unit={row.unit ?? 'score'}
                            status={cell?.status ?? (cell ? 'observed' : 'unknown')}
                            displayText={cell?.displayText}
                            delta={delta !== 0 ? delta : null}
                            deltaUnit="points"
                          />
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* 2. Matrix / 2x2 Quadrant Plot (real coordinates, company avatars, accessible fallback table) */
export interface MatrixPoint {
  id: string;
  label: string;
  x: number | null;
  y: number | null;
  company?: CompanyIdentity;
  sizeValue?: number | null;
  eligible: boolean;
  quadrantLabel?: string;
  summary?: string;
}

function clampPct(value: number | null | undefined): number {
  if (value === null || value === undefined || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

/** Encurta por palavra inteira, com reticências; nunca corta no meio da palavra. */
export function truncateWords(text: string, maxChars: number): string {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (clean.length <= maxChars) return clean;
  const words = clean.split(' ');
  let out = '';
  for (const word of words) {
    const next = out ? `${out} ${word}` : word;
    if (next.length > maxChars - 1) break;
    out = next;
  }
  return `${out || clean.slice(0, maxChars - 1)}…`;
}

// Rótulo do ponto selecionado: à direita do ponto, ou à esquerda perto da borda.
function labelX(pt: MatrixPoint): number {
  const cx = 40 + (clampPct(pt.x) / 100) * 300;
  return cx > 240 ? cx - 12 : cx + 12;
}

function labelAnchor(pt: MatrixPoint): 'start' | 'end' {
  return 40 + (clampPct(pt.x) / 100) * 300 > 240 ? 'end' : 'start';
}

function labelY(pt: MatrixPoint): number {
  const cy = 184 - (clampPct(pt.y) / 100) * 168;
  return Math.max(30, Math.min(178, cy + 4));
}

export const MatrixPlotView: React.FC<{
  xAxisLabel: string;
  yAxisLabel: string;
  points: readonly MatrixPoint[];
  xMid?: number;
  yMid?: number;
}> = ({ xAxisLabel, yAxisLabel, points, xMid = 50, yMid = 50 }) => {
  const eligiblePoints = points.filter((p) => p.eligible && p.x !== null && p.y !== null);
  const ineligiblePoints = points.filter((p) => !p.eligible || p.x === null || p.y === null);
  const [selectedId, setSelectedId] = useState<string>(eligiblePoints[0]?.id ?? '');
  const selected = points.find((p) => p.id === selectedId) ?? eligiblePoints[0] ?? null;
  const selectedPoint = selected && eligiblePoints.includes(selected) ? selected : null;
  const xMidPct = clampPct(xMid);
  const yMidPct = clampPct(yMid);

  return (
    <div className="as-sdk-stack" data-layout-family="matrix">
      <div className="as-sdk-plot-wrap as-sdk-stack" style={{ gap: '10px' }}>
        <svg
          viewBox="0 0 360 220"
          role="img"
          aria-label={`Matriz ${xAxisLabel} vs ${yAxisLabel}`}
          style={{ width: '100%', height: 'auto', maxHeight: '260px', display: 'block' }}
        >
          <rect x="40" y="16" width="300" height="168" fill="var(--as-bg)" stroke="var(--as-border)" />
          <line
            x1={40 + (xMidPct / 100) * 300}
            y1="16"
            x2={40 + (xMidPct / 100) * 300}
            y2="184"
            stroke="var(--as-border)"
            strokeDasharray="4 4"
          />
          <line
            x1="40"
            y1={184 - (yMidPct / 100) * 168}
            x2="340"
            y2={184 - (yMidPct / 100) * 168}
            stroke="var(--as-border)"
            strokeDasharray="4 4"
          />
          {eligiblePoints.map((pt) => {
            const cx = 40 + (clampPct(pt.x) / 100) * 300;
            const cy = 184 - (clampPct(pt.y) / 100) * 168;
            const isSelected = selected?.id === pt.id;
            return (
              <g key={pt.id} onClick={() => setSelectedId(pt.id)} style={{ cursor: 'pointer' }}>
                <title>{pt.label}</title>
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 8 : 6}
                  fill={isSelected ? 'var(--as-brand-primary)' : 'var(--as-brand-green)'}
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
              </g>
            );
          })}
          {selectedPoint ? (
            <text
              x={labelX(selectedPoint)}
              y={labelY(selectedPoint)}
              textAnchor={labelAnchor(selectedPoint)}
              fontSize="13"
              fontWeight="600"
              fill="var(--as-text)"
              stroke="var(--as-bg)"
              strokeWidth="3"
              paintOrder="stroke"
            >
              {truncateWords(selectedPoint.label, 22)}
            </text>
          ) : null}
          <text x="190" y="206" textAnchor="middle" fontSize="12" fill="var(--as-text-muted)">
            {xAxisLabel}
          </text>
          <text
            x="16"
            y="100"
            textAnchor="middle"
            fontSize="12"
            fill="var(--as-text-muted)"
            transform="rotate(-90 16 100)"
          >
            {yAxisLabel}
          </text>
        </svg>

        <div className="as-sdk-filter-bar" aria-label="Legenda interativa da matriz">
          {eligiblePoints.map((pt) => (
            <button
              key={pt.id}
              type="button"
              className="as-sdk-btn as-sdk-btn-content"
              aria-pressed={selected?.id === pt.id}
              aria-label={pt.summary ? `${pt.label} — ${pt.summary}` : pt.label}
              onClick={() => setSelectedId(pt.id)}
            >
              {pt.company ? <ASCompanyAvatar company={pt.company} size={32} decorative /> : null}
              <span className="as-name">{pt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {selected ? (
        <div className="as-sdk-card as-sdk-stack" style={{ gap: '6px' }}>
          <div className="as-sdk-row as-sdk-between as-sdk-wrap">
            <div className="as-sdk-row">
              {selected.company ? (
                <ASCompanyAvatar company={selected.company} size={32} decorative />
              ) : null}
              <strong className="as-name">{selected.label}</strong>
              {selected.quadrantLabel ? (
                <span className="as-sdk-pill" data-tone="accent">
                  {selected.quadrantLabel}
                </span>
              ) : null}
            </div>
            {selected.summary ? null : (
              <div className="as-sdk-row" style={{ gap: '12px' }}>
                <span className="as-sdk-meta">
                  {xAxisLabel}: <ASNumericValue value={selected.x} unit="score" />
                </span>
                <span className="as-sdk-meta">
                  {yAxisLabel}: <ASNumericValue value={selected.y} unit="score" />
                </span>
              </div>
            )}
          </div>
          {selected.summary ? <p className="as-sdk-meta">{selected.summary}</p> : null}
        </div>
      ) : null}

      {ineligiblePoints.length > 0 ? (
        <div className="as-sdk-disclaimer">
          Fora do plot por falta de coordenadas ou amostra mínima:{' '}
          {ineligiblePoints.map((item) => item.label).join(', ')}.
        </div>
      ) : null}
    </div>
  );
};

/* 3. Radar View (common scale, no misleading polygon across gaps, always offers table) */
export interface RadarSeries {
  company: CompanyIdentity;
  scores: Record<string, number | null>;
}

export const RadarBenchmarkView: React.FC<{
  dimensions: ReadonlyArray<{ id: string; label: string; unit?: IntelligenceMetric['unit'] }>;
  series: readonly RadarSeries[];
}> = ({ dimensions, series }) => {
  const limitedDims = dimensions.slice(0, 6);
  const hasGaps = series.some((s) =>
    limitedDims.some((d) => s.scores[d.id] === null || s.scores[d.id] === undefined)
  );

  const cx = 130;
  const cy = 110;
  const radius = 78;

  return (
    <div className="as-sdk-stack" data-layout-family="radar">
      <div className="as-sdk-plot-wrap as-sdk-stack" style={{ gap: '8px' }}>
        <div className="as-sdk-row as-sdk-wrap" style={{ gap: '10px' }}>
          {series.map((s) => (
            <span key={s.company.company_id} className="as-sdk-pill">
              <ASCompanyAvatar company={s.company} size={32} decorative />
              <span>{s.company.name}</span>
            </span>
          ))}
        </div>

        {!hasGaps && limitedDims.length >= 3 ? (
          <svg
            viewBox="0 0 260 220"
            role="img"
            aria-label="Gráfico radar multidimensional"
            style={{ width: '100%', maxHeight: '220px', display: 'block' }}
          >
            {[0.33, 0.66, 1].map((ring) => (
              <circle
                key={ring}
                cx={cx}
                cy={cy}
                r={radius * ring}
                fill="none"
                stroke="var(--as-border-subtle)"
              />
            ))}
            {limitedDims.map((dim, idx) => {
              const angle = (Math.PI * 2 * idx) / limitedDims.length - Math.PI / 2;
              const lx = cx + Math.cos(angle) * (radius + 16);
              const ly = cy + Math.sin(angle) * (radius + 14);
              return (
                <g key={dim.id}>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={cx + Math.cos(angle) * radius}
                    y2={cy + Math.sin(angle) * radius}
                    stroke="var(--as-border)"
                  />
                  <text
                    x={lx}
                    y={ly}
                    textAnchor="middle"
                    fontSize="12"
                    fill="var(--as-text-muted)"
                  >
                    <title>{dim.label}</title>
                    {truncateWords(dim.label, 16)}
                  </text>
                </g>
              );
            })}
            {series.map((s, sIdx) => {
              const pts = limitedDims
                .map((dim, idx) => {
                  const val = Math.max(0, Math.min(100, s.scores[dim.id] ?? 0));
                  const angle = (Math.PI * 2 * idx) / limitedDims.length - Math.PI / 2;
                  const r = (val / 100) * radius;
                  return `${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`;
                })
                .join(' ');
              const color = sIdx === 0 ? 'var(--as-brand-primary)' : 'var(--as-brand-green)';
              return (
                <polygon
                  key={s.company.company_id}
                  points={pts}
                  fill="none"
                  stroke={color}
                  strokeWidth="2"
                />
              );
            })}
          </svg>
        ) : (
          <div className="as-sdk-disclaimer">
            Polígono radar omitido porque há dimensões sem valor observado; tabela abaixo preserva lacunas explícitas.
          </div>
        )}
      </div>

      <ComparisonMatrixView
        companies={series.map((s) => s.company)}
        rows={limitedDims.map((dim) => ({
          id: dim.id,
          label: dim.label,
          unit: dim.unit ?? 'score',
          values: Object.fromEntries(
            series.map((s) => {
              const val = s.scores[dim.id] ?? null;
              return [
                String(s.company.company_id),
                { value: val, status: val === null ? 'unknown' : 'observed' },
              ];
            })
          ),
        }))}
      />
    </div>
  );
};

/* 4. Scorecard / Executive Family */
export const ScorecardExecutiveView: React.FC<{
  metrics: readonly IntelligenceMetric[];
  highlights?: ReadonlyArray<{ label: string; detail: string; tone?: 'neutral' | 'verified' | 'warning' }>;
}> = ({ metrics, highlights = [] }) => (
  <div className="as-sdk-stack" data-layout-family="scorecard">
    <div
      className="as-sdk-kpi-grid"
      data-cols={metrics.length >= 4 ? '4' : metrics.length === 3 ? '3' : '2'}
    >
      {metrics.map((metric) => (
        <ASMetricTile key={metric.id} metric={metric} />
      ))}
    </div>
    {highlights.length > 0 ? (
      <div className="as-sdk-stack" style={{ gap: '6px' }}>
        {highlights.map((h, idx) => (
          <div key={idx} className="as-sdk-card as-sdk-row as-sdk-between as-sdk-wrap">
            <strong style={{ fontSize: '0.8125rem' }}>{h.label}</strong>
            <span className="as-sdk-pill" data-tone={h.tone ?? 'neutral'}>
              {h.detail}
            </span>
          </div>
        ))}
      </div>
    ) : null}
  </div>
);

/* 5. Ranking & Proportional Bars Family */
export interface BarRankingItem {
  id: string;
  label: string;
  value: number | null;
  unit?: IntelligenceMetric['unit'];
  status?: MetricStatus;
  company?: CompanyIdentity;
  reason?: string;
}

export const RankingBarsView: React.FC<{
  items: readonly BarRankingItem[];
  denominator?: number | null;
}> = ({ items, denominator = null }) => {
  const validValues = items.map((i) => i.value).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const maxVal = denominator && denominator > 0 ? denominator : Math.max(1, ...validValues, 1);

  return (
    <div className="as-sdk-stack" data-layout-family="ranking" style={{ gap: '8px' }}>
      {items.map((item) => {
        const pct =
          item.value !== null && Number.isFinite(item.value)
            ? Math.max(0, Math.min(100, (item.value / maxVal) * 100))
            : 0;
        return (
          <div key={item.id} className="as-sdk-card as-sdk-stack" style={{ gap: '6px' }}>
            <div className="as-sdk-row as-sdk-between">
              <div className="as-sdk-row" style={{ minWidth: 0 }}>
                {item.company ? <ASCompanyAvatar company={item.company} size={32} decorative /> : null}
                <span style={{ fontWeight: 500 }}>{item.label}</span>
              </div>
              <ASNumericValue
                value={item.value}
                unit={item.unit ?? 'count'}
                status={item.status ?? (item.value === null ? 'unknown' : 'observed')}
              />
            </div>
            <div className="as-sdk-row" style={{ gap: '8px' }}>
              <div className="as-sdk-bar-track" aria-hidden="true">
                <div className="as-sdk-bar-fill" style={{ width: `${pct.toFixed(1)}%` }} />
              </div>
            </div>
            {item.reason ? <p className="as-sdk-meta">{item.reason}</p> : null}
          </div>
        );
      })}
    </div>
  );
};

/* 6. Trend / Timeline Family (never interpolates unknowns, marks observed vs hypothesis) */
export interface TimelinePoint {
  id: string;
  period: string;
  value: number | null;
  unit?: IntelligenceMetric['unit'];
  kind?: 'observed' | 'hypothesis';
  note?: string;
}

export const TrendTimelineView: React.FC<{
  points: readonly TimelinePoint[];
  unitLabel: string;
}> = ({ points, unitLabel }) => (
  <div className="as-sdk-stack" data-layout-family="trend">
    <div className="as-sdk-row as-sdk-between">
      <span className="as-sdk-meta">Escala e unidade explícita: {unitLabel}</span>
    </div>
    <div className="as-comp-scroll">
      <table className="as-comp-table">
        <thead>
          <tr>
            <th scope="col">Período</th>
            <th scope="col">Tipo</th>
            <th scope="col" data-num="true">Valor</th>
            <th scope="col">Observação</th>
          </tr>
        </thead>
        <tbody>
          {points.map((pt) => (
            <tr key={pt.id}>
              <td>{pt.period}</td>
              <td>
                <span className="as-sdk-pill" data-tone={pt.kind === 'hypothesis' ? 'warning' : 'verified'}>
                  {pt.kind === 'hypothesis' ? 'Projeção / hipótese' : 'Observado'}
                </span>
              </td>
              <td data-num="true">
                <ASNumericValue
                  value={pt.value}
                  unit={pt.unit ?? 'count'}
                  status={pt.value === null ? 'unknown' : 'observed'}
                />
              </td>
              <td className="as-sdk-meta">{pt.note || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

/* 7. Funnel Family (reconciled cohort denominators) */
export interface FunnelStep {
  id: string;
  label: string;
  count: number | null;
  conversionPct?: number | null;
  dropReason?: string | null;
}

export const FunnelStageView: React.FC<{
  steps: readonly FunnelStep[];
  cohortLabel: string;
}> = ({ steps, cohortLabel }) => {
  const firstCount = steps.find((s) => typeof s.count === 'number' && s.count > 0)?.count ?? 1;
  return (
    <div className="as-sdk-stack" data-layout-family="funnel">
      <p className="as-sdk-meta">Coorte base: {cohortLabel}</p>
      {steps.map((step) => {
        const ratio =
          typeof step.count === 'number' && firstCount > 0
            ? Math.max(0, Math.min(100, (step.count / firstCount) * 100))
            : 0;
        return (
          <div key={step.id} className="as-sdk-card as-sdk-stack" style={{ gap: '6px' }}>
            <div className="as-sdk-row as-sdk-between">
              <strong style={{ fontSize: '0.8125rem' }}>{step.label}</strong>
              <div className="as-sdk-row" style={{ gap: '8px' }}>
                <ASNumericValue value={step.count} unit="count" status={step.count === null ? 'unknown' : 'observed'} />
                {step.conversionPct !== undefined ? (
                  <ASNumericValue value={step.conversionPct} unit="percent" />
                ) : null}
              </div>
            </div>
            <div className="as-sdk-bar-track" aria-hidden="true">
              <div className="as-sdk-bar-fill" style={{ width: `${ratio.toFixed(1)}%` }} />
            </div>
            {step.dropReason ? <p className="as-sdk-meta">{step.dropReason}</p> : null}
          </div>
        );
      })}
    </div>
  );
};

/* 8. Simulator Family (pure calculation, result first, reset) */
export const SimulatorView: React.FC<{
  results: readonly IntelligenceMetric[];
  controls: React.ReactNode;
  assumptions: readonly string[];
  onReset: () => void;
}> = ({ results, controls, assumptions, onReset }) => (
  <div className="as-sdk-stack" data-layout-family="simulator">
    <div className="as-sdk-kpi-grid" data-cols={results.length >= 3 ? '3' : '2'}>
      {results.map((metric) => (
        <ASMetricTile key={metric.id} metric={metric} />
      ))}
    </div>
    <div className="as-sdk-card as-sdk-stack" style={{ gap: '10px' }}>
      <div className="as-sdk-row as-sdk-between">
        <strong style={{ fontSize: '0.8125rem' }}>Parâmetros de simulação local</strong>
        <button type="button" className="as-sdk-btn as-sdk-btn-ghost" onClick={onReset}>
          Restaurar padrão
        </button>
      </div>
      {controls}
    </div>
    {assumptions.length > 0 ? (
      <div className="as-sdk-disclaimer">
        <strong>Premissas (sem garantia financeira):</strong> {assumptions.join(' · ')}
      </div>
    ) : null}
  </div>
);

/* 9. Network / Map Family */
export interface NetworkEdgeItem {
  id: string;
  label: string;
  region?: string;
  verified: boolean;
  metric?: IntelligenceMetric;
}

export const NetworkMapView: React.FC<{ items: readonly NetworkEdgeItem[] }> = ({ items }) => (
  <div className="as-sdk-stack" data-layout-family="map">
    {items.map((item) => (
      <div key={item.id} className="as-sdk-card as-sdk-row as-sdk-between as-sdk-wrap">
        <div className="as-sdk-stack" style={{ gap: '2px' }}>
          <strong style={{ fontSize: '0.8125rem' }}>{item.label}</strong>
          {item.region ? <span className="as-sdk-meta">{item.region}</span> : null}
        </div>
        <div className="as-sdk-row">
          <span className="as-sdk-pill" data-tone={item.verified ? 'verified' : 'warning'}>
            {item.verified ? 'Vínculo observado' : 'Potencial / a confirmar'}
          </span>
          {item.metric ? (
            <ASNumericValue
              value={item.metric.value}
              unit={item.metric.unit}
              status={item.metric.status}
            />
          ) : null}
        </div>
      </div>
    ))}
  </div>
);

/* 10. Action-Plan / Copilot Family (never auto-executes) */
export interface ActionPlanItem {
  id: string;
  title: string;
  priority: 'P0' | 'P1' | 'P2';
  reason: string;
  deepLinkUrl?: string | null;
  actionLabel?: string;
  onInspect?: () => void;
}

export const ActionPlanView: React.FC<{ items: readonly ActionPlanItem[] }> = ({ items }) => {
  const { openExternalUrl } = useHostBridge();
  return (
    <div className="as-sdk-stack" data-layout-family="action-plan">
      {items.map((item) => {
        const safeUrl = sanitizeExternalHttpsUrl(item.deepLinkUrl);
        return (
          <div key={item.id} className="as-sdk-card as-sdk-stack" style={{ gap: '6px' }}>
            <div className="as-sdk-row as-sdk-between as-sdk-wrap">
              <div className="as-sdk-row">
                <span className="as-sdk-pill" data-tone={item.priority === 'P0' ? 'accent' : 'neutral'}>
                  {item.priority}
                </span>
                <strong style={{ fontSize: '0.875rem' }}>{item.title}</strong>
              </div>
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
                  {item.actionLabel || 'Abrir'} ↗
                </a>
              ) : item.onInspect ? (
                <button type="button" className="as-sdk-btn" onClick={item.onInspect}>
                  {item.actionLabel || 'Revisar'}
                </button>
              ) : null}
            </div>
            <p className="as-sdk-meta">{item.reason}</p>
          </div>
        );
      })}
    </div>
  );
};

/* 11. Form / Editor Preview Family (local draft/preview only, never auto-publishes) */
export const FormEditorView: React.FC<{
  title: string;
  children: React.ReactNode;
  notice?: string;
}> = ({ title, children, notice }) => (
  <div className="as-sdk-card as-sdk-stack" data-layout-family="form">
    <strong style={{ fontSize: '0.875rem' }}>{title}</strong>
    {children}
    {notice ? <div className="as-sdk-disclaimer">{notice}</div> : null}
  </div>
);

/* 12. Media / Gallery Family */
export interface MediaAssetItem {
  id: string;
  title: string;
  imageUrl?: string | null;
  status: string;
  altText: string;
}

export const MediaGalleryView: React.FC<{ items: readonly MediaAssetItem[] }> = ({ items }) => (
  <div className="as-sdk-kpi-grid" data-layout-family="media">
    {items.map((item) => {
      const safeUrl = sanitizeExternalHttpsUrl(item.imageUrl);
      return (
        <figure key={item.id} className="as-sdk-card as-sdk-stack" style={{ margin: 0, gap: '6px' }}>
          <div
            style={{
              height: '96px',
              borderRadius: '6px',
              background: 'var(--as-bg-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            {safeUrl ? (
              <img
                src={safeUrl}
                alt={item.altText}
                loading="lazy"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <span className="as-sdk-meta">Sem prévia oficial</span>
            )}
          </div>
          <figcaption className="as-sdk-row as-sdk-between">
            <span style={{ fontSize: '0.8125rem', fontWeight: 500 }}>{item.title}</span>
            <span className="as-sdk-pill">{item.status}</span>
          </figcaption>
        </figure>
      );
    })}
  </div>
);

/* 13. SWOT Family */
export const SwotView: React.FC<{
  strengths: readonly string[];
  weaknesses: readonly string[];
  opportunities: readonly string[];
  threats: readonly string[];
}> = ({ strengths, weaknesses, opportunities, threats }) => {
  const blocks = [
    { key: 'Forças (evidências)', items: strengths, tone: 'verified' as const },
    { key: 'Fraquezas / gaps', items: weaknesses, tone: 'warning' as const },
    { key: 'Oportunidades (hipótese)', items: opportunities, tone: 'accent' as const },
    { key: 'Ameaças competitivas', items: threats, tone: 'danger' as const },
  ];
  return (
    <div className="as-sdk-swot-grid" data-layout-family="swot">
      {blocks.map((block) => (
        <div key={block.key} className="as-sdk-card as-sdk-stack" style={{ gap: '6px' }}>
          <span className="as-sdk-pill" data-tone={block.tone}>
            {block.key}
          </span>
          {block.items.length > 0 ? (
            <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '0.8125rem' }}>
              {block.items.map((text, idx) => (
                <li key={idx}>{text}</li>
              ))}
            </ul>
          ) : (
            <p className="as-sdk-meta">Sem itens observados.</p>
          )}
        </div>
      ))}
    </div>
  );
};

/* 14. Integration / Settings Status Family (no secrets/PII, distinct locked/denied states) */
export interface IntegrationCheckItem {
  id: string;
  label: string;
  status: 'ok' | 'warning' | 'locked' | 'denied' | 'unknown';
  detail: string;
}

export const IntegrationStatusView: React.FC<{ checks: readonly IntegrationCheckItem[] }> = ({
  checks,
}) => (
  <div className="as-sdk-stack" data-layout-family="integration" style={{ gap: '6px' }}>
    {checks.map((chk, idx) => (
      <div key={chk.id || `chk-${idx}`} className="as-sdk-card as-sdk-row as-sdk-between as-sdk-wrap">
        <div className="as-sdk-stack" style={{ gap: '2px' }}>
          <strong style={{ fontSize: '0.8125rem' }}>{chk.label}</strong>
          <span className="as-sdk-meta">{chk.detail}</span>
        </div>
        <span
          className="as-sdk-pill"
          data-tone={
            chk.status === 'ok'
              ? 'verified'
              : chk.status === 'warning'
                ? 'warning'
                : chk.status === 'denied' || chk.status === 'locked'
                  ? 'danger'
                  : 'neutral'
          }
        >
          {chk.status === 'ok'
            ? 'Ativo'
            : chk.status === 'warning'
              ? 'Atenção'
              : chk.status === 'locked'
                ? 'Indisponível no plano'
                : chk.status === 'denied'
                  ? 'Sem permissão'
                  : 'Não informado'}
        </span>
      </div>
    ))}
  </div>
);
