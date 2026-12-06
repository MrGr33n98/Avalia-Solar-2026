// Shared operational registry policy. Backend authorization remains authoritative.
export const DASHBOARD_TAB_FEATURE_KEYS: Record<string, string> = {
  analytics: 'advanced_analytics',
  leads: 'leads_marketplace',
  integrations: 'webhooks',
  'product-banner': 'promo_banner',
  'product-sponsored-description': 'sponsored_description',
  'product-downloads': 'downloadable_materials',
  materials: 'downloadable_materials',
  'product-videos': 'media_gallery',
  'product-images': 'media_gallery',
  media: 'media_gallery',
  chat: 'p2p_chat',
  'live-inbox': 'ai_live_inbox',
  'ai-assistant': 'company_ai_assistant',
};

// A galeria deve continuar descoberta no menu mesmo quando o plano não a inclui:
// FeatureGuard informa o motivo e disponibiliza o caminho de upgrade, em vez de
// fazer fotos e vídeos aparentemente “sumirem” do produto.
export const ALWAYS_VISIBLE_TABS = new Set<string>(['media', 'ai-assistant']);

