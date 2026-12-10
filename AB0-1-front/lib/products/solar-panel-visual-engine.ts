import type { ProductSpecification } from '@/lib/api';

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
  label: string;
  altPtBr: string;
}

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

export interface SolarPanelVisualInput {
  name?: string | null;
  productType?: string | null;
  technology?: string | null;
  specs?: ProductSpecification[] | null;
  categories?: Array<{ name?: string | null; seo_url?: string | null }> | null;
  category?: { name?: string | null; seo_url?: string | null } | null;
}

export interface ResolvedSolarPanelVisual {
  templateKey: SolarPanelTemplateKey;
  src: string;
  isIllustrative: true;
  illustrativeLabel: 'Imagem ilustrativa';
  alt: string;
  reason: string;
}

const PANEL_CATEGORY_RE = /(pain[eé][il]|m[oó]dulo|solar\s*panel|pv\s*module)/i;

/**
 * Checks whether a product belongs to the `solar.painel` technical family.
 * Does not guess from unrelated categories (inverters, batteries, kits, wallboxes).
 */
export function isSolarPanelProduct(input: SolarPanelVisualInput): boolean {
  if (input.productType === 'solar.painel') return true;
  if (Array.isArray(input.specs) && input.specs.some((spec) => spec.product_type === 'solar.painel')) {
    return true;
  }

  const categoryNames = [
    ...(Array.isArray(input.categories) ? input.categories : []),
    ...(input.category ? [input.category] : []),
  ]
    .flatMap((cat) => [cat?.name, cat?.seo_url])
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0);

  if (categoryNames.some((label) => PANEL_CATEGORY_RE.test(label))) {
    // Guard against solar kits that mention "kit" rather than standalone panels
    const joined = categoryNames.join(' ');
    if (/\bkit\b/i.test(joined) && !/pain[eé][il]/i.test(joined)) return false;
    return true;
  }

  return false;
}

function collectSpecValues(specs: ProductSpecification[] | null | undefined): Map<string, unknown> {
  const map = new Map<string, unknown>();
  if (!Array.isArray(specs)) return map;
  for (const spec of specs) {
    if (spec?.key) {
      map.set(spec.key.toLowerCase(), spec.value);
    }
  }
  return map;
}

function normalizeTextTokens(value: unknown): string {
  if (Array.isArray(value)) {
    return value.map((v) => String(v ?? '')).join(' ');
  }
  if (typeof value === 'string') return value;
  return '';
}

/**
 * Deterministic Product Visual Engine resolver (W6).
 *
 * Strict rules:
 * - Never infers physical appearance from cell architecture/substrate alone
 *   (TOPCon, HJT, PERC, N-Type, P-Type, Back Contact -> generic.webp).
 * - Conflicting cell materials (e.g. monocrystalline + polycrystalline) -> generic.webp.
 * - Precedence: flexible > bipv > bifacial > full-black > thin-film > polycrystalline > monocrystalline > generic.
 */
export function resolveSolarPanelTemplate(input: SolarPanelVisualInput): ResolvedSolarPanelVisual {
  const specsMap = collectSpecValues(input.specs);

  const formFactorsRaw = normalizeTextTokens(specsMap.get('form_factors')).toLowerCase();
  const cellMaterialRaw = normalizeTextTokens(
    specsMap.get('cell_material') ?? specsMap.get('tipo_celula')
  ).toLowerCase();
  const constructionRaw = normalizeTextTokens(
    specsMap.get('construction') ?? specsMap.get('frame_color') ?? specsMap.get('appearance')
  ).toLowerCase();
  const bifacialSpec = specsMap.get('bifacial');

  const techText = (input.technology || '').toLowerCase();
  const modelText = (input.name || '').toLowerCase();
  const combinedEvidence = [formFactorsRaw, cellMaterialRaw, constructionRaw, techText].join(' ');

  const isFlexible =
    /\bflexible\b|\bflex[ií]vel\b/.test(combinedEvidence) ||
    /\bflexible\b|\bflex[ií]vel\b/.test(modelText);

  const isBipv =
    /\bbipv\b/.test(combinedEvidence) || /\bbipv\b/.test(modelText);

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

  // Conflict detection on mutually exclusive base cell materials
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
  return {
    templateKey,
    src: meta.path,
    isIllustrative: true,
    illustrativeLabel: 'Imagem ilustrativa',
    alt: input.name ? `${input.name} — ${meta.altPtBr}` : meta.altPtBr,
    reason,
  };
}

/**
 * Helper for UI surfaces to resolve an illustrative template only when no official image exists.
 */
export function resolveProductIllustrativeFallback(
  product: SolarPanelVisualInput & { product_type?: string | null }
): ResolvedSolarPanelVisual | null {
  const productType = product.productType ?? product.product_type;
  if (
    !isSolarPanelProduct({
      name: product.name,
      productType,
      specs: product.specs,
      categories: product.categories,
      category: product.category,
    })
  ) {
    return null;
  }

  return resolveSolarPanelTemplate({
    name: product.name,
    productType,
    technology: product.technology,
    specs: product.specs,
    categories: product.categories,
    category: product.category,
  });
}
