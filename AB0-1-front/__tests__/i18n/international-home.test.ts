import { HOME_COPY, HOME_RESOURCES, HOME_SECTION_LIMIT, loadHomeSections } from '@/lib/i18n/international-home';
import { INTERNATIONAL_PREFIXES, type InternationalResource } from '@/lib/i18n/routes';

describe('international home discovery', () => {
  it('loads each directory in the requested locale, bounds cards, and keeps a stable section order', async () => {
    const items = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, slug: 'item-' + (i + 1), title: 'Reviewed title', description: 'Reviewed description' }));
    const load = jest.fn(async () => ({ items }));
    const sections = await loadHomeSections('zh-CN', load);
    expect(sections.map(section => section.resource)).toEqual(HOME_RESOURCES);
    expect(load.mock.calls).toEqual(HOME_RESOURCES.map(resource => ['zh-CN', resource, '0']));
    expect(sections.every(section => section.status === 'ready' && section.items.length === HOME_SECTION_LIMIT)).toBe(true);
    expect(sections[0].items).toEqual(items.slice(0, HOME_SECTION_LIMIT));
  });

  it('isolates errors and distinguishes missing directory from an empty reviewed catalog', async () => {
    const sections = await loadHomeSections('es', async (_locale, resource: InternationalResource) => {
      if (resource === 'companies') throw new Error('network error');
      if (resource === 'blog') return null;
      return { items: [] };
    });
    expect(sections.map(({ resource, status, items }) => [resource, status, items])).toEqual([
      ['categories', 'empty', []], ['companies', 'unavailable', []],
      ['products', 'empty', []], ['blog', 'unavailable', []],
    ]);
  });

  it('provides complete nonempty messages for each international route locale', () => {
    expect(Object.keys(HOME_COPY).sort()).toEqual(Object.values(INTERNATIONAL_PREFIXES).sort());
    for (const messages of Object.values(HOME_COPY)) {
      expect(Object.keys(messages).sort()).toEqual(['all', 'discovery', 'unavailable']);
      expect(Object.values(messages).every(value => value.trim().length > 0)).toBe(true);
    }
  });
});
