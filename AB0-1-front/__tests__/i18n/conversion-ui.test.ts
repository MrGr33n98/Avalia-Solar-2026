import { CONVERSION_UI, conversionUi } from '@/lib/i18n/conversion-ui';
import { LOCALES } from '@/lib/i18n/navigation';

describe('conversion localization', () => {
  it('retains original labels by default', () => {
    expect(conversionUi('en', false).quote).toBe('Solicitar orçamento');
    expect(conversionUi('zh-CN', true).quote).toBe('请求报价');
  });
  it('keeps all dictionaries and interpolation placeholders complete', () => {
    const keys = Object.keys(CONVERSION_UI['pt-BR']).sort();
    for (const locale of LOCALES) {
      const copy = CONVERSION_UI[locale];
      expect(Object.keys(copy).sort()).toEqual(keys);
      expect(Object.values(copy).every(v => v.trim())).toBe(true);
      expect(copy.add).toContain('{name}');
      expect(copy.remove).toContain('{name}');
      expect(copy.ratingOf).toContain('{rating}');
    }
  });
});
