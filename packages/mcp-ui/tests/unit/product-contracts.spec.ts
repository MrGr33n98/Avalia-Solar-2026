import { describe, expect, it } from 'vitest';
import {
  CompareProductsPayloadSchema,
  GetProductDetailsPayloadSchema,
  GetProductFacetsPayloadSchema,
  SearchProductsPayloadSchema,
} from '../../src/contracts/products';

describe('MCP Public Product Contract Schemas', () => {
  const baseEnvelope = {
    schema_version: '1.0.0' as const,
    data_as_of: '2026-12-16T18:00:00Z',
    source_type: 'company_declared' as const,
    limitations: ['Especificações em source_reported não comprovam comparação conclusiva.'],
  };

  it('validates search_products separating Brand, Manufacturer, Family, and null unknown fields', () => {
    const payload = {
      ...baseEnvelope,
      data: {
        products: [
          {
            identity: {
              id: 7740,
              name: 'ZK FD600',
              sku: 'ZK-FD600-SOLAR-PUMP',
              slug: 'zk-fd600-solar-pump',
              detail_url: 'https://www.avaliasolar.com.br/products/7740-zk-fd600',
              image_url: null,
              product_family: { product_type: 'solar.inversor', label: 'Inversores Solares' },
              brand: { id: 10, name: 'ZK Inverter', slug: 'zk-inverter', logo_url: null, initials: 'ZK' },
              manufacturer: null,
            },
            short_description: 'Inversor para bombeamento solar.',
            categories: [{ id: 12, name: 'Inversores', slug: 'inversores' }],
            key_specifications: [
              {
                key: 'potencia_kw',
                label: 'Potência Nominal',
                product_type: 'solar.inversor',
                value_type: 'decimal' as const,
                value: 11,
                original_unit: 'kW',
                normalized_unit: 'kW',
                verification_status: 'source_reported' as const,
                measurement_condition: null,
                comparison_eligible: false,
                ranking_eligible: false,
                evidence: null,
              },
            ],
            declared_suppliers_count: 1,
            offer_available: false,
            verification_summary: { verified_specs_count: 0, source_reported_specs_count: 1, total_specs_count: 1 },
          },
        ],
        total_count: 1,
        next_cursor: null,
        applied_filters: { query: 'FD600' },
      },
    };

    const parsed = SearchProductsPayloadSchema.parse(payload);
    expect(parsed.data.products[0].identity.manufacturer).toBeNull();
    expect(parsed.data.products[0].offer_available).toBe(false);
  });

  it('validates get_product_details with DeclaredSupplierRelationship and empty ProductOffer', () => {
    const payload = {
      ...baseEnvelope,
      data: {
        product: {
          identity: {
            id: 7740,
            name: 'ZK FD600',
            sku: 'ZK-FD600',
            slug: 'zk-fd600',
            detail_url: 'https://www.avaliasolar.com.br/products/7740',
            image_url: null,
            product_family: { product_type: 'solar.inversor', label: 'Inversores Solares' },
            brand: null,
            manufacturer: null,
          },
          short_description: null,
          description: null,
          image_urls: [],
          categories: [],
          specifications: [],
          declared_suppliers: [
            {
              company_id: 5451,
              company_name: 'ZK Inverter',
              company_slug: 'zk-inverter',
              company_logo_url: null,
              profile_url: 'https://www.avaliasolar.com.br/companies/zk-inverter',
              relationship_type: 'catalog_owner' as const,
              verification_state: 'unverified' as const,
              authorized: false,
              declaration_only: true,
              availability: 'unknown' as const,
              territories: [],
              offers: [],
            },
          ],
          variants: [],
          commercial_offer: {
            offer_id: null,
            availability: 'unknown' as const,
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
    };

    const parsed = GetProductDetailsPayloadSchema.parse(payload);
    expect(parsed.data.product.commercial_offer.price).toBeNull();
    expect(parsed.data.product.declared_suppliers[0].declaration_only).toBe(true);
  });

  it('validates compare_products allowing descriptive rows while keeping ranking_eligible=false', () => {
    const payload = {
      ...baseEnvelope,
      source_type: 'platform_derived' as const,
      data: {
        comparison_mode: 'homogeneous' as const,
        conclusive_comparison_allowed: false,
        descriptive_display_allowed: true as const,
        ranking_disabled_reason: 'Comparação técnica sem vencedor automático ou ranking sem evidência verificada.',
        products: [
          {
            id: 1,
            name: 'Painel A',
            sku: 'SKU-A',
            slug: 'painel-a',
            detail_url: null,
            image_url: null,
            product_family: { product_type: 'solar.painel', label: 'Painéis Solares' },
            brand: null,
            manufacturer: null,
          },
          {
            id: 2,
            name: 'Painel B',
            sku: 'SKU-B',
            slug: 'painel-b',
            detail_url: null,
            image_url: null,
            product_family: { product_type: 'solar.painel', label: 'Painéis Solares' },
            brand: null,
            manufacturer: null,
          },
        ],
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
                product_id: 1,
                value: 550,
                original_unit: 'Wp',
                normalized_unit: 'Wp',
                verification_status: 'source_reported' as const,
                measurement_condition: null,
                comparison_eligible: false,
                ranking_eligible: false as const,
                evidence: null,
              },
              {
                product_id: 2,
                value: 585,
                original_unit: 'Wp',
                normalized_unit: 'Wp',
                verification_status: 'source_reported' as const,
                measurement_condition: null,
                comparison_eligible: false,
                ranking_eligible: false as const,
                evidence: null,
              },
            ],
          },
        ],
        non_comparable: [
          { key: 'potencia_wp', label: 'Potência Nominal', unit: 'Wp', type: 'integer', reason: 'conditions_unverified' },
        ],
        technical_coverage: {
          '1': { reported: 1, verified: 0, total: 1 },
          '2': { reported: 1, verified: 0, total: 1 },
        },
      },
    };

    const parsed = CompareProductsPayloadSchema.parse(payload);
    expect(parsed.data.conclusive_comparison_allowed).toBe(false);
    expect(parsed.data.descriptive_rows).toHaveLength(1);
  });

  it('validates get_product_facets envelope', () => {
    const parsed = GetProductFacetsPayloadSchema.parse({
      ...baseEnvelope,
      source_type: 'platform_derived',
      data: {
        product_type: 'solar.painel',
        families: [
          {
            product_type: 'solar.painel',
            label: 'Painéis Solares',
            filterable_specs_count: 7,
            comparable_specs_count: 7,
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
            available_count: 100,
            options: { min: 330, max: 700 },
          },
        ],
        categories: [],
        brands: [],
      },
    });
    expect(parsed.data.facets[0].key).toBe('potencia_wp');
  });
});
