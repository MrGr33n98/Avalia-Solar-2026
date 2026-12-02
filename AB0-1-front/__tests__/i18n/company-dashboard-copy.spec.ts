import { COMPANY_DASHBOARD_COPY, companyDashboardText } from '@/lib/i18n/company-dashboard-copy';
import type { Locale } from '@/lib/i18n/navigation';

const TARGET_LOCALES: readonly Locale[] = ['en', 'es', 'pt-PT', 'zh-CN'];

describe('company-dashboard-copy', () => {
  it('ensures every dictionary entry has 4 non-empty translations (en, es, pt-PT, zh-CN)', () => {
    const entries = Object.entries(COMPANY_DASHBOARD_COPY);
    expect(entries.length).toBeGreaterThan(0);

    for (const [key, translations] of entries) {
      expect(key.trim().length).toBeGreaterThan(0);
      expect(translations).toHaveLength(4);
      translations.forEach((value, idx) => {
        expect(typeof value).toBe('string');
        expect(value.trim().length).toBeGreaterThan(0);
        // Verify lookup resolves for every target locale
        expect(companyDashboardText(TARGET_LOCALES[idx], key)).toBe(value);
      });
    }
  });

  it('passes through source string unchanged for pt-BR and unknown keys', () => {
    expect(companyDashboardText('pt-BR', 'Voltar ao painel')).toBe('Voltar ao painel');
    expect(companyDashboardText('en', 'unknown_key_identifier_999')).toBe('unknown_key_identifier_999');
    expect(companyDashboardText('zh-CN', 'Some Unregistered Text')).toBe('Some Unregistered Text');
  });

  it('is safe against Object.prototype keys', () => {
    const protoKeys = ['constructor', 'toString', 'valueOf', '__proto__', 'hasOwnProperty'];
    for (const key of protoKeys) {
      for (const locale of ['pt-BR', ...TARGET_LOCALES] as Locale[]) {
        expect(companyDashboardText(locale, key)).toBe(key);
      }
    }
  });

  it('interpolates parameters for both pt-BR and translated locales safely', () => {
    expect(
      companyDashboardText('pt-BR', 'Olá {name}, você tem {count} leads', { name: 'Ana', count: 5 })
    ).toBe('Olá Ana, você tem 5 leads');

    // Preserves unknown placeholders and ignores prototype keys in params
    expect(
      companyDashboardText('en', 'Item {id} ({constructor}) {missing}', { id: 42 })
    ).toBe('Item 42 ({constructor}) {missing}');
  });
});
