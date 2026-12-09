import type { ProductCategoryFilter } from '@/hooks/useProducts';

/**
 * As imagens representam categorias, não SKUs comerciais.
 * Os IDs e contadores continuam vindo exclusivamente do backend.
 */
export const QUICK_PRODUCT_CATEGORIES = [
  {
    key: 'paineis',
    label: 'Painéis solares',
    name: 'Painéis Solares',
    imageSrc: '/3d-refined/A10_paineis-solares-256.webp',
    surfaces: ['rail', 'navbar'],
    aliases: [
      'paineis-solares',
      'painel-solar',
      'paineis',
      'modulos-fotovoltaicos',
      'modulo-fotovoltaico',
      'placas-solares',
    ],
    exclude: [],
  },
  {
    key: 'inversores',
    label: 'Inversores',
    name: 'Inversores',
    imageSrc: '/3d-refined/A08_inversores-256.webp',
    surfaces: ['rail', 'navbar'],
    aliases: ['inversores', 'inversor', 'inversores-solares'],
    exclude: ['microinversor'],
  },
  {
    key: 'baterias',
    label: 'Baterias',
    name: 'Baterias',
    imageSrc: '/3d-refined/A01_baterias-e-armazenamento-de-energia-256.webp',
    surfaces: ['rail', 'navbar'],
    aliases: ['baterias', 'bateria', 'baterias-e-armazenamento-de-energia'],
    exclude: [],
  },
  {
    key: 'estruturas',
    label: 'Estruturas',
    name: 'Estruturas e Fixação',
    imageSrc: '/3d-refined/A12_estruturas-e-fixacao-256.webp',
    surfaces: ['rail', 'navbar'],
    aliases: ['estruturas', 'estrutura', 'estruturas-e-fixacao', 'fixacao'],
    exclude: [],
  },
  {
    key: 'carregadores',
    label: 'Carregadores',
    name: 'Carregadores de Veículos Elétricos',
    imageSrc: '/3d-refined/D02_carregadores-residenciais-wallbox-256.webp',
    surfaces: ['rail', 'navbar'],
    aliases: ['carregadores-ve', 'carregadores', 'carregador', 'wallbox'],
    exclude: ['inversor'],
  },
  {
    key: 'cabos',
    label: 'Cabos e acess.',
    name: 'Cabos e Acessórios',
    imageSrc: '/images/product-categories/cabos-acessorios-3d.svg',
    surfaces: ['rail', 'navbar'],
    aliases: ['cabos-e-acessorios', 'cabos-acessorios', 'cabos', 'cabo', 'acessorios'],
    exclude: [],
  },
  {
    key: 'microinversores',
    label: 'Microinversores',
    name: 'Microinversores',
    imageSrc: '/images/product-categories/microinversores-3d.svg',
    surfaces: ['rail', 'navbar'],
    aliases: ['microinversores', 'microinversor'],
    exclude: [],
  },
  {
    key: 'kits',
    label: 'Kits solares',
    name: 'Kits Solares',
    imageSrc: '/3d-refined/G01_kits-solares-para-autossuficiencia-256.webp',
    surfaces: ['rail', 'navbar'],
    aliases: ['kits-solares', 'kit-solar', 'kits-fotovoltaicos', 'kit-fotovoltaico'],
    exclude: [],
  },
] as const;

export type QuickProductCategoryKey = (typeof QUICK_PRODUCT_CATEGORIES)[number]['key'];

/**
 * `rail`: carrossel de /products (inclui painéis solares e kits solares).
 * `navbar`: menu Produtos da navbar desktop.
 */
export type QuickProductCategorySurface = 'rail' | 'navbar';

export interface ResolvedQuickProductCategory {
  key: QuickProductCategoryKey;
  label: string;
  name: string;
  imageSrc: string;
  categoryId: number | null;
  count: number | null;
}

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * Previne falsos positivos: `inversores` não pode selecionar `microinversores`;
 * carregadores de inversor não podem ser interpretados como carregadores VE.
 * Prioriza match exato antes de alias parcial, mantendo uma única categoria por item.
 */
export function resolveQuickProductCategories(
  categories: ProductCategoryFilter[],
  surface: QuickProductCategorySurface = 'rail'
): ResolvedQuickProductCategory[] {
  const available = (categories || [])
    .filter((category) => Number.isInteger(category.id) && category.id > 0)
    .map((category) => ({
      category,
      values: [category.slug, category.seo_url, category.name]
        .filter((value): value is string => typeof value === 'string' && value.length > 0)
        .map(normalize),
    }));

  const definitions = QUICK_PRODUCT_CATEGORIES.filter((definition) =>
    (definition.surfaces as readonly QuickProductCategorySurface[]).includes(surface)
  );

  return definitions.map((definition) => {
    const aliases = definition.aliases.map(normalize);
    const excludes = definition.exclude.map(normalize);
    const candidates = available.filter(({ values }) =>
      values.every((value) => !excludes.some((excluded) => value.includes(excluded)))
    );
    const exact = candidates.find(({ values }) => values.some((value) => aliases.includes(value)));
    const partial = candidates.find(({ values }) =>
      values.some((value) => aliases.some((alias) => value.includes(alias)))
    );
    const match = (exact || partial)?.category ?? null;
    const count =
      match && Number.isInteger(match.products_count) && match.products_count >= 0
        ? match.products_count
        : null;

    return {
      key: definition.key,
      label: definition.label,
      name: definition.name,
      imageSrc: definition.imageSrc,
      categoryId: match?.id ?? null,
      count,
    };
  });
}
