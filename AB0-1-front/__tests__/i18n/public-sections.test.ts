import { readPublicSections } from '@/lib/i18n/public-sections';
describe('international public sections', () => {
  it('retains supported locales and reviewed plain-text entries only', () => {
    expect(readPublicSections({ available_locales: ['pt-BR', 'en', 'fr', 'en'],
      faqs: [{ id: 1, question: 'Question?', answer: 'Answer' }, { id: 2, question: 'Bad?', answer: '<script>' }],
      services: [{ id: 3, name: 'Installation', description: 'Solar installation' }],
    })).toEqual({ availableLocales: ['pt-BR', 'en'], faqs: [{ id: 1, question: 'Question?', answer: 'Answer' }],
      services: [{ id: 3, name: 'Installation', description: 'Solar installation' }] });
  });
  it('falls back safely with older payloads', () => {
    expect(readPublicSections({})).toEqual({ availableLocales: [], faqs: [], services: [] });
  });
});
