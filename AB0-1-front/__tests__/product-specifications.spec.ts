import { formatProductSpecificationValue } from '@/lib/product-specifications';

describe('formatProductSpecificationValue', () => {
  it('preserves false and zero as explicit values', () => {
    expect(formatProductSpecificationValue(false)).toBe('Não');
    expect(formatProductSpecificationValue(false, 'en')).toBe('No');
    expect(formatProductSpecificationValue(false, 'zh-CN')).toBe('否');
    expect(formatProductSpecificationValue(0)).toBe('0');
    expect(formatProductSpecificationValue('0')).toBe('0');
  });

  it('keeps exact decimal strings and marks unknown values', () => {
    expect(formatProductSpecificationValue('21.123456789')).toBe('21.123456789');
    expect(formatProductSpecificationValue(null)).toBe('Não informado');
    expect(formatProductSpecificationValue(undefined)).toBe('Não informado');
    expect(formatProductSpecificationValue('  ')).toBe('Não informado');
  });
});
