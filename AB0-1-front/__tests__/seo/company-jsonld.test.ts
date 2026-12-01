import { buildCompanyFaqJsonLd, buildCompanyLocalBusinessJsonLd } from '@/lib/seo/company-jsonld';
import type { Company } from '@/lib/api';

describe('company-jsonld', () => {
  const baseCompany = {
    id: 944,
    name: 'GoodWe Brasil',
    slug: 'goodwe-brasil',
    description: 'A GoodWe é uma fabricante global de inversores fotovoltaicos e armazenamento.',
    city: 'São Paulo',
    state: 'SP',
    verified: false,
    category_name: 'Inversores',
    categories: [
      { id: 77, name: 'Inversores', seo_url: 'inversores-solares' },
      { id: 76, name: 'Baterias e Armazenamento de Energia', seo_url: 'baterias-armazenamento' },
    ],
    working_hours: 'Consulte horário',
  } as unknown as Company;

  it('omits unverified priceRange and invalid openingHours, and derives knowsAbout from real categories', () => {
    const schema = buildCompanyLocalBusinessJsonLd({
      company: baseCompany,
      canonicalUrl: 'https://www.avaliasolar.com.br/companies/goodwe-brasil',
    });

    expect(schema.priceRange).toBeUndefined();
    expect(schema.openingHours).toBeUndefined();
    expect(schema.knowsAbout).toEqual([
      'Inversores',
      'Baterias e Armazenamento de Energia',
    ]);
  });

  it('emits openingHours only when structured schedule format is provided', () => {
    const schema = buildCompanyLocalBusinessJsonLd({
      company: {
        ...baseCompany,
        working_hours: 'Mo-Fr 08:00-18:00',
      } as Company,
      canonicalUrl: 'https://www.avaliasolar.com.br/companies/goodwe-brasil',
    });

    expect(schema.openingHours).toBe('Mo-Fr 08:00-18:00');
  });

  it('builds factual FAQ JSON-LD without unverified claims or broken concatenation', () => {
    const faq = buildCompanyFaqJsonLd({
      company: baseCompany,
      canonicalUrl: 'https://www.avaliasolar.com.br/companies/goodwe-brasil',
    });

    const answers = faq.mainEntity.map((item) => item.acceptedAnswer.text);
    expect(answers[0]).not.toMatch(/verificados/i);
    expect(answers[1]).toBe(baseCompany.description);
    expect(answers[1]).not.toMatch(/atua com A GoodWe/);
    expect(answers[2]).not.toMatch(/comparativo de preços|atendimento rápido/i);
  });
});

