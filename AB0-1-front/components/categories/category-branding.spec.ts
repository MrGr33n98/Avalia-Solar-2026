import { familySlugs, resolveBannerFamily, bannerCopy } from './category-branding';
import { LOCALES } from '@/lib/i18n/navigation';

describe('category branding registry', () => {
  it('maps all 50 unique active category slugs', () => {
    const slugs = Object.values(familySlugs).flat();
    expect(slugs).toHaveLength(50);
    expect(new Set(slugs).size).toBe(50);
    for (const [family, members] of Object.entries(familySlugs)) {
      for (const slug of members) expect(resolveBannerFamily(slug)).toBe(family);
    }
  });
  it('inherits family for future child categories and resolves unknown categories', () => {
    expect(resolveBannerFamily('future-category','mobilidade-eletrica')).toBe('mobility');
    expect(resolveBannerFamily('future-category')).toBe('default');
  });
  it('has copy for each supported locale', () => {
    for (const locale of LOCALES) expect(bannerCopy[locale].headline).toBeTruthy();
  });
});
