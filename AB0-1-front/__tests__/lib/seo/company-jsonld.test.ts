import { buildCompanyLocalBusinessJsonLd } from '@/lib/seo/company-jsonld';
import { formatCompanyLocation } from '@/lib/seo/company-location';
import type { Company } from '@/lib/api';

const baseCompany = {
  id: 1,
  slug: 'greenflux-solar',
  name: 'GreenFlux Solar',
  city: 'São Paulo',
  state: 'SP',
  country_code: 'BR',
  status: 'active',
  verified: true,
  category: 'Integradores',
  description: 'Empresa solar',
  website: 'https://greenflux.example',
  phone: '',
  address: '',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
} as Company;

describe('buildCompanyLocalBusinessJsonLd & formatCompanyLocation', () => {
  it('emite addressCountry BR para empresa brasileira válida', () => {
    const jsonLd = buildCompanyLocalBusinessJsonLd({
      company: baseCompany,
      canonicalUrl: 'https://www.avaliasolar.com.br/companies/greenflux-solar',
    });

    expect(jsonLd.address).toMatchObject({
      '@type': 'PostalAddress',
      addressLocality: 'São Paulo',
      addressRegion: 'SP',
      addressCountry: 'BR',
    });
    expect(formatCompanyLocation(baseCompany)).toBe('São Paulo, SP');
  });

  it('usa country_code real e limpa parênteses para empresa estrangeira sem UF', () => {
    const foreign = {
      ...baseCompany,
      country_code: 'NL',
      state: '',
      city: 'Amsterdã (Holanda)',
    };
    const jsonLd = buildCompanyLocalBusinessJsonLd({
      company: foreign,
      canonicalUrl: 'https://www.avaliasolar.com.br/companies/greenflux-solar',
    });

    expect(jsonLd.address).toEqual({
      '@type': 'PostalAddress',
      addressLocality: 'Amsterdã',
      addressCountry: 'NL',
    });
    expect(formatCompanyLocation(foreign)).toBe('Amsterdã, Holanda');
  });

  it('respeita country_code estrangeiro mesmo quando state legado está preenchido', () => {
    const foreignWithState = {
      ...baseCompany,
      country_code: 'DE',
      state: 'BY',
      city: 'Munique',
    };
    const jsonLd = buildCompanyLocalBusinessJsonLd({
      company: foreignWithState,
      canonicalUrl: 'https://www.avaliasolar.com.br/companies/greenflux-solar',
    });

    expect(jsonLd.address).toEqual({
      '@type': 'PostalAddress',
      addressLocality: 'Munique',
      addressCountry: 'DE',
    });
  });

  it('não emite BR quando coordenadas estão fora do Brasil sem country_code estrangeiro', () => {
    const outsideBr = {
      ...baseCompany,
      country_code: 'BR',
      state: '',
      city: 'Amsterdã',
      latitude: 52.3676,
      longitude: 4.9041,
    };
    const jsonLd = buildCompanyLocalBusinessJsonLd({
      company: outsideBr,
      canonicalUrl: 'https://www.avaliasolar.com.br/companies/greenflux-solar',
    });

    expect((jsonLd.address as Record<string, unknown>)?.addressCountry).toBeUndefined();
  });
});
