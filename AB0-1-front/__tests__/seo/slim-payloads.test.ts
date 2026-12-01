import {
  slimCategoryForClient,
  slimCategoryForHome,
  slimCompanyForCard,
} from '@/lib/seo/slim-payloads';
import type { Category, Company } from '@/lib/api';

describe('slim-payloads', () => {
  it('strips faqs, seo_description, and long descriptions from Home category DTO', () => {
    const heavyCategory = {
      id: 70,
      name: 'Energia Solar',
      seo_url: 'energia-solar',
      status: 'active',
      featured: true,
      description: 'A'.repeat(500),
      short_description: 'Resumo curto da categoria solar.',
      seo_description: 'Meta description longa que não precisa ir no RSC da Home.',
      faqs: [{ id: 1, question: 'Q?', answer: 'A.' }],
      indexability: { indexable: true },
    } as unknown as Category;

    const slim = slimCategoryForHome(heavyCategory) as Record<string, unknown>;
    expect(slim.faqs).toBeUndefined();
    expect(slim.seo_description).toBeUndefined();
    expect(slim.indexability).toBeUndefined();
    expect(slim.name).toBe('Energia Solar');
  });

  it('strips faqs from CategoryPageClient DTO because FAQSection renders server-side', () => {
    const category = {
      id: 70,
      name: 'Energia Solar',
      seo_url: 'energia-solar',
      faqs: [{ id: 1, question: 'Q?', answer: 'A.' }],
    } as unknown as Category;

    const slim = slimCategoryForClient(category) as Record<string, unknown>;
    expect(slim.faqs).toBeUndefined();
    expect(slim.name).toBe('Energia Solar');
  });

  it('truncates description and strips heavy nested category blobs from Company card DTO', () => {
    const heavyCompany = {
      id: 1,
      name: 'Empresa Teste',
      slug: 'empresa-teste',
      description: 'B'.repeat(900),
      city: 'Florianópolis',
      state: 'SC',
      coverage_cities: Array.from({ length: 30 }, (_, i) => `Cidade ${i}`),
      categories: [
        {
          id: 70,
          name: 'Energia Solar',
          seo_url: 'energia-solar',
          description: 'C'.repeat(400),
          faqs: [{ id: 1, question: 'Q', answer: 'A' }],
        },
      ],
    } as unknown as Company;

    const slim = slimCompanyForCard(heavyCompany);
    expect(slim.description.length).toBeLessThanOrEqual(260);
    expect(slim.coverage_cities?.length).toBe(12);
    expect((slim.categories?.[0] as Record<string, unknown>).description).toBeUndefined();
    expect((slim.categories?.[0] as Record<string, unknown>).faqs).toBeUndefined();
  });
});

