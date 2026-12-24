import type { z } from 'zod';
import type {
  CompareProductsPayloadSchema,
  GetProductDetailsPayloadSchema,
  GetProductFacetsPayloadSchema,
  ProductSummary,
  SearchProductsPayloadSchema,
} from '../contracts/products';
import { CONTRACT_VERSION } from '../contracts/schemas';

const SAMPLE_TIMESTAMP = '2026-12-16T18:00:00Z';

export const FIXTURE_PRODUCT_ONE: ProductSummary = {
  identity: {
    id: 7740,
    name: 'Módulo Fotovoltaico ZN 585W Bifacial TOPCon',
    sku: 'ZN-585-TBC',
    slug: '7740-modulo-fotovoltaico-zn-585w-bifacial-topcon',
    detail_url: 'https://www.avaliasolar.com.br/products/7740-modulo-fotovoltaico-zn-585w-bifacial-topcon',
    image_url: null,
    visual: {
      kind: 'illustrative',
      src: 'https://www.avaliasolar.com.br/product-templates/solar-panel/bifacial.webp',
      is_illustrative: true,
      label: 'Imagem ilustrativa',
      template_key: 'bifacial',
      alt: 'Módulo Fotovoltaico ZN 585W Bifacial TOPCon — Painel solar bifacial (imagem ilustrativa)',
      reason: 'db_illustrative_template',
      image_status: 'illustrative_template',
    },
    product_family: {
      product_type: 'solar.painel',
      label: 'Painéis Solares',
    },
    brand: {
      id: 202,
      name: 'ZN Solar',
      slug: 'zn-solar',
      logo_url: null,
      initials: 'ZS',
    },
    manufacturer: {
      company_id: 3538,
      name: 'SolarMax Brasil',
      slug: 'solarmax-brasil',
      profile_url: 'https://www.avaliasolar.com.br/companies/solarmax-brasil',
      logo_url: null,
      verification_state: 'platform_verified',
    },
  },
  short_description: 'Módulo N-Type TOPCon bifacial para projetos comerciais e usinas.',
  categories: [
    { id: 12, name: 'Módulos Fotovoltaicos', slug: 'modulos-fotovoltaicos' },
  ],
  key_specifications: [
    {
      key: 'potencia_wp',
      label: 'Potência Nominal',
      product_type: 'solar.painel',
      value_type: 'integer',
      value: 585,
      original_unit: 'Wp',
      normalized_unit: 'Wp',
      verification_status: 'source_reported',
      measurement_condition: 'STC',
      comparison_eligible: false,
      ranking_eligible: false,
      evidence: {
        status: 'source_reported',
        source_url: 'https://example.com/datasheets/zn-585.pdf',
        source_locator: null,
        document_revision: 'rev-2026.1',
        measurement_condition: 'STC',
        observed_at: null,
        verified_at: null,
      },
    },
    {
      key: 'eficiencia_modulo',
      label: 'Eficiência do Módulo',
      product_type: 'solar.painel',
      value_type: 'decimal',
      value: 22.6,
      original_unit: '%',
      normalized_unit: '%',
      verification_status: 'source_reported',
      measurement_condition: 'STC',
      comparison_eligible: false,
      ranking_eligible: false,
      evidence: null,
    },
  ],
  declared_suppliers_count: 1,
  offer_available: false,
  verification_summary: {
    verified_specs_count: 0,
    source_reported_specs_count: 2,
    total_specs_count: 2,
  },
};

export const FIXTURE_PRODUCT_TWO: ProductSummary = {
  identity: {
    id: 7741,
    name: 'Módulo Fotovoltaico ZN 550W PERC',
    sku: 'ZN-550-PRC',
    slug: '7741-modulo-fotovoltaico-zn-550w-perc',
    detail_url: 'https://www.avaliasolar.com.br/products/7741-modulo-fotovoltaico-zn-550w-perc',
    image_url: null,
    product_family: {
      product_type: 'solar.painel',
      label: 'Painéis Solares',
    },
    brand: {
      id: 202,
      name: 'ZN Solar',
      slug: 'zn-solar',
      logo_url: null,
      initials: 'ZS',
    },
    manufacturer: null,
  },
  short_description: 'Módulo monocristalino para telhados residenciais e comerciais.',
  categories: [
    { id: 12, name: 'Módulos Fotovoltaicos', slug: 'modulos-fotovoltaicos' },
  ],
  key_specifications: [
    {
      key: 'potencia_wp',
      label: 'Potência Nominal',
      product_type: 'solar.painel',
      value_type: 'integer',
      value: 550,
      original_unit: 'Wp',
      normalized_unit: 'Wp',
      verification_status: 'source_reported',
      measurement_condition: 'STC',
      comparison_eligible: false,
      ranking_eligible: false,
      evidence: null,
    },
    {
      key: 'eficiencia_modulo',
      label: 'Eficiência do Módulo',
      product_type: 'solar.painel',
      value_type: 'decimal',
      value: 21.3,
      original_unit: '%',
      normalized_unit: '%',
      verification_status: 'source_reported',
      measurement_condition: 'STC',
      comparison_eligible: false,
      ranking_eligible: false,
      evidence: null,
    },
  ],
  declared_suppliers_count: 1,
  offer_available: false,
  verification_summary: {
    verified_specs_count: 0,
    source_reported_specs_count: 2,
    total_specs_count: 2,
  },
};

export const FIXTURE_PRODUCTS_SEARCH: z.infer<typeof SearchProductsPayloadSchema> = {
  schema_version: CONTRACT_VERSION,
  data_as_of: SAMPLE_TIMESTAMP,
  source_type: 'company_declared',
  data: {
    products: [FIXTURE_PRODUCT_ONE, FIXTURE_PRODUCT_TWO],
    total_count: 2,
    next_cursor: null,
    applied_filters: {
      product_type: 'solar.painel',
      sort: 'relevance',
    },
  },
  limitations: [
    'Especificações marcadas como source_reported refletem dados declarados pela fonte sem auditoria documental.',
    'Vínculos com empresas são cadastrais e não comprovam oferta comercial, preço, estoque ou distribuição autorizada.',
  ],
};

export const FIXTURE_PRODUCT_DETAIL: z.infer<typeof GetProductDetailsPayloadSchema> = {
  schema_version: CONTRACT_VERSION,
  data_as_of: SAMPLE_TIMESTAMP,
  source_type: 'company_declared',
  data: {
    product: {
      identity: FIXTURE_PRODUCT_ONE.identity,
      short_description: FIXTURE_PRODUCT_ONE.short_description,
      description:
        'Módulo fotovoltaico N-Type TOPCon de alta potência com vidro duplo e certificação declarada em catálogo público.',
      image_urls: [],
      categories: FIXTURE_PRODUCT_ONE.categories,
      specifications: FIXTURE_PRODUCT_ONE.key_specifications,
      declared_suppliers: [
        {
          company_id: 3538,
          company_name: 'SolarMax Brasil',
          company_slug: 'solarmax-brasil',
          company_logo_url: null,
          profile_url: 'https://www.avaliasolar.com.br/companies/solarmax-brasil',
          relationship_type: 'catalog_owner',
          verification_state: 'platform_verified',
          authorized: false,
          declaration_only: true,
          availability: 'unknown',
          territories: ['SP', 'MG'],
          offers: [],
        },
      ],
      variants: [
        {
          id: FIXTURE_PRODUCT_TWO.identity.id,
          sku: FIXTURE_PRODUCT_TWO.identity.sku,
          name: FIXTURE_PRODUCT_TWO.identity.name,
          slug: FIXTURE_PRODUCT_TWO.identity.slug,
          detail_url: FIXTURE_PRODUCT_TWO.identity.detail_url,
          relation_kind: 'sibling_model',
          distinguishing_specs: FIXTURE_PRODUCT_TWO.key_specifications,
        },
      ],
      commercial_offer: {
        offer_id: null,
        availability: 'unknown',
        price: null,
        currency: null,
        stock: null,
        lead_time_days: null,
        installation_available: null,
        coverage: null,
        commercial_terms: null,
      },
    },
  },
  limitations: [
    'Especificações marcadas como source_reported refletem dados declarados pela fonte sem auditoria documental.',
    'Vínculos com empresas são cadastrais e não comprovam oferta comercial, preço, estoque ou distribuição autorizada.',
    'Nenhuma oferta comercial ativa registrada em ProductOffer; preço e disponibilidade permanecem desconhecidos.',
  ],
};

export const FIXTURE_PRODUCT_COMPARE: z.infer<typeof CompareProductsPayloadSchema> = {
  schema_version: CONTRACT_VERSION,
  data_as_of: SAMPLE_TIMESTAMP,
  source_type: 'company_declared',
  data: {
    comparison_mode: 'homogeneous',
    conclusive_comparison_allowed: false,
    descriptive_display_allowed: true,
    ranking_disabled_reason:
      'Comparação técnica descritiva sem vencedor automático ou ranking conclusivo.',
    products: [FIXTURE_PRODUCT_ONE.identity, FIXTURE_PRODUCT_TWO.identity],
    conclusive_rows: [],
    descriptive_rows: [
      {
        key: 'potencia_wp',
        label: 'Potência Nominal',
        family: 'solar.painel',
        unit: 'Wp',
        type: 'integer',
        conclusive_comparable: false,
        non_comparable_reason: 'conditions_unverified',
        values: [
          {
            product_id: 7740,
            value: 585,
            original_unit: 'Wp',
            normalized_unit: 'Wp',
            verification_status: 'source_reported',
            measurement_condition: 'STC',
            comparison_eligible: false,
            ranking_eligible: false,
            evidence: null,
          },
          {
            product_id: 7741,
            value: 550,
            original_unit: 'Wp',
            normalized_unit: 'Wp',
            verification_status: 'source_reported',
            measurement_condition: 'STC',
            comparison_eligible: false,
            ranking_eligible: false,
            evidence: null,
          },
        ],
      },
      {
        key: 'eficiencia_modulo',
        label: 'Eficiência do Módulo',
        family: 'solar.painel',
        unit: '%',
        type: 'decimal',
        conclusive_comparable: false,
        non_comparable_reason: 'conditions_unverified',
        values: [
          {
            product_id: 7740,
            value: 22.6,
            original_unit: '%',
            normalized_unit: '%',
            verification_status: 'source_reported',
            measurement_condition: 'STC',
            comparison_eligible: false,
            ranking_eligible: false,
            evidence: null,
          },
          {
            product_id: 7741,
            value: 21.3,
            original_unit: '%',
            normalized_unit: '%',
            verification_status: 'source_reported',
            measurement_condition: 'STC',
            comparison_eligible: false,
            ranking_eligible: false,
            evidence: null,
          },
        ],
      },
    ],
    non_comparable: [
      {
        key: 'potencia_wp',
        label: 'Potência Nominal',
        unit: 'Wp',
        type: 'integer',
        reason: 'conditions_unverified',
      },
    ],
    technical_coverage: {
      '7740': { reported: 2, verified: 0, total: 2 },
      '7741': { reported: 2, verified: 0, total: 2 },
    },
  },
  limitations: [
    'Comparação apresentada em modo estritamente descritivo; nenhuma linha possui evidência verificada conclusiva.',
    'Especificações source_reported não sustentam ranking técnico nem recomendação de vencedor.',
  ],
};

export const FIXTURE_PRODUCT_FACETS: z.infer<typeof GetProductFacetsPayloadSchema> = {
  schema_version: CONTRACT_VERSION,
  data_as_of: SAMPLE_TIMESTAMP,
  source_type: 'platform_derived',
  data: {
    product_type: 'solar.painel',
    families: [
      {
        product_type: 'solar.painel',
        label: 'Painéis Solares',
        filterable_specs_count: 6,
        comparable_specs_count: 8,
      },
      {
        product_type: 'solar.inversor',
        label: 'Inversores Solares',
        filterable_specs_count: 7,
        comparable_specs_count: 9,
      },
    ],
    facets: [
      {
        key: 'potencia_wp',
        label: 'Potência Nominal',
        type: 'integer',
        unit: 'Wp',
        product_type: 'solar.painel',
        seo_weight: 10,
        available_count: 2,
        options: { min: 550, max: 585 },
      },
      {
        key: 'tecnologia',
        label: 'Tecnologia da Célula',
        type: 'enum',
        unit: null,
        product_type: 'solar.painel',
        seo_weight: 8,
        available_count: 2,
        options: [
          { value: 'TOPCon', count: 1 },
          { value: 'PERC', count: 1 },
        ],
      },
    ],
    categories: [
      { id: 12, name: 'Módulos Fotovoltaicos', slug: 'modulos-fotovoltaicos', products_count: 2 },
    ],
    brands: [
      { id: 202, name: 'ZN Solar', slug: 'zn-solar', products_count: 2 },
    ],
  },
  limitations: [
    'Facetas refletem apenas produtos ativos e atributos cadastrados (inclusive source_reported).',
  ],
};
