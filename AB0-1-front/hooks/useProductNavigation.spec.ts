import { normalizeProductNavigation } from './useProductNavigation';

describe('normalizeProductNavigation', () => {
  it('descarta IDs inválidos, marcas sem produtos e selos desconhecidos', () => {
    const result = normalizeProductNavigation({
      categories: [
        { id: 41, name: 'Painéis Solares', slug: 'paineis-solares', products_count: 12 },
        { id: 0, name: 'Inválida', products_count: 3 },
        { id: 42, name: '', products_count: 1 },
      ],
      brands: [
        {
          id: 7,
          name: 'Parceira',
          slug: 'parceira',
          products_count: 4,
          featured: true,
          partner_tier: 'founding_partner',
        },
        { id: 8, name: 'Selo Falso', slug: 'falso', products_count: 2, partner_tier: 'gold' },
        { id: 9, name: 'Vazia', slug: 'vazia', products_count: 0 },
        { id: -1, name: 'Negativa', products_count: 5 },
      ],
    });

    expect(result.categories).toEqual([
      {
        id: 41,
        name: 'Painéis Solares',
        slug: 'paineis-solares',
        seo_url: null,
        products_count: 12,
      },
    ]);
    expect(result.brands.map((brand) => brand.id)).toEqual([7, 8]);
    expect(result.brands[0]).toMatchObject({
      partnerTier: 'founding_partner',
      featured: true,
      logoUrl: null,
    });
    expect(result.brands[1]).toMatchObject({ partnerTier: null, featured: false, initials: 'SE' });
  });

  it('tolera payload ausente ou malformado', () => {
    expect(normalizeProductNavigation(null)).toEqual({ categories: [], brands: [] });
    expect(normalizeProductNavigation({ categories: 'x' })).toEqual({ categories: [], brands: [] });
  });
});
