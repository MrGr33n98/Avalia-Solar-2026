import React, { useEffect, useState } from 'react';
import { sanitizeExternalHttpsUrl } from '../bridge/capabilities';
import { useHostBridge } from '../bridge/host-adapter';
import { useWidgetCopy } from '../bridge/localization';
import { OfficialMark } from '../design/primitives';
import type {
  CompanyIdentity,
  IntelligenceEvidenceItem,
  IntelligenceMethodology,
  IntelligenceMetric,
  IntelligenceScope,
  MetricStatus,
  SdkSourceType,
  WidgetState,
} from './contracts';

/**
 * Spec 032 — Shared UI v2 SDK Primitives.
 * ASWidgetBrandHeader, ASCompanyAvatar, ASNumericValue, ASEvidenceFooter, SDKWidgetShell.
 */

export type AvatarSize = 24 | 32 | 40 | 48 | 64 | 80;

const SOURCE_LABELS: Record<SdkSourceType, string> = {
  company_declared: 'Dados públicos declarados pela empresa',
  platform_verified: 'Verificação cadastral da plataforma',
  review_aggregate: 'Agregado de avaliações aprovadas',
  platform_derived: 'Catálogo e sinais da plataforma Avalia Solar',
  private_tenant_analytics: 'Telemetria privada autorizada do tenant',
  private_user_session: 'Sessão privada isolada do usuário',
  unknown: 'Fonte não especificada',
};

const STATE_MESSAGES: Record<
  Exclude<WidgetState, 'ready'>,
  { title: string; tone: 'neutral' | 'warning' | 'danger' }
> = {
  loading: { title: 'Carregando inteligência verificada...', tone: 'neutral' },
  empty: { title: 'Sem registros disponíveis neste escopo', tone: 'neutral' },
  error: { title: 'Não foi possível carregar os dados', tone: 'danger' },
  insufficient: { title: 'Amostra insuficiente para conclusão estatística', tone: 'warning' },
  unknown: { title: 'Dados necessários não informados', tone: 'neutral' },
  stale: { title: 'Snapshot potencialmente desatualizado', tone: 'warning' },
  not_authorized: { title: 'Acesso restrito ao tenant autorizado', tone: 'danger' },
  denied: { title: 'Permissão necessária para visualizar esta superfície', tone: 'danger' },
};

function initialsForCompany(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function formatBrtTimestamp(iso: string, locale: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  }).format(parsed);
}

export const ASWidgetBrandHeader: React.FC<{
  moduleLabel: string;
  scope?: IntelligenceScope;
  badgeText?: string;
  badgeTone?: 'neutral' | 'verified' | 'warning' | 'danger' | 'accent';
  compact?: boolean;
}> = ({ moduleLabel, scope, badgeText, badgeTone = 'neutral', compact = false }) => {
  const { t } = useWidgetCopy();
  const scopeParts = [scope?.segment_label, scope?.region, scope?.period_label].filter(Boolean);

  return (
    <header
      className="as-sdk-brand-header"
      data-sdk-primitive="ASWidgetBrandHeader"
      style={compact ? { minHeight: '40px' } : undefined}
    >
      <div className="as-sdk-brand-left">
        <OfficialMark />
        <span className="as-sdk-brand-name">Avalia Solar</span>
        <span className="as-sdk-brand-sep" aria-hidden="true">
          /
        </span>
        <span className="as-sdk-module-label">{t(moduleLabel)}</span>
      </div>
      <div className="as-sdk-row as-sdk-wrap" style={{ gap: '6px' }}>
        {scopeParts.length > 0 ? (
          <span className="as-sdk-pill" title={scopeParts.join(' · ')}>
            {scopeParts.join(' · ')}
          </span>
        ) : null}
        {badgeText ? (
          <span className="as-sdk-pill" data-tone={badgeTone}>
            {t(badgeText)}
          </span>
        ) : null}
      </div>
    </header>
  );
};

export const ASCompanyAvatar: React.FC<{
  company: Pick<CompanyIdentity, 'company_id' | 'name' | 'logo_url' | 'image_version'>;
  size?: AvatarSize;
  decorative?: boolean;
}> = ({ company, size = 40, decorative = false }) => {
  const [failed, setFailed] = useState(false);
  const safeUrl = sanitizeExternalHttpsUrl(company.logo_url);
  const hasSignedQuery = Boolean(safeUrl && /X-Amz-Signature=/i.test(safeUrl));
  const srcWithVersion =
    safeUrl && company.image_version && !hasSignedQuery
      ? `${safeUrl}${safeUrl.includes('?') ? '&' : '?'}v=${encodeURIComponent(company.image_version)}`
      : safeUrl;

  useEffect(() => {
    setFailed(false);
  }, [srcWithVersion]);

  const padding = size <= 24 ? 2 : size <= 40 ? 4 : Math.round(size * 0.12);
  const fontSize = Math.max(10, Math.round(size * 0.34));

  return (
    <span
      className="as-sdk-avatar"
      data-sdk-primitive="ASCompanyAvatar"
      data-company-id={company.company_id}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        padding: `${padding}px`,
        fontSize: `${fontSize}px`,
      }}
      aria-hidden={decorative ? 'true' : undefined}
    >
      {srcWithVersion && !failed ? (
        <img
          src={srcWithVersion}
          alt={decorative ? '' : `Logotipo de ${company.name}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <span aria-label={decorative ? undefined : company.name}>
          {initialsForCompany(company.name)}
        </span>
      )}
    </span>
  );
};

export const ASVerificationPill: React.FC<{
  state: 'platform_verified' | 'unverified';
}> = ({ state }) => {
  const { t } = useWidgetCopy();
  const verified = state === 'platform_verified';
  return (
    <span
      className="as-sdk-pill"
      data-tone={verified ? 'verified' : 'neutral'}
      title={t(
        verified
          ? 'Verificação cadastral pela plataforma; não constitui garantia ou certificação técnica.'
          : 'Empresa ativa sem verificação cadastral concluída.'
      )}
    >
      <span aria-hidden="true">{verified ? '✓' : '○'}</span>
      <span>{t(verified ? 'Verificada na plataforma' : 'Não verificada')}</span>
    </span>
  );
};

export const ASCompanyIdentityRow: React.FC<{
  company: CompanyIdentity;
  size?: AvatarSize;
  subtitle?: string | null;
  action?: React.ReactNode;
}> = ({ company, size = 40, subtitle, action }) => {
  const { openExternalUrl } = useHostBridge();
  const safeProfileUrl = sanitizeExternalHttpsUrl(company.profile_url);

  return (
    <div className="as-sdk-row as-sdk-between as-sdk-wrap" data-sdk-primitive="ASCompanyIdentity">
      <div className="as-sdk-row" style={{ gap: '10px', minWidth: 0 }}>
        <ASCompanyAvatar company={company} size={size} decorative />
        <div className="as-sdk-stack" style={{ gap: '2px', minWidth: 0 }}>
          <div className="as-sdk-row as-sdk-wrap" style={{ gap: '6px' }}>
            {safeProfileUrl ? (
              <a
                href={safeProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(event) => {
                  event.preventDefault();
                  void openExternalUrl(safeProfileUrl);
                }}
                style={{ color: 'var(--as-text)', fontWeight: 600, textDecoration: 'none' }}
                title={company.name}
              >
                {company.name}
              </a>
            ) : (
              <span style={{ fontWeight: 600 }} title={company.name}>
                {company.name}
              </span>
            )}
            <ASVerificationPill state={company.verification_state} />
          </div>
          {subtitle ? <p className="as-sdk-meta">{subtitle}</p> : null}
        </div>
      </div>
      {action ? <div className="as-sdk-row">{action}</div> : null}
    </div>
  );
};

export function formatMetricValue(
  metric: Pick<IntelligenceMetric, 'value' | 'unit' | 'status' | 'display_text'>,
  locale: string
): string {
  if (
    metric.status === 'unknown' ||
    metric.status === 'insufficient' ||
    metric.status === 'not_authorized'
  ) {
    if (metric.status === 'not_authorized') return 'Restrito';
    if (metric.status === 'insufficient') return 'Amostra insuf.';
    return 'Não informado';
  }
  if (metric.display_text) return metric.display_text;
  if (metric.value === null || metric.value === undefined || !Number.isFinite(metric.value)) {
    return 'Não informado';
  }

  const v = metric.value;
  switch (metric.unit) {
    case 'currency_brl':
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: 'BRL',
        maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 2,
      }).format(v);
    case 'brl_per_kwp':
      return `${new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: 'BRL',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(v)}/kWp`;
    case 'kwp':
      return `${v.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kWp`;
    case 'percent':
      return `${v.toLocaleString(locale, { maximumFractionDigits: 1 })}%`;
    case 'pp':
      return `${v > 0 ? '+' : ''}${v.toLocaleString(locale, { maximumFractionDigits: 1 })} p.p.`;
    case 'score':
      return v.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    case 'hours':
      return `${v.toLocaleString(locale, { maximumFractionDigits: 1 })} h`;
    case 'days':
      return `${v.toLocaleString(locale, { maximumFractionDigits: 0 })} d`;
    case 'years':
      return `${v.toLocaleString(locale, { maximumFractionDigits: 1 })} anos`;
    case 'ratio':
      return `${v.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 2 })}x`;
    default:
      return v.toLocaleString(locale, { maximumFractionDigits: 0 });
  }
}

export const ASNumericValue: React.FC<{
  value: number | null | undefined;
  unit?: IntelligenceMetric['unit'];
  status?: MetricStatus;
  displayText?: string | null;
  className?: string;
  delta?: number | null;
  deltaUnit?: 'percent' | 'pp' | 'points';
}> = ({
  value,
  unit = 'count',
  status = 'observed',
  displayText = null,
  className = '',
  delta = null,
  deltaUnit = 'pp',
}) => {
  const { locale } = useWidgetCopy();
  const formatted = formatMetricValue(
    {
      value: value ?? null,
      unit,
      status,
      display_text: displayText,
    },
    locale
  );

  const isUnavailable =
    value === null ||
    value === undefined ||
    !Number.isFinite(value) ||
    status === 'unknown' ||
    status === 'insufficient' ||
    status === 'not_authorized';

  const deltaText =
    typeof delta === 'number' && Number.isFinite(delta)
      ? `${delta > 0 ? '+' : ''}${delta.toLocaleString(locale, { maximumFractionDigits: 1 })}${
          deltaUnit === 'pp' ? ' p.p.' : deltaUnit === 'percent' ? '%' : ' pts'
        }`
      : null;

  const core = (
    <span
      className={`as-num-indivisible ${isUnavailable ? 'as-num-unknown' : ''} ${className}`.trim()}
      data-sdk-primitive="ASNumericValue"
      data-status={status}
    >
      {formatted}
    </span>
  );

  if (!deltaText) return core;

  return (
    <span className="as-num-group">
      {core}
      <span
        className="as-sdk-meta"
        style={{
          fontSize: '0.75rem',
          whiteSpace: 'nowrap',
          color:
            typeof delta === 'number' && delta > 0
              ? 'var(--as-brand-green)'
              : typeof delta === 'number' && delta < 0
                ? 'var(--as-danger)'
                : 'var(--as-text-muted)',
        }}
      >
        ({deltaText})
      </span>
    </span>
  );
};

export const ASMetricTile: React.FC<{ metric: IntelligenceMetric }> = ({ metric }) => (
  <div className="as-sdk-kpi-card" data-metric-id={metric.id}>
    <span className="as-sdk-meta">{metric.label}</span>
    <ASNumericValue
      value={metric.value}
      unit={metric.unit}
      status={metric.status}
      displayText={metric.display_text}
      delta={metric.delta}
      deltaUnit={metric.delta_unit}
      className="as-sdk-kpi-value"
    />
    {metric.sample_size !== undefined && metric.sample_size !== null ? (
      <span className="as-sdk-meta">
        n={metric.sample_size}
        {metric.denominator ? ` / ${metric.denominator}` : ''}
      </span>
    ) : metric.note ? (
      <span className="as-sdk-meta">{metric.note}</span>
    ) : null}
  </div>
);

export const ASEvidenceFooter: React.FC<{
  sourceType: SdkSourceType;
  dataAsOf: string;
  methodology?: IntelligenceMethodology | null;
  evidence?: readonly IntelligenceEvidenceItem[];
  limitations?: readonly string[];
  sampleSize?: number | null;
  denominator?: number | null;
}> = ({
  sourceType,
  dataAsOf,
  methodology,
  evidence = [],
  limitations = [],
  sampleSize = null,
  denominator = null,
}) => {
  const { openExternalUrl } = useHostBridge();
  const { locale } = useWidgetCopy();
  const formattedTime = formatBrtTimestamp(dataAsOf, locale || 'pt-BR');
  const methodUrl = sanitizeExternalHttpsUrl(methodology?.url);

  return (
    <footer className="as-sdk-footer" data-sdk-primitive="ASEvidenceFooter">
      <div className="as-sdk-row as-sdk-wrap" style={{ gap: '6px' }}>
        <span>
          <strong>Fonte:</strong> {SOURCE_LABELS[sourceType]}
        </span>
        <span aria-hidden="true">·</span>
        <span>
          <strong>Atualizado:</strong> {formattedTime} (BRT)
        </span>
        {sampleSize !== null ? (
          <>
            <span aria-hidden="true">·</span>
            <span>
              <strong>Amostra:</strong>{' '}
              <ASNumericValue value={sampleSize} unit="count" />
              {denominator !== null ? (
                <>
                  {' '}
                  / <ASNumericValue value={denominator} unit="count" />
                </>
              ) : null}
            </span>
          </>
        ) : null}
      </div>

      {methodology ? (
        <div className="as-sdk-row as-sdk-wrap" style={{ gap: '6px' }}>
          <span>
            <strong>Metodologia:</strong> {methodology.label} (v{methodology.version})
            {!methodology.approved ? ' — metodologia em validação (score oculto)' : ''}
          </span>
          {methodUrl ? (
            <a
              href={methodUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(event) => {
                event.preventDefault();
                void openExternalUrl(methodUrl);
              }}
              style={{ color: 'var(--as-brand-link)' }}
            >
              Documentação ↗
            </a>
          ) : null}
        </div>
      ) : null}

      {evidence.length > 0 ? (
        <div className="as-sdk-row as-sdk-wrap" style={{ gap: '6px' }}>
          <span>
            <strong>Evidências ({evidence.length}):</strong>
          </span>
          {evidence.slice(0, 4).map((ev) => {
            const safeEvUrl = sanitizeExternalHttpsUrl(ev.public_url);
            return safeEvUrl ? (
              <a
                key={ev.id}
                href={safeEvUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(event) => {
                  event.preventDefault();
                  void openExternalUrl(safeEvUrl);
                }}
                style={{ color: 'var(--as-brand-link)' }}
              >
                {ev.label} ↗
              </a>
            ) : (
              <span key={ev.id} className="as-sdk-pill">
                {ev.label}
              </span>
            );
          })}
        </div>
      ) : null}

      {limitations.length > 0 ? (
        <ul style={{ margin: '2px 0 0', paddingLeft: '16px' }}>
          {limitations.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      ) : null}
    </footer>
  );
};

export interface SDKWidgetShellProps {
  widgetId: string;
  moduleLabel: string;
  title: string;
  subtitle?: string;
  state?: WidgetState;
  stateReason?: string | null;
  scope?: IntelligenceScope;
  sourceType: SdkSourceType;
  dataAsOf: string;
  methodology?: IntelligenceMethodology | null;
  evidence?: readonly IntelligenceEvidenceItem[];
  limitations?: readonly string[];
  sampleSize?: number | null;
  denominator?: number | null;
  badgeText?: string;
  badgeTone?: 'neutral' | 'verified' | 'warning' | 'danger' | 'accent';
  headerAction?: React.ReactNode;
  onRetry?: () => void;
  children?: React.ReactNode;
}

/**
 * Invólucro canônico UI v2 para todos os 42+ blueprints da Spec 032:
 * preserva ASWidgetBrandHeader + ASEvidenceFooter em todos os estados sem dados fictícios.
 */
export const SDKWidgetShell: React.FC<SDKWidgetShellProps> = ({
  widgetId,
  moduleLabel,
  title,
  subtitle,
  state = 'ready',
  stateReason,
  scope,
  sourceType,
  dataAsOf,
  methodology,
  evidence,
  limitations,
  sampleSize,
  denominator,
  badgeText,
  badgeTone,
  headerAction,
  onRetry,
  children,
}) => {
  const { safeArea } = useHostBridge();
  const isNonReadyState = state !== 'ready' && state !== 'stale';
  const nonReadyMeta = isNonReadyState ? STATE_MESSAGES[state] : null;

  return (
    <section
      className="as-sdk-root as-sdk-stack"
      data-widget-id={widgetId}
      data-widget-state={state}
      aria-label={`${title} — ${moduleLabel}`}
      aria-busy={state === 'loading'}
      style={{
        paddingTop: safeArea.top > 0 ? `${safeArea.top + 12}px` : undefined,
        paddingBottom: safeArea.bottom > 0 ? `${safeArea.bottom + 12}px` : undefined,
      }}
    >
      <ASWidgetBrandHeader
        moduleLabel={moduleLabel}
        scope={scope}
        badgeText={badgeText ?? (state === 'stale' ? 'Snapshot defasado' : undefined)}
        badgeTone={badgeTone ?? (state === 'stale' ? 'warning' : 'neutral')}
      />

      <div className="as-sdk-title-block">
        <div className="as-sdk-stack" style={{ gap: '2px' }}>
          <h1 className="as-sdk-title">{title}</h1>
          {subtitle ? <p className="as-sdk-meta">{subtitle}</p> : null}
        </div>
        {headerAction ? <div className="as-sdk-row">{headerAction}</div> : null}
      </div>

      {nonReadyMeta ? (
        <div
          className="as-sdk-card as-sdk-stack"
          role={state === 'error' || state === 'denied' || state === 'not_authorized' ? 'alert' : 'status'}
          style={
            nonReadyMeta.tone === 'danger'
              ? { borderColor: 'var(--as-danger)', background: 'var(--as-danger-bg)' }
              : nonReadyMeta.tone === 'warning'
                ? { borderColor: 'var(--as-brand-solar)', background: 'var(--as-brand-solar-soft)' }
                : undefined
          }
        >
          <h2 className="as-sdk-section-title">{nonReadyMeta.title}</h2>
          <p className="as-sdk-meta" style={{ color: 'var(--as-text)' }}>
            {stateReason ||
              'Nenhuma pontuação ou métrica foi fabricada para preencher este estado.'}
          </p>
          {onRetry && state === 'error' ? (
            <div className="as-sdk-row">
              <button type="button" className="as-sdk-btn" onClick={onRetry}>
                Tentar novamente
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        children
      )}

      <ASEvidenceFooter
        sourceType={sourceType}
        dataAsOf={dataAsOf}
        methodology={methodology}
        evidence={evidence}
        limitations={limitations}
        sampleSize={sampleSize}
        denominator={denominator}
      />
    </section>
  );
};
