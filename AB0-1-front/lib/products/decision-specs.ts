import type { Product, ProductSpecification } from '@/lib/api';

const FAMILY_KEYS: Record<string, readonly string[]> = {
  'solar.painel': ['potencia_wp', 'eficiencia_pct', 'tipo_celula', 'garantia_produto_anos'],
  'solar.inversor': ['potencia_kw', 'fases', 'mppt', 'eficiencia_pct'],
  'solar.bateria': ['capacidade_kwh', 'tecnologia', 'potencia_saida_kw', 'tensao_v'],
  'solar.kit': ['potencia_kwp', 'geracao_mensal_kwh', 'tensao_sistema_v', 'garantia_anos'],
  'ev.wallbox': ['potencia_kw', 'conector_tipo', 'fases', 'corrente_max_a'],
  'ev.dc_rapido': ['potencia_kw', 'conectores', 'tensao_v', 'corrente_a'],
  'ev.ocpp_software': ['ocpp_version', 'billing', 'multi_site', 'api'],
};

export function technicalFamily(product: Pick<Product, 'specs'>): string | undefined {
  const specs = product.specs || [];
  if (!specs.length || specs.some(spec => !spec.product_type)) return;
  const families = new Set(specs.map(spec => spec.product_type));
  return families.size === 1 ? specs[0].product_type : undefined;
}

export function keySpecifications(product: Pick<Product, 'specs'>): ProductSpecification[] {
  const specs = (product.specs || []).filter(spec => spec.value !== undefined && spec.value !== null && spec.value !== '' && spec.key !== 'price');
  const family = technicalFamily(product);
  const keys = family ? FAMILY_KEYS[family] : undefined;
  return keys ? keys.flatMap(key => specs.filter(spec => spec.key === key).slice(0, 1)) : [];
}

function finiteNumber(value: unknown): number | null {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^-?\d+(?:\.\d+)?$/.test(value))) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/** Descriptive proximity only, never compatibility or performance superiority.
 * Requires matching canonical families and at least two comparable numeric fields
 * with identical declared units. Does not promote records with missing data. */
export function technicalProximity(anchor: Product, candidate: Product): number | null {
  const family = technicalFamily(anchor);
  if (!family || technicalFamily(candidate) !== family) return null;
  const keys = FAMILY_KEYS[family] || [];
  const distances: number[] = [];
  for (const key of keys) {
    const a = anchor.specs?.find(spec => spec.key === key);
    const b = candidate.specs?.find(spec => spec.key === key);
    if (!a || !b || !a.unit || a.unit !== b.unit || a.value_unit !== a.unit || b.value_unit !== b.unit || !['decimal', 'integer'].includes(a.type) || a.type !== b.type) continue;
    const av = finiteNumber(a.value), bv = finiteNumber(b.value);
    if (av === null || bv === null) continue;
    distances.push(Math.abs(av - bv) / Math.max(Math.abs(av), Math.abs(bv), 1));
  }
  return distances.length >= 2 ? distances.reduce((sum, distance) => sum + distance, 0) / distances.length : null;
}

export function orderDiscovery(anchor: Product, candidates: Product[]): Product[] {
  return candidates.map((product, index) => ({ product, index, distance: technicalProximity(anchor, product) }))
    .sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity) || a.index - b.index)
    .map(item => item.product);
}

export function comparisonGrid(count: number, hasCriteria = true) {
  if (!hasCriteria) {
    const productWidth = count <= 2 ? 0 : 156;
    return {
      gridTemplateColumns: 'repeat(' + count + ', minmax(' + productWidth + 'px, 1fr))',
      minWidth: count <= 2 ? 0 : count * productWidth,
      criterionWidth: 0,
    };
  }
  const criterionWidth = count <= 2 ? 96 : 112;
  const productWidth = count <= 2 ? 104 : 136;
  return {
    gridTemplateColumns: criterionWidth + 'px repeat(' + count + ', minmax(' + productWidth + 'px, 1fr))',
    minWidth: criterionWidth + count * productWidth,
    criterionWidth,
  };
}
