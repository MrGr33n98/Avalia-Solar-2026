import { catalogAlternates, localizedCatalogPath } from '@/lib/i18n/seo';

describe('contrato de SEO internacional (não publicado)', () => {
  it('preserva a URL brasileira e só inclui idiomas publicados', () => {
    expect(catalogAlternates('/products/42-modelo', ['pt-BR', 'en', 'zh-CN'])).toEqual({
      'pt-BR': '/products/42-modelo',
      en: '/en/products/42-modelo',
      'zh-CN': '/zh-cn/products/42-modelo',
      'x-default': '/products/42-modelo',
    });
    expect(catalogAlternates('/products/42', ['en'])).toEqual({});
  });

  it('não prefixa áreas privadas, caminhos externos ou query strings', () => {
    for (const path of ['/dashboard', '/api/v1/products', '//example.com', '/products?q=x', '/companies/weg/claim', '/companies/weg/quote', '/categories/../admin']) {
      expect(() => localizedCatalogPath(path, 'en')).toThrow();
    }
  });
});
