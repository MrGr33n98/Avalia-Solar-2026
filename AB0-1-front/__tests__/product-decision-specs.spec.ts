import type { Product, ProductSpecification } from '@/lib/api';
import { technicalFamily, keySpecifications, technicalProximity, orderDiscovery, comparisonGrid } from '@/lib/products/decision-specs';
import { formatProductSpecificationValue } from '@/lib/product-specifications';

const spec = (key: string, value: unknown, unit: string, family = 'solar.painel'): ProductSpecification =>
  ({ key, label: key, value, unit, value_unit: unit, product_type: family, type: 'decimal' });
const product = (id: number, specs: ProductSpecification[]): Product =>
  ({ id, name: 'Product ' + id, specs } as Product);
const panel = (id: number, power: unknown, efficiency: unknown) =>
  product(id, [spec('potencia_wp', power, 'Wp'), spec('eficiencia_pct', efficiency, '%')]);

describe('canonical product decision contract', () => {
  it('never infers family from names or mixed/missing templates', () => {
    expect(technicalFamily(panel(1, 450, 21))).toBe('solar.painel');
    expect(technicalFamily(product(2, []))).toBeUndefined();
    expect(technicalFamily(product(3, [spec('potencia_wp', 450, 'Wp'), spec('potencia_kw', 5, 'kW', 'solar.inversor')]))).toBeUndefined();
    expect(keySpecifications(product(4, [{ key: 'potencia_wp', label: 'Power', type: 'integer', value: 450 }]))).toEqual([]);
  });
  it('uses available canonical keys and preserves zero', () => {
    expect(keySpecifications(panel(1, 0, 21)).map(s => s.value)).toEqual([0, 21]);
  });
  it('ranks only descriptive proximity with at least two matching declared units', () => {
    const anchor = panel(1, 450, 21);
    const near = panel(2, '455', '21.2');
    const far = panel(3, 600, 25);
    const missing = product(4, [spec('potencia_wp', 450, 'Wp')]);
    const mismatch = panel(5, 450, 21);
    mismatch.specs![0].value_unit = 'kW';
    expect(technicalProximity(anchor, near)).toBeLessThan(technicalProximity(anchor, far)!);
    expect(technicalProximity(anchor, missing)).toBeNull();
    expect(technicalProximity(anchor, mismatch)).toBeNull();
    expect(orderDiscovery(anchor, [missing, far, near]).map(p => p.id)).toEqual([2, 3, 4]);
  });
  it('keeps matrix columns bounded and handles structured values', () => {
    expect(comparisonGrid(2)).toMatchObject({ minWidth: 304, criterionWidth: 96 });
    expect(comparisonGrid(2, false)).toMatchObject({
      minWidth: 0,
      criterionWidth: 0,
      gridTemplateColumns: 'repeat(2, minmax(0px, 1fr))',
    });
    expect(comparisonGrid(4).minWidth).toBe(656);
    expect(
      keySpecifications(
        product(9, [spec('potencia_kwp', 5.5, 'kWp', 'solar.kit'), spec('garantia_anos', 12, 'anos', 'solar.kit')])
      ).map(s => s.key)
    ).toEqual(['potencia_kwp', 'garantia_anos']);
    expect(formatProductSpecificationValue('660.0', 'pt-BR', 'integer')).toBe('660');
    expect(formatProductSpecificationValue('24.43', 'pt-BR', 'decimal')).toBe('24,43');
    expect(formatProductSpecificationValue('00042', 'pt-BR', 'string')).toBe('00042');
    expect(formatProductSpecificationValue(false, 'pt-BR', 'boolean')).toBe('Não');
    expect(formatProductSpecificationValue(['MC4', 'Type 2'])).toBe('MC4, Type 2');
    expect(formatProductSpecificationValue({ min: -40, max: 85 })).toBe('-40 – 85');
    expect(formatProductSpecificationValue({ min: 85, max: -40 })).toBe('Não informado');
  });
});
