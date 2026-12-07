/**
 * Google Analytics 4 (GA4) Integration
 * Wrapper for gtag.js with type safety
 */

declare global {
  interface Window {
    gtag?: (...args: any[]) => void;
    dataLayer: any[];
  }
}

export const isLocalhost = (overrideHostname?: string): boolean => {
  if (typeof window === 'undefined' && !overrideHostname) return false;
  const hostname =
    overrideHostname || (typeof window !== 'undefined' ? window.location.hostname : '');
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname.endsWith('.localhost') ||
    /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname)
  );
};

export const getGaCookieDomain = (overrideHostname?: string): string => {
  if (typeof window === 'undefined' && !overrideHostname) return 'auto';
  const hostname =
    overrideHostname || (typeof window !== 'undefined' ? window.location.hostname : '');

  // Localhost e endereços IPv4 não suportam escopo de domínio amplo; devem usar 'none' (host-only)
  if (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname)
  ) {
    return 'none';
  }

  const configuredDomain = process.env.NEXT_PUBLIC_GA_COOKIE_DOMAIN?.trim().replace(/^\./, '');

  if (
    configuredDomain &&
    (hostname === configuredDomain || hostname.endsWith(`.${configuredDomain}`))
  ) {
    return configuredDomain;
  }

  if (hostname === 'avaliasolar.com.br' || hostname.endsWith('.avaliasolar.com.br')) {
    return 'avaliasolar.com.br';
  }

  // Evita 'auto' em domínios eTLD+2 (.com.br) onde o probe inicial em .com.br gera warning de cookie rejeitado
  return 'none';
};

/**
 * Initialize gtag
 */
export function initializeGTag(measurementId: string, overrideHostname?: string): void {
  if (typeof window === 'undefined') return;

  // Bloqueio de localhost para evitar contaminação da propriedade de produção do GA4
  if (isLocalhost(overrideHostname) && process.env.NEXT_PUBLIC_ENABLE_LOCAL_GA !== 'true') {
    if (process.env.NODE_ENV === 'development') {
      console.log('[GA4:Localhost-Blocked] Initialization skipped for measurement ID:', measurementId);
    }
    return;
  }

  // Garantimos que dataLayer e gtag funcionem corretamente
  window.dataLayer = window.dataLayer || [];

  if (!window.gtag) {
    window.gtag = function gtag(...args: any[]) {
      window.dataLayer.push(args);
    };
  }

  // 🚨 CRITICAL FIX: Configura o GA4 measurement ID explicitamente com domínio e flags seguras
  // Isso garante que o GA4 seja inicializado mesmo sem GTM container e sem rejeição de cookie de domínio
  const isHttps = (typeof window !== 'undefined' && window.location.protocol === 'https:') || false;
  window.gtag('config', measurementId, {
    send_page_view: false, // Manual page view tracking
    cookie_domain: getGaCookieDomain(overrideHostname),
    cookie_flags: isHttps ? 'SameSite=Lax;Secure' : 'SameSite=Lax',
    cookie_update: true,
    custom_map: {
      custom_parameter_1: 'company_id',
    },
  });

  if (process.env.NODE_ENV === 'development') {
    console.log('[GA4] Configured with measurement ID:', measurementId);
  }
}

/**
 * Track GA4 event
 */
export function gtagEvent(
  eventName: string,
  params?: Record<string, any>,
  overrideHostname?: string
): void {
  if (typeof window === 'undefined') return;

  if (isLocalhost(overrideHostname) && process.env.NEXT_PUBLIC_ENABLE_LOCAL_GA !== 'true') {
    if (process.env.NODE_ENV === 'development') {
      console.log('[GA4:Localhost-Blocked] Event:', eventName, params);
    }
    return;
  }

  if (!window.gtag) return;

  try {
    window.gtag('event', eventName, params);

    if (process.env.NODE_ENV === 'development') {
      console.log('[GA4] Event:', eventName, params);
    }
  } catch (e) {
    console.error('[GA4] Failed to track event:', e);
  }
}

/**
 * Track page view
 */
export function gtagPageView(url: string, title?: string, params?: Record<string, any>): void {
  gtagEvent('page_view', {
    page_path: url,
    page_title: title,
    ...params,
  });
}

/**
 * Set user properties
 */
export function gtagSetUserProperties(properties: Record<string, any>): void {
  if (typeof window === 'undefined') return;
  if (isLocalhost() && process.env.NEXT_PUBLIC_ENABLE_LOCAL_GA !== 'true') return;
  if (!window.gtag) return;

  try {
    window.gtag('set', 'user_properties', properties);
  } catch (e) {
    console.error('[GA4] Failed to set user properties:', e);
  }
}

/**
 * Set user ID
 */
export function gtagSetUserId(userId: string | null): void {
  if (typeof window === 'undefined') return;
  if (isLocalhost() && process.env.NEXT_PUBLIC_ENABLE_LOCAL_GA !== 'true') return;
  if (!window.gtag) return;

  try {
    window.gtag('config', process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID!, {
      user_id: userId,
      cookie_domain: getGaCookieDomain(),
    });
  } catch (e) {
    console.error('[GA4] Failed to set user ID:', e);
  }
}

/**
 * Map custom event to GA4 recommended event
 */
export function mapToGA4Event(
  eventName: string,
  properties: Record<string, any>
): { name: string; params: Record<string, any> } {
  // Map common events to GA4 recommended events
  const eventMap: Record<string, string> = {
    page_view: 'page_view',
    search_performance: 'search',
    search_submitted: 'search',
    search_no_results: 'search',
    location_selected: 'select_content',
    category_selected: 'select_content',
    company_card_impression: 'view_item_list',
    company_card_click: 'select_item',
    cta_click: 'select_content',
    contact_click: 'contact',
    whatsapp_click: 'contact',
    whatsapp_cta_clicked: 'whatsapp_cta_clicked',
    generate_lead: 'generate_lead',
    lead_created: 'lead_created',
    quote_requested: 'quote_requested',
    review_created: 'review_submitted',
    review_submitted: 'review_submitted',
    // Submissão/validação não são prova de lead persistido nem de pagamento.
    lead_submitted: 'lead_submitted',
    lead_verified: 'lead_verified',
    begin_checkout: 'begin_checkout',
    wizard_started: 'begin_checkout',
    wizard_step_completed: 'checkout_progress',
    wizard_step_viewed: 'view_item_list',
    wizard_submitted: 'wizard_submitted',
    company_cta_impression: 'view_promotion',
    company_share_click: 'share',
    company_comparison_toggle: 'select_content',
    regional_data_exposed: 'select_content',
    scroll_depth_reached: 'optimize_experience',
  };

  const ga4EventName = eventMap[eventName] || eventName.toLowerCase().replace(/ /g, '_');

  // Map properties to GA4 parameters
  const params: Record<string, any> = {};

  // Standard GA4 parameters
  if (properties.company_id) params.item_id = properties.company_id;
  if (properties.company_name) params.item_name = properties.company_name;
  if (properties.category_id)
    params.item_category = properties.category_name || properties.category_id;
  if (properties.search_term || properties.query)
    params.search_term = properties.search_term || properties.query;
  if (properties.cta_type) params.content_type = properties.cta_type;
  if (properties.placement) params.creative_slot = properties.placement;
  if (properties.step_index !== undefined) params.checkout_step = properties.step_index + 1;
  if (properties.template_key) params.item_list_name = properties.template_key;

  // Pass through other properties
  for (const [key, value] of Object.entries(properties)) {
    if (!params[key] && value !== undefined && value !== null) {
      params[key] = value;
    }
  }

  return { name: ga4EventName, params };
}
