import { isInternationalPreviewPath, localeFromPath, internationalHome } from '@/lib/i18n/routes';

describe('international preview route allowlist', () => {
  it('accepts only supported prefixes and public detail routes', () => {
    expect(localeFromPath('/pt-pt/products/42-model')).toBe('pt-PT');
    expect(internationalHome('zh-CN')).toBe('/zh-cn');
    expect(internationalHome('pt-BR')).toBe('/');
    for (const path of ['/en', '/en/products', '/es/companies', '/pt-pt/categories', '/zh-cn/blog', '/es/products/42-model', '/pt-pt/companies/weg', '/zh-cn/blog/solar', '/en/categories/inversores']) {
      expect(isInternationalPreviewPath(path)).toBe(true);
    }
  });
  it('does not allow private routes, encoded delimiters or unsupported locales', () => {
    for (const path of ['/en/dashboard', '/en/api/v1', '/en/companies/weg/claim', '/en/products/%2e%2e', '/en/categories/../admin', '/fr', '/constructor']) {
      expect(isInternationalPreviewPath(path)).toBe(false);
    }
  });
});
