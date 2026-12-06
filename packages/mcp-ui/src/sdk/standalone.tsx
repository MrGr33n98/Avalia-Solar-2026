import React from 'react';
import { useHostBridge } from '../bridge/host-adapter';
import type {
  IntelligenceEnvelopeMeta,
  SdkSourceType,
  WidgetState,
} from './contracts';
import { SDK_SCHEMA_VERSION } from './domain';
import { SDKWidgetShell } from './primitives';

export type StandaloneWidgetComponent = React.ComponentType<Record<string, unknown>>;

export interface ParsedStandalonePayload {
  widgetId: string | null;
  meta: IntelligenceEnvelopeMeta;
  props: Record<string, unknown>;
}

const VALID_STATES = new Set<WidgetState>([
  'ready',
  'loading',
  'empty',
  'error',
  'insufficient',
  'unknown',
  'not_authorized',
  'denied',
  'stale',
]);

const VALID_SOURCES = new Set<SdkSourceType>([
  'company_declared',
  'platform_verified',
  'review_aggregate',
  'platform_derived',
  'unknown',
  'private_tenant_analytics',
  'private_user_session',
]);

export function asStandaloneEntry<TProps extends object>(
  Component: React.ComponentType<TProps>
): StandaloneWidgetComponent {
  return Component as unknown as StandaloneWidgetComponent;
}

export function buildFallbackMeta(
  status: 'loading' | 'ready' | 'refreshing' | 'error' | 'offline',
  errorMessage: string | null
): IntelligenceEnvelopeMeta {
  return {
    schema_version: SDK_SCHEMA_VERSION,
    data_as_of: new Date().toISOString(),
    source_type: 'unknown',
    state: status === 'loading' ? 'loading' : status === 'error' ? 'error' : 'empty',
    state_reason: errorMessage ?? undefined,
    scope: {
      segment_label: 'Geral',
      region: 'Brasil',
      period_label: 'Últimos 30 dias',
      currency: 'BRL',
    },
    evidence: [],
    limitations: ['Aguardando dados do host MCP.'],
    execution_enabled: false,
  };
}

function parseStandaloneMeta(
  raw: unknown,
  fallbackStatus: 'loading' | 'ready' | 'refreshing' | 'error' | 'offline',
  errorMessage: string | null
): IntelligenceEnvelopeMeta {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return buildFallbackMeta(fallbackStatus, errorMessage);
  }
  const r = raw as Record<string, unknown>;
  if (typeof r.data_as_of !== 'string' || !VALID_SOURCES.has(r.source_type as SdkSourceType)) {
    return buildFallbackMeta(fallbackStatus, errorMessage);
  }
  return {
    schema_version: SDK_SCHEMA_VERSION,
    data_as_of: r.data_as_of,
    source_type: r.source_type as SdkSourceType,
    scope:
      r.scope && typeof r.scope === 'object' && !Array.isArray(r.scope)
        ? (r.scope as IntelligenceEnvelopeMeta['scope'])
        : undefined,
    methodology:
      r.methodology && typeof r.methodology === 'object'
        ? (r.methodology as IntelligenceEnvelopeMeta['methodology'])
        : null,
    evidence: Array.isArray(r.evidence) ? (r.evidence as IntelligenceEnvelopeMeta['evidence']) : [],
    limitations: Array.isArray(r.limitations) ? (r.limitations as string[]) : [],
    state: VALID_STATES.has(r.state as WidgetState) ? (r.state as WidgetState) : 'ready',
    state_reason: typeof r.state_reason === 'string' ? r.state_reason : null,
    execution_enabled: false,
  };
}

export function useSdkStandaloneEnvelope(): {
  payload: ParsedStandalonePayload;
  status: 'loading' | 'ready' | 'refreshing' | 'error' | 'offline';
  errorMessage: string | null;
} {
  const { rawToolOutput, toolInput, status, errorMessage } = useHostBridge();

  const raw = (rawToolOutput && typeof rawToolOutput === 'object' ? rawToolOutput : null) as Record<string, unknown> | null;
  const inner = (raw?.data && typeof raw.data === 'object' ? raw.data : null) as Record<string, unknown> | null;
  const record = inner?.widget || inner?.props ? inner : raw;

  const widgetFromOutput =
    typeof record?.widget === 'string'
      ? record.widget
      : typeof record?.widget_id === 'string'
        ? record.widget_id
        : null;
  const widgetFromInput =
    typeof toolInput?.widget === 'string'
      ? toolInput.widget
      : typeof toolInput?.widget_id === 'string'
        ? toolInput.widget_id
        : null;

  const meta = parseStandaloneMeta(record?.meta ?? raw, status, errorMessage);

  const props =
    record?.props && typeof record.props === 'object' && !Array.isArray(record.props)
      ? (record.props as Record<string, unknown>)
      : record ?? {};

  return {
    payload: {
      widgetId: widgetFromOutput ?? widgetFromInput,
      meta,
      props,
    },
    status,
    errorMessage,
  };
}

export const SdkEmptyStandalone: React.FC<{
  widgetId: string;
  moduleLabel: string;
  title: string;
  meta: IntelligenceEnvelopeMeta;
}> = ({ widgetId, moduleLabel, title, meta }) => (
  <SDKWidgetShell
    widgetId={widgetId}
    moduleLabel={moduleLabel}
    title={title}
    state={meta.state}
    stateReason={meta.state_reason}
    scope={meta.scope}
    sourceType={meta.source_type}
    dataAsOf={meta.data_as_of}
    evidence={meta.evidence}
    limitations={meta.limitations}
  >
    <div />
  </SDKWidgetShell>
);

export const StandaloneRegistryDispatcher: React.FC<{
  registry: Readonly<Record<string, StandaloneWidgetComponent>>;
  defaultWidgetId: string;
  moduleLabel: string;
  fallbackTitle: string;
}> = ({ registry, defaultWidgetId, moduleLabel, fallbackTitle }) => {
  const { payload } = useSdkStandaloneEnvelope();
  const Component = payload.widgetId ? registry[payload.widgetId] : undefined;
  if (!Component || payload.meta.state !== 'ready') {
    return (
      <SdkEmptyStandalone
        widgetId={payload.widgetId ?? defaultWidgetId}
        moduleLabel={moduleLabel}
        title={fallbackTitle}
        meta={payload.meta}
      />
    );
  }
  const mergedProps: Record<string, unknown> = { ...payload.props, meta: payload.meta };
  return <Component {...mergedProps} />;
};
