import { CATALOG_UI, catalogUi } from '@/lib/i18n/catalog-ui';
import { LOCALES } from '@/lib/i18n/navigation';

describe('localized catalog UI', () => {
  it('keeps the original labels when preview is disabled', () => {
    expect(catalogUi('zh-CN', false).quote).toBe('Solicitar orçamento');
    expect(catalogUi('en', true).quote).toBe('Request a quote');
  });
  it('has complete dictionaries and preserves interpolation', () => {
    const keys = Object.keys(CATALOG_UI['pt-BR']).sort();
    for (const locale of LOCALES) {
      expect(Object.keys(CATALOG_UI[locale]).sort()).toEqual(keys);
      expect(Object.values(CATALOG_UI[locale]).every((v) => v.trim())).toBe(true);
      expect(CATALOG_UI[locale].whatsapp).toContain('{name}');
    }
  });
});
