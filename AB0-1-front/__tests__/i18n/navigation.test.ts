import {
  DEFAULT_LOCALE, LOCALES, LOCALE_LABELS, NAVIGATION_MESSAGES,
  resolveLocale, formatNavigationCount,
} from '@/lib/i18n/navigation';

describe('contrato de internacionalização da navegação', () => {
  it('aceita somente os cinco idiomas e usa pt-BR como fallback', () => {
    expect(LOCALES).toHaveLength(5);
    for (const locale of LOCALES) expect(resolveLocale(locale)).toBe(locale);
    for (const invalid of [null, undefined, '', 'fr', '__proto__', 'EN', {}]) {
      expect(resolveLocale(invalid)).toBe(DEFAULT_LOCALE);
    }
  });

  it('mantém dicionários completos e variáveis de contagem', () => {
    const keys = Object.keys(NAVIGATION_MESSAGES[DEFAULT_LOCALE]).sort();
    for (const locale of LOCALES) {
      const messages = NAVIGATION_MESSAGES[locale];
      expect(LOCALE_LABELS[locale]).toBeTruthy();
      expect(Object.keys(messages).sort()).toEqual(keys);
      expect(Object.values(messages).every((value) => value.trim().length > 0)).toBe(true);
      expect(messages.selected).toContain('{count}');
      expect(messages.unread).toContain('{count}');
      expect(formatNavigationCount(messages.selected, 3, locale)).toContain('3');
    }
  });

  it('preserva o idioma original por padrão', () => {
    expect(NAVIGATION_MESSAGES[DEFAULT_LOCALE].companies).toBe('Empresas');
    expect(NAVIGATION_MESSAGES.en.companies).toBe('Companies');
    expect(NAVIGATION_MESSAGES['zh-CN'].companies).toBe('企业');
  });
});
