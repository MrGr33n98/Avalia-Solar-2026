import { decodeTechnicalFilters, encodeTechnicalFilters } from '@/lib/products/technical-filter-query';

describe('technical filter query', () => {
  it('round trips signed numeric ranges, categorical selection and false', () => {
    const input = { potencia_wp: [450, 600] as [number, number], temp_coef_pct: [-0.4, -0.2] as [number, number], tipo_celula: 'mono', bifacial: false };
    const query = encodeTechnicalFilters(input);
    expect(query.get('specs[potencia_wp][min]')).toBe('450');
    expect(query.get('specs[bifacial][eq]')).toBe('false');
    expect(query.get('specs[tipo_celula][in][]')).toBe('mono');
    expect(decodeTechnicalFilters(query)).toEqual(input);
  });

  it('preserves multienum options across URL serialization', () => {
    const query = encodeTechnicalFilters({ cell_architectures: ['topcon', 'hjt'] });
    expect(query.getAll('specs[cell_architectures][in][]')).toEqual(['hjt', 'topcon']);
    expect(decodeTechnicalFilters(query)).toEqual({ cell_architectures: ['hjt', 'topcon'] });
  });

  it('ignores invalid intervals and reserved keys', () => {
    const query = new URLSearchParams();
    query.set('specs[potencia_wp][min]', '700');
    query.set('specs[potencia_wp][max]', '400');
    query.set('specs[__proto__][eq]', 'true');
    expect(decodeTechnicalFilters(query)).toEqual({});
  });
});
