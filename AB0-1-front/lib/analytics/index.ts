/**
 * Analytics Core - Avalia Solar
 * Canonical frontend analytics layer: PostHog + backend
 *
 * Features:
 * - LGPD compliant (consent-based)
 * - Event deduplication
 * - UTM persistence
 * - Multi-tenant safe
 * - No PII tracking
 *
 * Nota: A inicialização do PostHog é feita pelo PostHogProvider em
 * components/PostHogProvider.tsx. Este módulo usa o singleton posthog-js
 * diretamente, sem chamar posthog.init() novamente.
 */

import { AnalyticsContext, EventOptions, UserTraits } from './types';
import { EventPayloadMap, AnalyticsEventName } from './schema';
import { hasAnalyticsConsent, onConsentChange } from './consent';
import { getAttribution, getCurrentUTMs, updateAttribution } from './utm';
import { getSessionId } from './session';
import { shouldTrackEvent, generateEventId } from './dedupe';
import { ANALYTICS_CONTRACT_VERSION, getSurfaceKindForHostname, resolveEventContract } from './contract';
import { pushAnalyticsDataLayerEvent } from './data-layer';
import { gtagEvent, mapToGA4Event } from './gtag';
import { opaqueUserId, sanitizeAnalyticsProperties } from './sanitize';
import {
  isQueuedOfflineMutationResult,
  sendJsonApiMutationWithOfflineQueue,
} from '@/lib/offline/apiMutation';

// Initialization state
let initialized = false;
let currentUserId: string | null = null;
let lastIdentifiedSignature: string | null = null;
let currentContext: Partial<AnalyticsContext> = {};
let initPromise: Promise<void> | null = null;
const LAST_IDENTIFIED_STORAGE_KEY = 'avalia.analytics.last_identified_sig';
const EVENT_QUEUE_LIMIT = 100;
const BACKEND_MIN_INTERVAL_MS = 400;
const BACKEND_DEFAULT_RETRY_AFTER_MS = 15_000;
const DEFAULT_APP_KEY = process.env.NEXT_PUBLIC_APP_KEY || 'avalia-solar-web';
const BACKEND_THROTTLE_EXEMPT_EVENTS = new Set([
  'profile_view',
  'Company Profile Viewed',
  'company_profile_viewed',
  'cta_click',
  'CTA Clicked',
  'cta_clicked',
  'company_cta_clicked',
  'company_cta_whatsapp',
  'company_cta_email',
  'company_cta_phone',
  'company_cta_website',
  'company_cta_quote',
  'whatsapp_click',
  'WhatsApp CTA Clicked',
  'email_click',
  'Email CTA Clicked',
  'phone_click',
  'Phone CTA Clicked',
  'website_click',
  'Website CTA Clicked',
  'lead_created',
  'Lead Form Submitted',
  'Quote Request CTA Clicked',
]);
const eventQueue: Array<{
  name: string;
  properties: Record<string, any>;
  options: EventOptions;
  eventId: string;
}> = [];
const GLOBAL_EVENTS = new Set(['page_view', 'search']);
let backendLastSentAt = 0;
let backendBlockedUntil = 0;

export type AnalyticsObserver = (eventName: string, properties: any) => void;
const observers: AnalyticsObserver[] = [];

/**
 * Subscribe to all analytics events (useful for debuggers)
 */
export function subscribeToAnalytics(observer: AnalyticsObserver) {
  observers.push(observer);
  return () => {
    const index = observers.indexOf(observer);
    if (index > -1) observers.splice(index, 1);
  };
}

function notifyObservers(eventName: string, properties: any) {
  observers.forEach(obs => {
    try {
      obs(eventName, properties);
    } catch (e) {
      console.error('[Analytics] Observer failed:', e);
    }
  });
}

function getPostHogBridge() {
  if (typeof window === 'undefined') return null;
  return window.__analyticsPosthog ?? null;
}

/**
 * Returns PostHog session & distinct ID headers for correlating backend server events
 * with the active browser session (Item 7 - $session_id server propagation).
 */
export function getPostHogCorrelationHeaders(): Record<string, string> {
  if (typeof window === 'undefined' || !hasAnalyticsConsent()) return {};
  const bridge = getPostHogBridge();
  if (!bridge?.isLoaded()) return {};

  const headers: Record<string, string> = {};
  const sessionId = bridge.getSessionId?.();
  const distinctId = bridge.getDistinctId?.();

  if (sessionId) headers['X-PostHog-Session-Id'] = sessionId;
  if (distinctId) headers['X-PostHog-Distinct-Id'] = distinctId;
  return headers;
}

function buildIdentifySignature(userId: string, traits: Record<string, unknown>): string {
  const sortedEntries = Object.entries(traits)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify([userId, sortedEntries]);
}

function readStoredIdentifySignature(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(LAST_IDENTIFIED_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredIdentifySignature(signature: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (signature) {
      window.sessionStorage.setItem(LAST_IDENTIFIED_STORAGE_KEY, signature);
    } else {
      window.sessionStorage.removeItem(LAST_IDENTIFIED_STORAGE_KEY);
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
}

/**
 * Initialize analytics — configura attribution e marca como pronto.
 * A inicialização do PostHog SDK é feita pelo PostHogProvider (components/PostHogProvider.tsx).
 */
export function initializeAnalytics(): void {
  if (initialized) return;
  if (typeof window === 'undefined') return;

  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY && process.env.NODE_ENV === 'development') {
    console.warn('[Analytics] NEXT_PUBLIC_POSTHOG_KEY não configurado; tracking somente via backend.');
  }

  // Persiste attribution apenas após consentimento explícito (LGPD)
  if (hasAnalyticsConsent()) {
    updateAttribution();
  }

  // Detecta e persiste flag de tráfego interno
  const searchParams = new URLSearchParams(window.location.search);
  const isInternalVal = searchParams.get('internal') || searchParams.get('is_internal');
  if (isInternalVal === 'true' || isInternalVal === '1') {
    localStorage.setItem('is_internal_team', 'true');
    if (process.env.NODE_ENV === 'development') {
      console.log('[Analytics] Equipe interna identificada e persistida.');
    }
  }

  // Marca como inicializado e processa fila de eventos
  initialized = true;
  flushEventQueue();

  // Escuta mudança de consentimento para atualizar attribution
  onConsentChange((consent) => {
    if (consent.analytics) {
      updateAttribution();
    }
  });
}

function enqueueEvent<K extends AnalyticsEventName>(
  eventName: K,
  properties: K extends keyof EventPayloadMap ? EventPayloadMap[K] : Record<string, any>,
  options: EventOptions
): string {
  const eventId = options.eventId || generateEventId();
  const payload = { name: eventName as string, properties, options: { ...options, eventId }, eventId };
  if (eventQueue.length >= EVENT_QUEUE_LIMIT) eventQueue.shift();
  eventQueue.push(payload);
  return eventId;
}

function flushEventQueue(): void {
  if (!initialized || eventQueue.length === 0) return;
  const queued = eventQueue.splice(0, eventQueue.length);
  queued.forEach((item) => {
    track(item.name as any, item.properties, item.options);
  });
}

function getEnvironment(): string {
  if (process.env.NEXT_PUBLIC_APP_ENV) {
    return process.env.NEXT_PUBLIC_APP_ENV;
  }
  if (typeof window !== 'undefined') {
    const host = window.location.host;
    if (host.includes('localhost') || host.includes('127.0.0.1') || host.includes(':3000')) {
      return 'development';
    }
    if (host.includes('staging') || host.includes('stage') || host.includes('dev.')) {
      return 'staging';
    }
  }
  return process.env.NODE_ENV || 'production';
}

/**
 * Get common analytics context (Matrix VAR-001 to VAR-019)
 */
export function getAnalyticsContext(): AnalyticsContext {
  if (typeof window === 'undefined') {
    return {
      environment: process.env.NODE_ENV || 'production',
      event_version: '1',
      schema_version: '3.0.0',
      frontend_version: process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
      api_version: 'v1',
      app_version: process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
      platform: 'web',
      app_key: DEFAULT_APP_KEY,
      pathname: '',
      referrer: '',
      source: 'server',
      session_id: '',
      is_logged_in: false,
      is_internal: false,
      is_admin: false,
      is_employee: false,
      traffic_actor_class: 'unknown',
      surface_kind: 'system',
      event_origin: 'frontend',
      producer: 'web.analytics',
    };
  }
  
  const utms = getCurrentUTMs();
  const attribution = getAttribution();
  
  // Matrix VAR-003 & Source Logic
  let source = 'direct';
  if (utms.utm_source) {
    source = utms.utm_source;
  } else if (document.referrer) {
    try {
      const refUrl = new URL(document.referrer);
      if (refUrl.hostname.includes('google')) source = 'organic';
      else if (refUrl.hostname.includes('facebook') || refUrl.hostname.includes('instagram')) source = 'social';
      else if (!refUrl.hostname.includes(window.location.hostname)) source = 'referral';
    } catch (e) {
      source = 'referral';
    }
  }

  const surfaceKind = getSurfaceKindForHostname(window.location.hostname, window.location.pathname);
  const isInternal = localStorage.getItem('is_internal_team') === 'true' ||
    window.location.search.includes('is_internal=true') ||
    window.location.search.includes('internal=true');
  const isAdmin = localStorage.getItem('is_admin_user') === 'true';
  const isEmployee = localStorage.getItem('is_employee_user') === 'true';
  const trafficActorClass = isInternal || isAdmin || isEmployee
    ? 'internal_staff'
    : currentUserId
      ? 'external_buyer'
      : 'unknown';

  return {
    // VAR-001, VAR-002, VAR-003
    page_url: window.location.href,
    pathname: window.location.pathname,
    referrer: document.referrer,
    
    // VAR-005, VAR-006
    event_id: generateEventId(),
    session_id: getSessionId(),
    
    environment: getEnvironment(),
    event_version: '1',
    schema_version: '3.0.0',
    frontend_version: process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
    api_version: 'v1',
    app_version: process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
    platform: 'web',
    app_key: DEFAULT_APP_KEY,
    is_logged_in: !!currentUserId,
    is_internal: isInternal,
    is_admin: isAdmin,
    is_employee: isEmployee,
    traffic_actor_class: trafficActorClass,
    surface_kind: surfaceKind,
    event_origin: 'frontend',
    producer: 'web.analytics',
    user_id: currentUserId || undefined,
    source,
    attribution: attribution || undefined,
    
    // UTMs
    ...utms,
    ...currentContext
  };
}

/**
 * Track event - Unified Matrix Logic
 */
export function track<K extends AnalyticsEventName>(
  eventName: K,
  properties: K extends keyof EventPayloadMap ? EventPayloadMap[K] : Record<string, any> = {} as any,
  options: EventOptions = {}
): void {
  if (!hasAnalyticsConsent()) return;
  
  if (!initialized) {
    enqueueEvent(eventName, properties, options);
    return;
  }

  const context = getAnalyticsContext();
  const eventId = options.eventId || context.event_id || generateEventId();
  const contract = resolveEventContract(eventName as string, properties as Record<string, unknown>);
  const occurrenceKey = options.occurrenceKey || (properties as Record<string, any>).occurrence_key;
  
  // Dedupe check
  if (!shouldTrackEvent(eventName, eventId, options.critical, occurrenceKey, options.dedupeTtlMs)) return;
  
  // Matrix Property Mapping (VAR-007 to VAR-016)
  const matrixProps = sanitizeAnalyticsProperties({
    ...context,
    ...properties,
    is_internal: context.is_internal || properties.is_internal,
    original_event: eventName, // VAR-004: Required for GTM triggers
    event_id: eventId,
    occurrence_key: occurrenceKey,
    correlation_id: options.correlationId || properties.correlation_id,
    event_origin: 'frontend',
    producer: 'web.analytics',
    contract_version: ANALYTICS_CONTRACT_VERSION,
    canonical_event_name: contract.canonicalEventName,
    event_owner: contract.owner,
    event_kind: contract.kind,
    contract_valid: contract.valid,
    contract_missing: contract.missing.length > 0 ? contract.missing : undefined,
    gtm_timestamp: Date.now(), // VAR-019
    company_id: properties.company_id || context.company_id,
    company_name: properties.company_name || context.company_name,
    category_id: properties.category_id || context.category_id,
    search_term: properties.search_term || properties.query, // VAR-010
    results_count: properties.results_count, // VAR-011
    cta_type: properties.cta_type, // VAR-012
    cta_location: properties.cta_location || properties.placement, // VAR-013
    item_id: properties.company_id, // VAR-014 (GA4 Style)
    item_name: properties.company_name, // VAR-015
    item_category: properties.category_name, // VAR-016
    app_key: properties.app_key || context.app_key,
    brand_id: properties.brand_id || context.brand_id,
    brand_slug: properties.brand_slug || context.brand_slug,
  }) as Record<string, any>;
  
  // 1. Centraliza no PostHog (Canonical Data) — usa o singleton inicializado pelo PostHogProvider
  const posthogBridge = getPostHogBridge();
  if (options.sendTo?.posthog !== false && posthogBridge?.isLoaded()) {
    try {
      posthogBridge.capture(eventName, matrixProps);

      if (process.env.NODE_ENV === 'development') {
        console.log('[PostHog] Unified Event:', eventName, matrixProps);
      }
    } catch (e) {
      console.error('[Analytics] PostHog capture failed:', e);
    }
  }

  // 2. Disparo direto para GA4 mapeado para Recommended Events com parâmetros sanitizados
  if (options.sendTo?.ga4 !== false) {
    try {
      const ga4 = mapToGA4Event(eventName, matrixProps);
      gtagEvent(ga4.name, ga4.params);
    } catch (e) {
      console.error('[Analytics] GA4 event dispatch failed:', e);
    }
  }

  // 3. Disponibiliza o evento consentido no dataLayer, inclusive antes do GTM carregar.
  // O GTM permanece responsável por pixels; não criar tags GA4 duplicadas.
  pushAnalyticsDataLayerEvent(mapToGtmEvent(eventName), matrixProps);

  // 3. Sync with Backend
  sendToBackend(eventName, eventId, context, matrixProps, options);

  // Notify Observers (Debug Overlay)
  notifyObservers(eventName, matrixProps);
}

/**
 * Map canonical events to GTM/GA4 standard names (Matrix Triggers)
 */
function mapToGtmEvent(name: string): string {
  const map: Record<string, string> = {
    'search_performance': 'search',
    'search_submitted': 'search',
    'company_card_click': 'select_item',
    'whatsapp_click': 'contact',
    'wizard_started': 'begin_checkout',
    'wizard_step_completed': 'checkout_progress',
    'wizard_success': 'wizard_success', // TRG-009
  };
  return map[name] || name;
}

/**
 * Sanitize properties to remove PII and normalize data (Matrix VAR-017)
 */
function compact(obj: Record<string, any>): Record<string, any> {
  return Object.fromEntries(Object.entries(obj).filter(([, value]) => value !== undefined && value !== null));
}

/**
 * Envia o evento também para o backend (fire-and-forget)
 */
function sendToBackend(
  eventName: string,
  eventId: string,
  context: AnalyticsContext,
  properties: Record<string, any>,
  options: EventOptions = {}
): void {
  if (typeof window === 'undefined') return;
  if (options.sendTo?.backend === false) return;
  const safeProperties = sanitizeAnalyticsProperties(properties) as Record<string, any>;
  const now = Date.now();
  const bypassThrottle = options.critical === true || BACKEND_THROTTLE_EXEMPT_EVENTS.has(eventName);
  if (now < backendBlockedUntil) return;
  if (!bypassThrottle && now - backendLastSentAt < BACKEND_MIN_INTERVAL_MS) return;
  const backendEndpoint = '/api/v1/analytics/track';

  const companyId = safeProperties.company_id ?? context.company_id ?? null;
  if (!companyId && !GLOBAL_EVENTS.has(eventName)) return;
  const trackedAt =
    typeof safeProperties.tracked_at === 'string'
      ? safeProperties.tracked_at
      : typeof safeProperties.timestamp === 'string'
        ? safeProperties.timestamp
        : new Date().toISOString();

  // Guardrail: never send malformed backend tracking payloads.
  if (!eventName || !eventId || !trackedAt) return;

  const utm = getCurrentUTMs();
  const attribution = getAttribution();

  const metadata = compact({
    ...safeProperties,
    session_id: context.session_id,
    source: context.source,
    utm_source: utm.utm_source,
    utm_medium: utm.utm_medium,
    utm_campaign: utm.utm_campaign,
    utm_content: utm.utm_content,
    utm_term: utm.utm_term,
    gclid: utm.gclid,
    fbclid: utm.fbclid,
    msclkid: utm.msclkid,
    attribution,
    path: context.pathname,
    landing_path: attribution?.last_touch?.landing_path || attribution?.first_touch?.landing_path || context.pathname,
    referrer_host: context.referrer_host,
  });

  const body = {
    event_id: eventId,
    event_type: eventName,
    company_id: companyId,
    tracked_at: trackedAt,
    metadata,
  };

  const serializedBody = JSON.stringify(body);
  if (!serializedBody || serializedBody === '{}') return;

  try {
    if (!bypassThrottle) backendLastSentAt = now;
    void sendJsonApiMutationWithOfflineQueue(backendEndpoint, {
      method: 'POST',
      body,
      headers: {
        Accept: 'application/json',
        ...getPostHogCorrelationHeaders(),
      },
      keepalive: true,
      conflictKey: `analytics:${eventId}`,
      metadata: {
        eventName,
        queue: 'analytics-backend',
      },
    })
      .then((response) => {
        if (isQueuedOfflineMutationResult(response)) {
          return;
        }
        if (response.status !== 429) return;
        const retryAfterRaw = response.headers.get('retry-after');
        const retryAfterSeconds = retryAfterRaw ? Number(retryAfterRaw) : NaN;
        const retryAfterMs =
          Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
            ? retryAfterSeconds * 1000
            : BACKEND_DEFAULT_RETRY_AFTER_MS;
        backendBlockedUntil = Date.now() + retryAfterMs;
      })
      .catch((err) => {
        // Never surface unhandled promise rejections for analytics.
        if (process.env.NODE_ENV === 'development') {
          console.warn('[Analytics] Failed to send to backend', err);
        }
      });
  } catch (err) {
    if (process.env.NODE_ENV === 'development') {
      console.warn('[Analytics] Failed to send to backend', err);
    }
  }
}

/**
 * Track page view
 */
export function page(
  pageName?: string,
  properties: Record<string, any> = {}
): void {
  if (!hasAnalyticsConsent()) return;
  if (!initialized) return;
  
  const context = getAnalyticsContext();
  const eventId = generateEventId();
  const occurrenceKey = `pageview:${getSessionId()}:${context.pathname}`;
  if (!shouldTrackEvent('page_view', eventId, true, occurrenceKey, 1000)) return;
  
  const pageProps = {
    ...context,
    ...properties,
    page_name: pageName || context.pathname,
    event_id: eventId,
    occurrence_key: occurrenceKey,
    event_origin: 'frontend',
    producer: 'web.analytics',
    schema_version: '3.0.0',
    timestamp: new Date().toISOString()
  };
  
  const sanitized = sanitizeAnalyticsProperties(pageProps) as Record<string, any>;

  sendToBackend('page_view', eventId, context, {
    ...properties,
    page_name: pageProps.page_name,
    company_id: properties.company_id ?? context.company_id,
    occurrence_key: occurrenceKey,
    event_origin: 'frontend',
    producer: 'web.analytics',
    schema_version: '3.0.0',
    timestamp: pageProps.timestamp
  });
  
  // PostHog pageviews são tratados automaticamente via $pageview em PostHogProvider.tsx.
  // Notifica apenas backend e observadores locais para evitar duplicidade no PostHog.
  notifyObservers('page_view', sanitized);
}

/**
 * Identify user (deduplicated per session to avoid repeated $identify / $set floods)
 */
export function identify(
  userId: string,
  traits: UserTraits = {}
): void {
  if (!hasAnalyticsConsent()) return;
  if (!initialized) return;

  const nextUserId = opaqueUserId(userId);
  // Sanitize traits (no PII — e.g. email is stripped by sanitizeAnalyticsProperties)
  const sanitizedTraits = sanitizeAnalyticsProperties(traits as Record<string, unknown>) as UserTraits;
  const signature = buildIdentifySignature(nextUserId, sanitizedTraits as Record<string, unknown>);

  currentUserId = nextUserId;

  // Avoid firing repeated identify / $set events when user & traits have not changed in this session
  if (
    lastIdentifiedSignature === signature ||
    readStoredIdentifySignature() === signature
  ) {
    lastIdentifiedSignature = signature;
    return;
  }

  // PostHog
  const posthogBridge = getPostHogBridge();
  if (posthogBridge?.isLoaded()) {
    try {
      // posthog.identify already persists person properties ($set); do NOT emit a duplicate $set capture.
      posthogBridge.identify(currentUserId, sanitizedTraits as Record<string, unknown>);
      if (sanitizedTraits.is_internal === true) {
        posthogBridge.register?.({
          is_internal: true,
          traffic_actor_class: 'internal_staff',
        });
      }
      const companyId = sanitizedTraits.company_id;
      if (companyId && posthogBridge.group) {
        posthogBridge.group('company', `company_${String(companyId)}`);
      }

      lastIdentifiedSignature = signature;
      writeStoredIdentifySignature(signature);

      if (process.env.NODE_ENV === 'development') {
        console.log('[PostHog] Identify:', currentUserId, sanitizedTraits);
      }
    } catch (e) {
      console.error('[Analytics] PostHog identify failed:', e);
    }
  }

  // Notify Observers
  notifyObservers('identify', { user_id: currentUserId, ...sanitizedTraits });
}

/**
 * Set user properties
 */
export function setUserProperties(traits: UserTraits): void {
  if (!hasAnalyticsConsent()) return;
  if (!initialized) return;
  
  const sanitized = sanitizeAnalyticsProperties(traits as Record<string, unknown>) as UserTraits;
  
  // PostHog
  const posthogBridge = getPostHogBridge();
  if (posthogBridge?.isLoaded()) {
    try {
      posthogBridge.capture('$set', { $set: sanitized });
    } catch (e) {
      console.error('[Analytics] PostHog set user properties failed:', e);
    }
  }
}

/**
 * Alias user (link anonymous to identified)
 */
export function alias(newId: string): void {
  if (!hasAnalyticsConsent()) return;
  if (!initialized) return;
  
  const posthogBridge = getPostHogBridge();
  if (posthogBridge?.isLoaded()) {
    try {
      posthogBridge.alias(newId);

      if (process.env.NODE_ENV === 'development') {
        console.log('[PostHog] Alias:', newId);
      }
    } catch (e) {
      console.error('[Analytics] PostHog alias failed:', e);
    }
  }
}

/**
 * Reset user (logout)
 */
export function reset(): void {
  if (!initialized) return;

  currentUserId = null;
  lastIdentifiedSignature = null;
  writeStoredIdentifySignature(null);
  currentContext = {};

  const posthogBridge = getPostHogBridge();
  if (posthogBridge?.isLoaded()) {
    try {
      posthogBridge.reset();
    } catch (e) {
      console.error('[Analytics] PostHog reset failed:', e);
    }
  }
}

/**
 * Update context (for multi-tenant)
 */
export function updateContext(context: Partial<AnalyticsContext>): void {
  currentContext = { ...currentContext, ...context };
}

// Export all utilities
export * from './types';
export * from './consent';
export * from './utm';
export * from './session';
export * from './dedupe';
export * from './sanitize';
export * from './contract';
