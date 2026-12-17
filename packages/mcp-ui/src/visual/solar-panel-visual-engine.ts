import { sanitizeExternalHttpsUrl } from '../bridge/capabilities';

export type SolarPanelTemplateKey =
  | 'flexible'
  | 'bipv'
  | 'bifacial'
  | 'full-black'
  | 'thin-film'
  | 'polycrystalline'
  | 'monocrystalline'
  | 'generic';

export interface SolarPanelTemplateMeta {
  key: SolarPanelTemplateKey;
  path: string;
  label: 'Imagem ilustrativa';
  altPtBr: string;
}

export const WEB_ASSETS_ORIGIN = 'https://www.avaliasolar.com.br';

export const SOLAR_PANEL_TEMPLATES: Record<SolarPanelTemplateKey, SolarPanelTemplateMeta> = {
  flexible: {
    key: 'flexible',
    path: '/product-templates/solar-panel/flexible.webp',
    label: 'Imagem ilustrativa',
    altPtBr: 'Painel solar flexível (imagem ilustrativa)',
  },
  bipv: {
    key: 'bipv',
    path: '/product-templates/solar-panel/bipv.webp',
    label: 'Imagem ilustrativa',
    altPtBr: 'Painel solar BIPV integrado à arquitetura (imagem ilustrativa)',
  },
  bifacial: {
    key: 'bifacial',
    path: '/product-templates/solar-panel/bifacial.webp',
    label: 'Imagem ilustrativa',
    altPtBr: 'Painel solar bifacial (imagem ilustrativa)',
  },
  'full-black': {
    key: 'full-black',
    path: '/product-templates/solar-panel/full-black.webp',
    label: 'Imagem ilustrativa',
    altPtBr: 'Painel solar Full Black (imagem ilustrativa)',
  },
  'thin-film': {
    key: 'thin-film',
    path: '/product-templates/solar-panel/thin-film.webp',
    label: 'Imagem ilustrativa',
    altPtBr: 'Painel solar filme fino (imagem ilustrativa)',
  },
  polycrystalline: {
    key: 'polycrystalline',
    path: '/product-templates/solar-panel/polycrystalline.webp',
    label: 'Imagem ilustrativa',
    altPtBr: 'Painel solar policristalino (imagem ilustrativa)',
  },
  monocrystalline: {
    key: 'monocrystalline',
    path: '/product-templates/solar-panel/monocrystalline.webp',
    label: 'Imagem ilustrativa',
    altPtBr: 'Painel solar monocristalino (imagem ilustrativa)',
  },
  generic: {
    key: 'generic',
    path: '/product-templates/solar-panel/generic.webp',
    label: 'Imagem ilustrativa',
    altPtBr: 'Painel solar fotovoltaico (imagem ilustrativa)',
  },
};

export interface McpVisualInput {
  name?: string | null;
  productType?: string | null;
  technology?: string | null;
  specs?: Array<{ key?: string | null; product_type?: string | null; value?: unknown }> | null;
  categories?: Array<{ name?: string | null; seo_url?: string | null; slug?: string | null }> | null;
}

export interface ResolvedMcpVisualFallback {
  templateKey: SolarPanelTemplateKey;
  src: string;
  isIllustrative: true;
  illustrativeLabel: 'Imagem ilustrativa';
  alt: string;
  reason: string;
}

const PANEL_CATEGORY_RE = /(pain[eé][il]|m[oó]dulo|solar\s*panel|pv\s*module)/i;
const TEMPLATE_URL_RE = /\/product-templates\/solar-panel\/([a-z0-9-]+)\.webp(?:[?#].*)?$/i;

export function isIllustrativeTemplateUrl(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  return TEMPLATE_URL_RE.test(raw.trim());
}

export function extractTemplateUrl(key: SolarPanelTemplateKey): string {
  return `${WEB_ASSETS_ORIGIN}${SOLAR_PANEL_TEMPLATES[key].path}`;
}

export function sanitizeTemplateKey(raw: string | null | undefined): SolarPanelTemplateKey | null {
  if (!raw || typeof raw !== 'string') return null;
  const key = raw.trim().toLowerCase() as SolarPanelTemplateKey;
  return key in SOLAR_PANEL_TEMPLATES ? key : null;
}

export function isSolarPanelProduct(input: McpVisualInput): boolean {
  if (input.productType === 'solar.painel') return true;
  if (Array.isArray(input.specs) && input.specs.some((spec) => spec.product_type === 'solar.painel')) {
    return true;
  }
  if (input.productType && input.productType !== 'solar.painel') {
    return false;
  }

  const categoryLabels = (Array.isArray(input.categories) ? input.categories : [])
    .flatMap((cat) => [cat?.name, cat?.seo_url, cat?.slug])
    .filter((val): val is string => typeof val === 'string' && val.trim().length > 0);

  if (categoryLabels.some((label) => PANEL_CATEGORY_RE.test(label))) {
    const joined = categoryLabels.join(' ');
    if (/\bkit\b/i.test(joined) && !/pain[eé][il]/i.test(joined)) return false;
    return true;
  }

  return false;
}

function normalizeTokens(value: unknown): string {
  if (Array.isArray(value)) return value.map((v) => String(v ?? '')).join(' ');
  return typeof value === 'string' ? value : '';
}

export function resolveSolarPanelTemplate(input: McpVisualInput): ResolvedMcpVisualFallback {
  const specsMap = new Map<string, unknown>();
  if (Array.isArray(input.specs)) {
    for (const spec of input.specs) {
      if (spec?.key) specsMap.set(spec.key.toLowerCase(), spec.value);
    }
  }

  const formFactorsRaw = normalizeTokens(specsMap.get('form_factors')).toLowerCase();
  const cellMaterialRaw = normalizeTokens(
    specsMap.get('cell_material') ?? specsMap.get('tipo_celula')
  ).toLowerCase();
  const constructionRaw = normalizeTokens(
    specsMap.get('construction') ?? specsMap.get('frame_color') ?? specsMap.get('appearance')
  ).toLowerCase();
  const bifacialSpec = specsMap.get('bifacial');
  const techText = (
    input.technology ||
    normalizeTokens(specsMap.get('technology') ?? specsMap.get('tecnologia'))
  ).toLowerCase();
  const modelText = (input.name || '').toLowerCase();
  const combinedEvidence = [formFactorsRaw, cellMaterialRaw, constructionRaw, techText].join(' ');

  const isFlexible =
    /\bflexible\b|\bflex[ií]vel\b/.test(combinedEvidence) ||
    /\bflexible\b|\bflex[ií]vel\b/.test(modelText);
  const isBipv = /\bbipv\b/.test(combinedEvidence) || /\bbipv\b/.test(modelText);
  const isBifacial =
    bifacialSpec === true ||
    /\bbifacial\b/.test(combinedEvidence) ||
    /\bbifacial\b/.test(modelText);
  const isFullBlack =
    /\bfull[\s_-]*black\b|\ball[\s_-]*black\b/.test(combinedEvidence) ||
    /\bfull[\s_-]*black\b|\ball[\s_-]*black\b/.test(modelText);
  const isThinFilm =
    cellMaterialRaw === 'thin_film' ||
    /\bthin[\s_-]*film\b|\bfilme[\s_-]*fino\b|\bcdte\b|\bcigs\b|\ba-si\b|\bamorphous\b/.test(
      combinedEvidence
    );
  const isPoly =
    cellMaterialRaw === 'polycrystalline' ||
    /\bpolycrystalline\b|\bpolicristalin[oa]\b|\bmulti[\s_-]*crystalline\b/.test(combinedEvidence);
  const isMono =
    cellMaterialRaw === 'monocrystalline' ||
    /\bmonocrystalline\b|\bmonocristalin[oa]\b/.test(combinedEvidence);

  const materialMatches = [isThinFilm, isPoly, isMono].filter(Boolean).length;

  let templateKey: SolarPanelTemplateKey = 'generic';
  let reason = 'fallback:unknown_physical_construction';

  if (isFlexible) {
    templateKey = 'flexible';
    reason = 'physical:flexible';
  } else if (isBipv) {
    templateKey = 'bipv';
    reason = 'physical:bipv';
  } else if (isBifacial) {
    templateKey = 'bifacial';
    reason = 'physical:bifacial';
  } else if (isFullBlack) {
    templateKey = 'full-black';
    reason = 'physical:full_black';
  } else if (materialMatches > 1) {
    templateKey = 'generic';
    reason = 'fallback:conflicting_cell_material';
  } else if (isThinFilm) {
    templateKey = 'thin-film';
    reason = 'physical:thin_film';
  } else if (isPoly) {
    templateKey = 'polycrystalline';
    reason = 'physical:polycrystalline';
  } else if (isMono) {
    templateKey = 'monocrystalline';
    reason = 'physical:monocrystalline';
  } else if (/\b(topcon|hjt|perc|n[\s_-]*type|p[\s_-]*type|back[\s_-]*contact|ibc|abc|hpbc)\b/.test(combinedEvidence)) {
    templateKey = 'generic';
    reason = 'fallback:architecture_or_substrate_only';
  }

  const meta = SOLAR_PANEL_TEMPLATES[templateKey];
  const absoluteSrc = sanitizeExternalHttpsUrl(extractTemplateUrl(templateKey)) ?? extractTemplateUrl(templateKey);
  return {
    templateKey,
    src: absoluteSrc,
    isIllustrative: true,
    illustrativeLabel: 'Imagem ilustrativa',
    alt: input.name ? `${input.name} — ${meta.altPtBr}` : meta.altPtBr,
    reason,
  };
}

export function resolveProductIllustrativeFallback(
  product: McpVisualInput & { product_type?: string | null }
): ResolvedMcpVisualFallback | null {
  const normalizedInput: McpVisualInput = {
    ...product,
    productType: product.productType ?? product.product_type,
  };
  if (!isSolarPanelProduct(normalizedInput)) return null;
  return resolveSolarPanelTemplate(normalizedInput);
}
