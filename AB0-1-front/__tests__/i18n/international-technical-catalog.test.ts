import { readTechnicalSpecs, technicalLabel, technicalValue, readCatalogProducts, TECHNICAL_LABELS } from '@/lib/i18n/international-technical-catalog';

describe('international technical catalog', () => {
  const power = { key: 'potencia_wp', label: 'Potência Nominal', type: 'integer', unit: 'Wp', value: '550' };
  const efficiency = { key: 'eficiencia_pct', label: 'Eficiência', type: 'decimal', unit: '%', value: '21.123456789' };

  it('preserves exact values and units while localizing labels', () => {
    const specs = readTechnicalSpecs([power, efficiency]);
    expect(specs).toEqual([power, efficiency]);
    expect(technicalLabel('en', power.label)).toBe('Rated power');
    expect(technicalLabel('zh-CN', power.label)).toBe('额定功率');
    expect(technicalValue('es', specs[1])).toBe('21.123456789 %');
    expect(Object.values(TECHNICAL_LABELS).every(labels => labels.length === 4 && labels.every(Boolean))).toBe(true);
  });

  it('rejects commercial and malformed payloads while retaining explicit false', () => {
    const bool = { key: 'compat_bateria', label: 'Compatível com Bateria', type: 'boolean', unit: null, value: false };
    const specs = readTechnicalSpecs([power, power, { ...power, key: 'price', unit: 'BRL' }, { ...power, key: 'invalid', value: '<script>' }, { ...power, key: 'custom', label: 'Internal' }, bool]);
    expect(specs).toEqual([power, bool]);
    expect(technicalValue('en', specs[1])).toBe('No');
  });

  it('only keeps bounded public catalog fields', () => {
    const product = { id: 42, name: 'Model X', description: 'Reviewed description' };
    expect(readCatalogProducts([{ ...product, private_cost: 100 }, product, { ...product, id: 43, description: '' }])).toEqual([product]);
    expect(readCatalogProducts(Array.from({ length: 20 }, (_, i) => ({ ...product, id: i + 1 })))).toHaveLength(12);
  });
});
