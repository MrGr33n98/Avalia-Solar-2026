import { COMPARE_COPY, compareText, compareNumber, compareWarrantyLabel } from '@/lib/i18n/compare-copy';
import { COMPARISON_LIMITS } from '@/lib/comparison/config';
import { companyWarrantyLabel } from '@/lib/comparison/field-normalizers';
import type { Locale } from '@/lib/i18n/navigation';

const locales: Locale[] = ['en', 'es', 'pt-PT', 'zh-CN'];

describe('comparison locale contract', () => {
  it('covers every target language and preserves all interpolation placeholders', () => {
    for (const [source, targets] of Object.entries(COMPARE_COPY)) {
      expect(targets).toHaveLength(locales.length);
      for (const target of targets) {
        expect(target.trim()).not.toBe('');
        expect((target.match(/\{\w+\}/g) || []).sort()).toEqual((source.match(/\{\w+\}/g) || []).sort());
      }
      expect(compareText('pt-BR', source)).toBe(source);
    }
  });

  it('preserves identities and the canonical comparison limits', () => {
    expect(compareText('en', 'Remover {name} da comparação', { name: 'WEG {max}' })).toBe('Remove WEG {max} from comparison');
    expect(compareText('zh-CN', 'Você pode comparar até {max} empresas.', { max: COMPARISON_LIMITS.desktop })).toContain(String(COMPARISON_LIMITS.desktop));
    expect(compareText('en', 'No celular, compare até {max} empresas lado a lado.', { max: COMPARISON_LIMITS.mobile })).toContain(String(COMPARISON_LIMITS.mobile));
    expect(compareText('es', 'Model X-100')).toBe('Model X-100');
  });

  it('formats a rating without changing its value', () => {
    expect(compareNumber('en', 4.5, 1)).toBe('4.5');
    expect(compareNumber('pt-BR', 4.5, 1)).toBe('4,5');
    expect(compareNumber('zh-CN', 4.5, 1)).toBe('4.5');
  });

  it('preserves warranty provenance and unknown values', () => {
    expect(compareWarrantyLabel('en', companyWarrantyLabel(5, true))).toBe('5 years (company-declared)');
    expect(compareWarrantyLabel('en', companyWarrantyLabel(1, false))).toBe('1 year (unconfirmed)');
    expect(compareWarrantyLabel('en', companyWarrantyLabel(null, true))).toBeNull();
    expect(compareWarrantyLabel('pt-BR', companyWarrantyLabel(5, true))).toBe(companyWarrantyLabel(5, true));
    expect(compareWarrantyLabel('en', 'Fornecedor X')).toBe('Fornecedor X');
  });
});
