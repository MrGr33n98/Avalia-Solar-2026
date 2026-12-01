import { readPreviewFields } from '@/lib/i18n/content-preview';

const sample = {
  resource: 'products', id: 42, locale: 'en', source_locale: 'pt-BR',
  fields: { description: 'Power 10 kW', sku: 'altered', short_description: '<script>bad</script>' },
};

describe('prévia de conteúdo aprovado', () => {
  it('filtra campos de identidade e HTML', () => {
    expect(readPreviewFields(sample, 'products', 42, 'en')).toEqual({ description: 'Power 10 kW' });
  });
  it('descarta dados de outro idioma, recurso ou id', () => {
    expect(readPreviewFields(sample, 'products', 42, 'es')).toEqual({});
    expect(readPreviewFields(sample, 'companies', 42, 'en')).toEqual({});
    expect(readPreviewFields(sample, 'products', 43, 'en')).toEqual({});
    expect(readPreviewFields(null, 'products', 42, 'en')).toEqual({});
  });
});
