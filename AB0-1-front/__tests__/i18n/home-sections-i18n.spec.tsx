import React from 'react';
import { render, screen } from '@testing-library/react';
import { LOCALES } from '@/lib/i18n/navigation';
import {
  HOME_FAQS_BY_LOCALE,
  HOME_FEATURES_BY_LOCALE,
  formatLocaleRating,
  homeText,
  localizeCategoryContent,
  localizeResponseTime,
} from '@/lib/i18n/home-copy';
import { getCoverageLabel } from '@/lib/company/coverage-label';
import { HomeCategoriesSection } from '@/components/home/HomeCategoriesSection';
import HomeComparisonPreview from '@/components/home/HomeComparisonPreview';
import RecommendedCompanyCard from '@/components/company/RecommendedCompanyCard';

const mockUseLocale = jest.fn();

jest.mock('@/components/i18n/LocaleProvider', () => ({
  useLocale: () => mockUseLocale(),
}));

jest.mock('next/image', () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) => {
    const rest = { ...props };
    delete rest.fill;
    delete rest.priority;
    delete rest.unoptimized;
    // eslint-disable-next-line @next/next/no-img-element
    return <img alt="" {...rest} />;
  },
}));

jest.mock('@/hooks/useComparison', () => ({
  useComparison: () => ({
    isInComparison: () => false,
    addToComparison: jest.fn(),
    removeFromComparison: jest.fn(),
    getCompanyPosition: () => null,
    canAddMore: true,
    count: 0,
    maxComparison: 3,
    isLoading: false,
  }),
}));

jest.mock('@/lib/analytics/hooks/useIntentTracking', () => ({
  useComparisonIntent: () => ({ trackComparisonUsage: jest.fn() }),
}));

jest.mock('@/components/quote/QuoteCTA', () => ({
  QuoteCTA: ({ shortLabel }: { shortLabel?: string }) => <button type="button">{shortLabel}</button>,
}));

describe('Home sections native i18n (5 locales)', () => {
  beforeEach(() => {
    mockUseLocale.mockReturnValue({ enabled: true, locale: 'en' });
  });

  it('provides complete 6 benefits and 5 FAQs in every supported locale', () => {
    for (const locale of LOCALES) {
      expect(HOME_FEATURES_BY_LOCALE[locale]).toHaveLength(6);
      expect(HOME_FAQS_BY_LOCALE[locale]).toHaveLength(5);
      for (const feat of HOME_FEATURES_BY_LOCALE[locale]) {
        expect(feat.title.trim().length).toBeGreaterThan(2);
        expect(feat.description.trim().length).toBeGreaterThan(5);
      }
    }
  });

  it('localizes standard solar and EV categories natively by slug or PT name', () => {
    const enCat = localizeCategoryContent('en', {
      name: 'Baterias e Armazenamento de Energia',
      slug: 'baterias-e-armazenamento-de-energia',
    });
    expect(enCat.name).toBe('Batteries & Energy Storage');
    expect(enCat.description).toContain('LFP');

    const zhCat = localizeCategoryContent('zh-CN', {
      name: 'Energia Solar Residencial',
      seo_url: 'energia-solar-residencial',
    });
    expect(zhCat.name).toBe('户用太阳能光伏');

    const esCat = localizeCategoryContent('es', {
      name: 'Estações Públicas e Postos Rápidos',
      slug: 'estacoes-publicas-e-postos-rapidos',
    });
    expect(esCat.name).toBe('Estaciones Públicas y Carga Rápida');

    // Falls back gracefully for unknown custom categories
    const custom = localizeCategoryContent('en', {
      name: 'Custom Category XYZ',
      short_description: 'Custom desc',
    });
    expect(custom).toEqual({ name: 'Custom Category XYZ', description: 'Custom desc' });
  });

  it('localizes coverage labels, ratings, and fallback response labels across locales', () => {
    expect(getCoverageLabel({ service_areas: [{ coverage_type: 'national' }] }, 'en')).toBe(
      'Nationwide coverage',
    );
    expect(getCoverageLabel({ coverage_states: ['SC', 'SP'] }, 'es')).toBe('2 estados atendidos');
    expect(getCoverageLabel({ coverage_cities: ['Florianópolis'] }, 'zh-CN')).toBe('1 个服务城市');
    expect(formatLocaleRating('en', 4.8)).toBe('4.8');
    expect(formatLocaleRating('pt-BR', 4.8)).toBe('4,8');
    expect(localizeResponseTime('en', 'Tempo de resposta não informado')).toBe('Response time N/A');
    expect(localizeResponseTime('en', '24h')).toBe('24h');
    expect(homeText('en', 'Benefício {index} de {total}', { index: 1, total: 6 })).toBe(
      'Benefit 1 of 6',
    );
  });

  it('renders HomeCategoriesSection in English with translated category titles and CTAs', () => {
    render(
      <HomeCategoriesSection
        usingFallbackCategories={false}
        categories={[
          {
            id: 1,
            name: 'Energia Solar Residencial',
            seo_url: 'energia-solar-residencial',
            short_description: 'Descrição PT',
          } as never,
        ]}
      />,
    );

    expect(screen.getByText('Find the right specialist')).toBeInTheDocument();
    expect(screen.getByText('Solutions by category')).toBeInTheDocument();
    expect(screen.getByText('Residential Solar Energy')).toBeInTheDocument();
    expect(screen.getByText('View companies')).toBeInTheDocument();
    expect(screen.getByText('Explore')).toBeInTheDocument();
    expect(screen.getByText('View all')).toBeInTheDocument();
  });

  it('renders RecommendedCompanyCard and HomeComparisonPreview in Spanish natively', () => {
    mockUseLocale.mockReturnValue({ enabled: true, locale: 'es' });

    render(
      <RecommendedCompanyCard
        company={{
          id: 10,
          name: 'Trends Solar',
          slug: 'trends-solar',
          verified: true,
          rating: { average: 0, count: 0 },
          response_time: { label: 'Tempo de resposta não informado' },
          projects: { label: 'Não informado' },
        } as never}
      />,
    );

    expect(screen.getByText('Sin reseñas')).toBeInTheDocument();
    expect(screen.getByText('Calificación')).toBeInTheDocument();
    expect(screen.getByText('Respuesta media')).toBeInTheDocument();
    expect(screen.getByText('Proyectos')).toBeInTheDocument();
    expect(screen.getByText('Ver perfil')).toBeInTheDocument();

    render(
      <HomeComparisonPreview
        companies={[
          {
            id: 1,
            name: 'Alpha Solar',
            slug: 'alpha-solar',
            verified: true,
            average_rating: 4.9,
            rating_count: 12,
            response_time_sla: '2h',
            delivered_projects_score: 50,
            warranty_years: 25,
          } as never,
          {
            id: 2,
            name: 'Beta Solar',
            slug: 'beta-solar',
            verified: false,
            average_rating: 0,
            rating_count: 0,
          } as never,
        ]}
      />,
    );

    expect(screen.getByText('Comparación transparente')).toBeInTheDocument();
    expect(screen.getByText('Compara empresas lado a lado')).toBeInTheDocument();
    expect(screen.getByText('Mejor valorada')).toBeInTheDocument();
    expect(screen.getByText('25 años')).toBeInTheDocument();
    expect(screen.getByText('Presupuesto')).toBeInTheDocument();
  });
});
