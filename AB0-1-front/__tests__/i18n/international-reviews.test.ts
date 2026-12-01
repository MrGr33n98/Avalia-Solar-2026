import { REVIEW_COPY, readReviewPreviews } from '@/lib/i18n/international-reviews';
import { INTERNATIONAL_PREFIXES } from '@/lib/i18n/routes';

describe('international review previews', () => {
  const row = { id: 1, rating: 5, original: 'Bom atendimento.', translated: 'Good service.' };

  it('retains only allowed fields and drops duplicates and malformed reviews', () => {
    expect(readReviewPreviews([
      { ...row, user_id: 12, metadata: { email: 'hidden' } },
      row, { ...row, id: 2, rating: 6 }, { ...row, id: 3, original: '<script>' },
      { ...row, id: 4, translated: '' }, { ...row, id: '5' },
    ])).toEqual([row]);
    expect(readReviewPreviews(null)).toEqual([]);
  });

  it('caps the preview and covers all international locales', () => {
    expect(readReviewPreviews(Array.from({ length: 15 }, (_, i) => ({ ...row, id: i + 1 })))).toHaveLength(10);
    expect(Object.keys(REVIEW_COPY).sort()).toEqual(Object.values(INTERNATIONAL_PREFIXES).sort());
    for (const copy of Object.values(REVIEW_COPY)) {
      expect(Object.keys(copy).sort()).toEqual(['note', 'original', 'rating', 'title', 'translated']);
      expect(Object.values(copy).every(value => value.trim())).toBe(true);
    }
  });
});
