import { SEO_CITIES } from '@/lib/constants/seo-cities';

export const STATE_NAMES: Record<string, string> = {
  AC: 'Acre',
  AL: 'Alagoas',
  AM: 'Amazonas',
  AP: 'Amapá',
  BA: 'Bahia',
  CE: 'Ceará',
  DF: 'Distrito Federal',
  ES: 'Espírito Santo',
  GO: 'Goiás',
  MA: 'Maranhão',
  MG: 'Minas Gerais',
  MS: 'Mato Grosso do Sul',
  MT: 'Mato Grosso',
  PA: 'Pará',
  PB: 'Paraíba',
  PE: 'Pernambuco',
  PI: 'Piauí',
  PR: 'Paraná',
  RJ: 'Rio de Janeiro',
  RN: 'Rio Grande do Norte',
  RO: 'Rondônia',
  RR: 'Roraima',
  RS: 'Rio Grande do Sul',
  SC: 'Santa Catarina',
  SE: 'Sergipe',
  SP: 'São Paulo',
  TO: 'Tocantins',
};

const VALID_BR_STATES = new Set(Object.keys(STATE_NAMES));
const SAFE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const KNOWN_CITY_NAMES: Record<string, string> = SEO_CITIES.reduce(
  (acc, item) => {
    const key = `${item.state.toUpperCase()}|${item.slug.toLowerCase()}`;
    acc[key] = item.name;
    return acc;
  },
  {} as Record<string, string>
);

export interface RawLocalRankingRecord {
  category_slug?: string | null;
  state?: string | null;
  city_slug?: string | null;
  city_name?: string | null;
  companies_count?: number | string | null;
  updated_at?: string | null;
}

export interface NormalizedLocalRanking {
  categorySlug: string;
  stateCode: string;
  stateSlug: string;
  citySlug: string;
  cityName: string;
  companiesCount?: number;
  updatedAt?: string;
}

export interface CityRankingLink {
  slug: string;
  name: string;
  href: string;
  companiesCount?: number;
  updatedAt?: string;
}

export interface StateRankingGroup {
  stateCode: string;
  stateName: string;
  cities: CityRankingLink[];
}

export interface CategoryRankingGroup {
  slug: string;
  name: string;
  totalRankings: number;
  states: StateRankingGroup[];
}

export function humanizeSlug(slug: string): string {
  return decodeURIComponent(slug)
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Valida e normaliza uma entrada de ranking local retornada pelo backend.
 * Garante INV-02: UF brasileira válida e slugs seguros.
 */
export function normalizeLocalRankingRecord(
  raw: RawLocalRankingRecord
): NormalizedLocalRanking | null {
  const categorySlug = String(raw.category_slug ?? '').trim().toLowerCase();
  const stateCode = String(raw.state ?? '').trim().toUpperCase();
  const citySlug = String(raw.city_slug ?? '').trim().toLowerCase();

  if (
    !categorySlug ||
    !citySlug ||
    !VALID_BR_STATES.has(stateCode) ||
    !SAFE_SLUG_PATTERN.test(categorySlug) ||
    !SAFE_SLUG_PATTERN.test(citySlug)
  ) {
    return null;
  }

  const explicitCityName = typeof raw.city_name === 'string' ? raw.city_name.trim() : '';
  const cityName =
    explicitCityName ||
    KNOWN_CITY_NAMES[`${stateCode}|${citySlug}`] ||
    humanizeSlug(citySlug);

  const parsedCount =
    raw.companies_count !== undefined && raw.companies_count !== null
      ? Number(raw.companies_count)
      : undefined;
  const companiesCount =
    parsedCount !== undefined && Number.isFinite(parsedCount) && parsedCount > 0
      ? Math.floor(parsedCount)
      : undefined;

  const updatedAt =
    typeof raw.updated_at === 'string' && raw.updated_at.trim()
      ? raw.updated_at.trim()
      : undefined;

  return {
    categorySlug,
    stateCode,
    stateSlug: stateCode.toLowerCase(),
    citySlug,
    cityName,
    companiesCount,
    updatedAt,
  };
}

/**
 * Agrupa exclusivamente combinações reais elegíveis (Categoria -> Estado -> Cidades).
 * Garante INV-01: zero produto cartesiano e zero links 404.
 */
export function groupLocalRankings(
  entries: RawLocalRankingRecord[],
  categoryNameBySlug: Record<string, string> = {}
): CategoryRankingGroup[] {
  const seenKeys = new Set<string>();
  const categoriesMap = new Map<
    string,
    { slug: string; name: string; statesMap: Map<string, CityRankingLink[]> }
  >();

  for (const raw of entries) {
    const normalized = normalizeLocalRankingRecord(raw);
    if (!normalized) continue;

    const dedupKey = `${normalized.categorySlug}|${normalized.stateSlug}|${normalized.citySlug}`;
    if (seenKeys.has(dedupKey)) continue;
    seenKeys.add(dedupKey);

    let categoryBucket = categoriesMap.get(normalized.categorySlug);
    if (!categoryBucket) {
      categoryBucket = {
        slug: normalized.categorySlug,
        name:
          categoryNameBySlug[normalized.categorySlug]?.trim() ||
          humanizeSlug(normalized.categorySlug),
        statesMap: new Map<string, CityRankingLink[]>(),
      };
      categoriesMap.set(normalized.categorySlug, categoryBucket);
    }

    let cities = categoryBucket.statesMap.get(normalized.stateCode);
    if (!cities) {
      cities = [];
      categoryBucket.statesMap.set(normalized.stateCode, cities);
    }

    cities.push({
      slug: normalized.citySlug,
      name: normalized.cityName,
      href: `/melhores-empresas/${normalized.categorySlug}/${normalized.stateSlug}/${normalized.citySlug}`,
      companiesCount: normalized.companiesCount,
      updatedAt: normalized.updatedAt,
    });
  }

  const groups: CategoryRankingGroup[] = Array.from(categoriesMap.values()).map((cat) => {
    const states: StateRankingGroup[] = Array.from(cat.statesMap.entries())
      .map(([stateCode, cities]) => ({
        stateCode,
        stateName: STATE_NAMES[stateCode] || stateCode,
        cities: cities.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
      }))
      .sort((a, b) => a.stateName.localeCompare(b.stateName, 'pt-BR'));

    const totalRankings = states.reduce((sum, st) => sum + st.cities.length, 0);

    return {
      slug: cat.slug,
      name: cat.name,
      totalRankings,
      states,
    };
  });

  return groups.sort(
    (a, b) => b.totalRankings - a.totalRankings || a.name.localeCompare(b.name, 'pt-BR')
  );
}
