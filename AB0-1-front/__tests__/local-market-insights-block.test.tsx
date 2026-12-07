import React from 'react';
import { render, screen } from '@testing-library/react';
import LocalMarketInsightsBlock from '@/components/seo/LocalMarketInsightsBlock';

describe('LocalMarketInsightsBlock (SEO Engine V3)', () => {
  it('renders backend marketIntelligence, provenance, ranking link, and geographic distance on nearby hubs', () => {
    render(
      <LocalMarketInsightsBlock
        locality="Florianópolis/SC"
        verticalLabel="energia solar"
        totalCompanies={49}
        verifiedCompanies={3}
        companies={[{ founded_year: 2019, rating_avg: 4.8, rating_count: 10 }]}
        nearbyLocations={[
          {
            city: 'São José',
            state: 'SC',
            href: '/companies/energia-solar/sc/sao-jose',
            companies_count: 12,
            distance_km: 9.4,
          },
          {
            city: 'Cidade Porta',
            state: 'SC',
            href: '/companies/energia-solar/sc/cidade-porta',
            companies_count: 1,
            distance_km: 15,
          },
        ]}
        marketIntelligence={{
          sample_size: 49,
          installers_count: 32,
          local_hq_count: 28,
          regional_coverage_count: 21,
          approved_reviews_count: 42,
          weighted_avg_rating: 4.8,
          oldest_founded_year: 2014,
          avg_years_active: 7,
          top_services: [{ name: 'Instalação Residencial', count: 24 }],
          provenance: {
            source: 'Avalia Solar Marketplace Database',
            organic_ranking_policy: 'Meritocracia orgânica sem interferência comercial',
            updated_at: '2026-12-07T00:00:00Z',
          },
        }}
        rankingPath="/melhores-empresas/energia-solar/sc/florianopolis"
      />
    );

    expect(screen.getByText(/32 instaladores/i)).toBeInTheDocument();
    expect(screen.getByText(/28 com sede local/i)).toBeInTheDocument();
    expect(screen.getByText(/~9 km/)).toBeInTheDocument();
    expect(screen.queryByText(/Cidade Porta/)).not.toBeInTheDocument();
    expect(screen.getByTestId('local-data-provenance')).toHaveTextContent(
      'Avalia Solar Marketplace Database'
    );
    expect(screen.getByRole('link', { name: /Ver ranking de reputação/i })).toHaveAttribute(
      'href',
      '/melhores-empresas/energia-solar/sc/florianopolis'
    );
  });
});
