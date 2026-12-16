import type { Company } from '@/lib/api';
import {
  buildCompanyFaqJsonLd,
  buildCompanyLocalBusinessJsonLd,
} from '@/lib/seo/company-jsonld';
import {
  buildCompanySeoDescription,
  buildCompanySeoTitle,
} from '@/lib/seo/company-metadata';

const buildMockCompany = (overrides: Partial<Company> = {}): Company =>
  ({
    id: 5451,
    name: 'ZK Inverter',
    slug: 'zk-inverter',
    segment: 'supplier',
    country_code: 'CN',
    state: 'GUANGDONG',
    city: 'Shenzhen',
    status: 'active',
    verified: false,
    business_verification_status: 'unverified',
    category: 'Inversores',
    category_name: 'Inversores para bombeamento solar',
    description: 'Fabricante de inversores para bombeamento solar e VFD.',
    website: 'https://www.zkinverter.com',
    phone: '+86 13725501611',
    email: 'frank@zundrive.com',
    address: '',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    rating_avg: 0,
    rating_count: 0,
    ...overrides,
  }) as Company;

describe('Company SEO Wave A hardening (G01, G07, G08, G14)', () => {
  it('does not claim verified status or fast service in FAQ JSON-LD when company is unverified (G01)', () => {
    const company = buildMockCompany({ verified: false, business_verification_status: 'unverified' });
    const faq = buildCompanyFaqJsonLd({
      company,
      canonicalUrl: 'https://www.avaliasolar.com.br/companies/zk-inverter',
    });

    const jsonText = JSON.stringify(faq);
    expect(faq.mainEntity[0].name).not.toMatch(/confiável e verificada/i);
    expect(jsonText).not.toMatch(/dados cadastrais e operacionais verificados/i);
    expect(jsonText).not.toMatch(/atendimento rápido/i);
    expect(jsonText).not.toMatch(/clientes auditados/i);
  });

  it('confirms verification in FAQ JSON-LD only when verified is true (G01)', () => {
    const company = buildMockCompany({ verified: true, rating_avg: 4.8, rating_count: 12 });
    const faq = buildCompanyFaqJsonLd({
      company,
      canonicalUrl: 'https://www.avaliasolar.com.br/companies/zk-inverter',
    });

    expect(faq.mainEntity[0].name).toMatch(/é verificada/i);
    expect(faq.mainEntity[0].acceptedAnswer.text).toMatch(/perfil verificado/i);
    expect(faq.mainEntity[0].acceptedAnswer.text).toMatch(/4\.8\/5\.0/);
  });

  it('omits review items without publishable author instead of emitting synthetic Cliente verificado (G14)', () => {
    const company = buildMockCompany({ verified: true, rating_avg: 5, rating_count: 2 });
    const jsonLd = buildCompanyLocalBusinessJsonLd({
      company,
      canonicalUrl: 'https://www.avaliasolar.com.br/companies/zk-inverter',
      reviews: [
        { rating: 5, comment: 'Sem nome de autor', created_at: '2026-01-02', user: { name: '   ' } },
        { rating: 4, comment: 'Excelente suporte técnico', created_at: '2026-01-03', user: { name: 'João Silva' } },
      ],
    });

    expect(Array.isArray(jsonLd.review)).toBe(true);
    expect(jsonLd.review).toHaveLength(1);
    expect(JSON.stringify(jsonLd)).not.toContain('Cliente verificado');
  });

  it('uses Organization type for suppliers/international entities and omits fabricated priceRange/Portuguese/EV defaults (G07)', () => {
    const company = buildMockCompany();
    const jsonLd = buildCompanyLocalBusinessJsonLd({
      company,
      canonicalUrl: 'https://www.avaliasolar.com.br/companies/zk-inverter',
    });

    expect(jsonLd['@type']).toBe('Organization');
    expect(jsonLd.priceRange).toBeUndefined();
    expect(jsonLd.areaServed).toBeUndefined();
    expect((jsonLd.contactPoint as Record<string, unknown>)?.availableLanguage).toBeUndefined();
    expect(jsonLd.knowsAbout).toEqual(['Inversores para bombeamento solar', 'Inversores']);
  });

  it('preserves curated seo_title and seo_description without keyword gates or mid-word slicing (G08)', () => {
    const title = buildCompanySeoTitle({
      name: 'ZK Inverter',
      segment: 'supplier',
      seo_title: 'ZK Inverter – Inversores para Bombeamento Solar e VFD',
    });
    expect(title).toBe('ZK Inverter – Inversores para Bombeamento Solar e VFD');

    const desc = buildCompanySeoDescription({
      name: 'ZK Inverter',
      segment: 'supplier',
      rating_avg: 4.5,
      rating_count: 3,
      seo_description:
        'Fabricante especializada em inversores para bombeamento solar agrícola, automação industrial e sistemas híbridos com suporte OEM para integradores no Brasil e exterior.',
    });
    expect(desc.length).toBeLessThanOrEqual(160);
    expect(desc.startsWith('Fabricante especializada')).toBe(true);
    expect(desc).toMatch(/…$/);
  });
});
