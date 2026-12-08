import { parseCatalogReturn, sameCatalogLocation } from '@/lib/products/catalog-return';
import { enabledTechnicalFamily, technicalAttributeHref } from '@/lib/products/technical-discovery';
import { CommunicationSurfaceManager, isBlockingMarketplaceSurface } from '@/lib/communication-surface-manager';
import type { ProductSpecification } from '@/lib/api';

describe('marketplace hardening contracts', () => {
  it('preserves only recent tab-local catalog return context', () => {
    const value = { href: '/products?category_id=76&page=2', productId: 6, y: 540, view: 'list', at: 1000, pending: true };
    expect(parseCatalogReturn(JSON.stringify(value), 2000)).toEqual(value);
    expect(sameCatalogLocation('/products?page=2&category_id=76', value.href)).toBe(true);
    expect(sameCatalogLocation('/products?page=3&category_id=76', value.href)).toBe(false);
    for (const href of ['https://evil.test/products', '//evil.test/products', '/products/compare', '/products#hidden', '/products/../dashboard']) {
      expect(parseCatalogReturn(JSON.stringify({ ...value, href }), 2000)).toBeNull();
    }
    expect(parseCatalogReturn(JSON.stringify(value), 2_000_000)).toBeNull();
    expect(parseCatalogReturn(JSON.stringify({ ...value, y: -1 }), 2000)).toBeNull();
  });

  it('requires canonical enabled family and a filterable value with declared units', () => {
    const spec: ProductSpecification = { key: 'potencia_kw', label: 'Potência', product_type: 'solar.inversor', type: 'decimal', value: 5, unit: 'kW', value_unit: 'kW', filterable: true };
    expect(enabledTechnicalFamily('solar.inversor', false, true)).toBeNull();
    expect(enabledTechnicalFamily('solar.painel', false, true)).toBe('solar.painel');
    expect(enabledTechnicalFamily('unknown', true, true)).toBeNull();
    expect(technicalAttributeHref(spec, false, true)).toBeNull();
    const href = technicalAttributeHref(spec, true, false);
    expect(href).not.toBeNull();
    const query = new URL(href!, 'https://catalog.invalid').searchParams;
    expect(query.get('product_type')).toBe('solar.inversor');
    expect(query.get('specs[potencia_kw][eq]')).toBe('5');
    expect(technicalAttributeHref({ ...spec, value_unit: 'W' }, true, false)).toBeNull();
    expect(technicalAttributeHref({ ...spec, filterable: false }, true, false)).toBeNull();
    expect(technicalAttributeHref({ ...spec, value: '5 kW' }, true, false)).toBeNull();
    const booleanLink = technicalAttributeHref({ ...spec, key: 'bifacial', product_type: 'solar.painel', type: 'boolean', value: false }, false, true);
    expect(new URL(booleanLink!, 'https://catalog.invalid').searchParams.get('specs[bifacial][eq]')).toBe('false');
  });

  it('prevents a stale modal cleanup from releasing another owner and respects RFQ precedence', () => {
    const filter = CommunicationSurfaceManager.claim('filters_drawer');
    const comparison = CommunicationSurfaceManager.claim('comparison');
    const otherComparison = CommunicationSurfaceManager.claim('comparison');
    const quote = CommunicationSurfaceManager.claim('quote_wizard');
    try {
      expect(CommunicationSurfaceManager.active).toBe('quote_wizard');
      expect(isBlockingMarketplaceSurface(CommunicationSurfaceManager.active)).toBe(true);
      comparison();
      quote();
      expect(CommunicationSurfaceManager.active).toBe('comparison');
      otherComparison();
      expect(CommunicationSurfaceManager.active).toBe('filters_drawer');
      filter();
      expect(CommunicationSurfaceManager.active).toBe('none');
    } finally { comparison(); otherComparison(); quote(); filter(); }
  });
});
