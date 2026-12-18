jest.mock('@/lib/server/performance/products', () => ({
  getInitialProducts: jest.fn().mockResolvedValue(null),
}));

import { buildCategoryPageMetadata, formatCategoryTitle } from '@/lib/seo/category-metadata';
import { evaluateCategoryFacetsPolicy } from '@/lib/seo/facets-policy';
import { generateMetadata as generateProductsMetadata } from '@/app/products/page';
import { FOOTER_DISCOVERY_SECTIONS } from '@/lib/site';

describe('GSC Remediation SEO Policies', () => {
  it('preserves CDSI-064 pagination contract while marking facet filters noindex, follow', () => {
    const p1 = evaluateCategoryFacetsPolicy({});
    expect(p1.noindex).toBe(false);

    const p3 = evaluateCategoryFacetsPolicy({ page: '3' });
    expect(p3.validPage).toBe(true);
    expect(p3.pageNumber).toBe(3);
    expect(p3.selfCanonicalPageNumber).toBe(3);
    expect(p3.noindex).toBe(false);

    const filtered = evaluateCategoryFacetsPolicy({ project_types: 'Residenciais' });
    expect(filtered.hasFacetFilters).toBe(true);
    expect(filtered.noindex).toBe(true);
  });

  it('caps category titles at 60 characters including long names and pagination suffixes', () => {
    const longCatTitle = formatCategoryTitle(
      'Mercado Livre de Energia (ACL) | Empresas no Brasil | Avalia Solar'
    );
    expect(longCatTitle.length).toBeLessThanOrEqual(60);
    expect(longCatTitle.endsWith(' | Avalia Solar')).toBe(true);

    const pagedTitle = formatCategoryTitle(
      'Energia Solar Residencial | Empresas e Soluções',
      ' — Página 3'
    );
    expect(pagedTitle.length).toBeLessThanOrEqual(60);

    const metadata = buildCategoryPageMetadata({
      category: {
        id: 1,
        name: 'Energia Solar Residencial',
        slug: 'energia-solar-residencial',
        seo_url: 'energia-solar-residencial',
        seo_title: 'Energia Solar Residencial | Empresas e Soluções',
      } as never,
      searchParams: { page: '3' },
    });
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    expect(metadata.alternates?.canonical).toBe(
      'https://www.avaliasolar.com.br/categories/energia-solar-residencial?page=3'
    );
    expect(metadata.robots).toBeUndefined();
  });

  it('builds dedicated metadata, canonical, and facet robots for /products', async () => {
    const clean = await generateProductsMetadata({ searchParams: {} });
    expect(clean.title).toBe('Equipamentos e Produtos Solares | Avalia Solar');
    expect(String(clean.title).length).toBeLessThanOrEqual(60);
    expect(clean.alternates?.canonical).toBe('https://www.avaliasolar.com.br/products');
    expect(clean.robots).toEqual({ index: true, follow: true });

    const filtered = await generateProductsMetadata({ searchParams: { category_id: '12' } });
    expect(filtered.alternates?.canonical).toBe('https://www.avaliasolar.com.br/products');
    expect(filtered.robots).toEqual({ index: false, follow: true });
  });

  it('exposes internal SSR footer link to /categories/mercado-livre-de-energia', () => {
    expect(FOOTER_DISCOVERY_SECTIONS.companies).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ href: '/categories/mercado-livre-de-energia' }),
      ])
    );
  });
});
