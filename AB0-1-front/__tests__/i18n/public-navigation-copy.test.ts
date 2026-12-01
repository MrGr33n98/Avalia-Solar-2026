import { publicNavigationText } from '@/lib/i18n/public-navigation-copy';
import { FOOTER_DISCOVERY_SECTIONS } from '@/lib/site';
describe('public navigation labels', () => {
  it('translates fixed labels without changing paths or city identity', () => {
    expect(publicNavigationText('en', 'Energia Solar')).toBe('Solar energy');
    expect(publicNavigationText('zh-CN', 'Energia solar em Florianópolis')).toBe('Florianópolis 的太阳能');
    expect(publicNavigationText('pt-BR', 'Energia Solar')).toBe('Energia Solar');
    expect(publicNavigationText('en', 'constructor')).toBe('constructor');
    expect(publicNavigationText('en', '/companies')).toBe('/companies');
  });
  it('has English labels for the current footer discovery sections', () => {
    for (const link of Object.values(FOOTER_DISCOVERY_SECTIONS).flat()) {
      const translated = publicNavigationText('en', link.label);
      expect(translated.trim()).not.toBe('');
      if (!['Cookies', 'DMCA'].includes(link.label)) expect(translated).not.toBe(link.label);
    }
  });
});
