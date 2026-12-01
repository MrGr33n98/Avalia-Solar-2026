import { browserLocale } from '@/lib/i18n/navigation';
import { localeSwitchDestination, publicNavigationPath } from '@/lib/i18n/routes';

describe('locale switch routing', () => {
  it('keeps home and directory routes in the requested language', () => {
    expect(localeSwitchDestination('/', 'en', true)).toBe('/en');
    expect(localeSwitchDestination('/en/companies', 'zh-CN', true)).toBe('/zh-cn/companies');
    expect(localeSwitchDestination('/es/products', 'pt-BR', true)).toBe('/products');
    expect(publicNavigationPath('/blog', 'es')).toBe('/es/blog');
  });
  it('never invents an unverified translated detail or private route', () => {
    expect(localeSwitchDestination('/en/products/42-model', 'es', true, ['en', 'pt-BR'])).toBeNull();
    expect(localeSwitchDestination('/en/products/42-model', 'es', true, ['en', 'es'])).toBe('/es/products/42-model');
    expect(localeSwitchDestination('/en/products/42-model', 'pt-BR', true)).toBe('/products/42-model');
    expect(localeSwitchDestination('/dashboard', 'en', true)).toBeNull();
    expect(localeSwitchDestination('/products/42-model', 'en', true)).toBeNull();
    expect(localeSwitchDestination('/', 'en', false)).toBeNull();
    expect(publicNavigationPath('/login', 'es')).toBe('/login');
  });
  it('resolves supported browser preferences without relaxing strict API locales', () => {
    expect(browserLocale(['fr-FR', 'en-GB'])).toBe('en');
    expect(browserLocale(['pt-PT'])).toBe('pt-PT');
    expect(browserLocale(['zh-Hant', 'zh-Hans-CN'])).toBe('zh-CN');
    expect(browserLocale(['fr'])).toBe('pt-BR');
  });
});
