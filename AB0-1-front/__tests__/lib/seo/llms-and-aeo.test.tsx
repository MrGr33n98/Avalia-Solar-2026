import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { buildLlmsTxt, buildLlmsFullTxt, type AeoSummaryData } from '@/lib/seo/llms-builder';
import LocalDirectAnswerBlock, { computeLocalAggregateStats } from '@/components/seo/LocalDirectAnswerBlock';
import { isLocalPageIndexable, LOCAL_PAGE_MIN_COMPANIES, LOCAL_PAGE_MIN_REVIEWS } from '@/lib/seo/local-page-quality';

const sampleSummary: AeoSummaryData = {
  reference_date: '2026-12-05',
  companies_count: 142,
  categories_count: 8,
  approved_reviews_count: 520,
  top_categories: [
    { id: 1, name: 'Energia Solar Residencial', slug: 'energia-solar-residencial', companies_count: 85 },
  ],
  local_rankings: [
    { category_slug: 'energia-solar-residencial', state: 'mt', city_slug: 'cuiaba' },
  ],
};

describe('llms.txt and llms-full.txt builders', () => {
  it('renders real metrics without unverified claims', () => {
    const txt = buildLlmsTxt(sampleSummary);
    expect(txt).toContain('Empresas ativas no diretório: 142');
    expect(txt).toContain('Categorias ativas: 8');
    expect(txt).toContain('Avaliações públicas aprovadas: 520');
    expect(txt).toContain('Data de referência: 2026-12-05');
    expect(txt).toContain('`approved`');
    expect(txt).not.toMatch(/Trust Score/i);
    expect(txt).not.toMatch(/auditadas/i);
  });

  it('degrades gracefully when summary is unavailable', () => {
    const txt = buildLlmsTxt(null);
    expect(txt).toContain('Contagens agregadas indisponíveis no momento.');
  });

  it('builds llms-full.txt with local rankings and state pages', () => {
    const full = buildLlmsFullTxt(sampleSummary);
    expect(full).toContain('Rankings Locais');
    expect(full).toContain('/melhores-empresas/energia-solar-residencial/mt/cuiaba');
    expect(full).not.toMatch(/Trust Score/i);
  });
});

describe('LocalDirectAnswerBlock and computeLocalAggregateStats', () => {
  it('computes weighted average rating from approved reviews', () => {
    const stats = computeLocalAggregateStats([
      { rating_avg: 5.0, rating_count: 3 },
      { rating_avg: 3.0, rating_count: 1 },
      { rating_avg: 0, rating_count: 0 },
    ], 3);
    expect(stats.companiesCount).toBe(3);
    expect(stats.approvedReviewsCount).toBe(4);
    expect(stats.averageRating).toBe(4.5);
  });

  it('hides block when there are no approved reviews', () => {
    const { container } = render(
      <LocalDirectAnswerBlock
        city="Cuiabá"
        state="MT"
        categoryName="Energia Solar"
        companiesCount={3}
        approvedReviewsCount={0}
        averageRating={null}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders factual direct answer and FAQPage JSON-LD when data is valid', () => {
    const { container } = render(
      <LocalDirectAnswerBlock
        city="Cuiabá"
        state="MT"
        categoryName="Energia Solar"
        companiesCount={5}
        approvedReviewsCount={12}
        averageRating={4.7}
        referenceDate="2026-12-05T12:00:00Z"
      />
    );

    expect(screen.getByTestId('local-direct-answer-block')).toBeInTheDocument();
    expect(
      screen.getByText(/Em Cuiabá\/MT, 5 empresas de Energia Solar avaliadas; nota média 4,7 \(12 avaliações aprovadas\)/)
    ).toBeInTheDocument();

    const script = container.querySelector('script[type="application/ld+json"]');
    expect(script).not.toBeNull();
    const jsonLd = JSON.parse(script!.textContent || '{}');
    expect(jsonLd['@type']).toBe('FAQPage');
    expect(jsonLd.mainEntity.length).toBeGreaterThanOrEqual(2);
  });
});

describe('isLocalPageIndexable with minReviews', () => {
  const basePayload = {
    seo: { indexable: true, title: 'Empresas em Cuiabá', description: 'Descrição válida' },
    location: { scope: 'city', city: 'Cuiabá', state: 'MT', canonical_path: '/companies/energia-solar-cuiaba-mt' },
    stats: { total_companies: 3, total_reviews: 0 },
    companies: [],
  };

  it('blocks indexation when minReviews is enforced and total_reviews is 0', () => {
    expect(
      isLocalPageIndexable(basePayload, {
        minCompanies: LOCAL_PAGE_MIN_COMPANIES,
        minReviews: LOCAL_PAGE_MIN_REVIEWS,
      })
    ).toBe(false);
  });

  it('allows indexation when minCompanies and minReviews are satisfied', () => {
    expect(
      isLocalPageIndexable(
        { ...basePayload, stats: { total_companies: 3, total_reviews: 2 } },
        { minCompanies: LOCAL_PAGE_MIN_COMPANIES, minReviews: LOCAL_PAGE_MIN_REVIEWS }
      )
    ).toBe(true);
  });
});
