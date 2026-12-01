import { INTERNATIONAL_FAQ } from '@/lib/i18n/international-faq';
import { INTERNATIONAL_PREFIXES } from '@/lib/i18n/routes';

describe('international home FAQ', () => {
  it('includes five questions for each supported international locale', () => {
    for (const locale of Object.values(INTERNATIONAL_PREFIXES)) {
      expect(INTERNATIONAL_FAQ[locale].items).toHaveLength(5);
      expect(INTERNATIONAL_FAQ[locale].items.every(([q, a]) => q.trim() && a.trim())).toBe(true);
    }
  });
});
