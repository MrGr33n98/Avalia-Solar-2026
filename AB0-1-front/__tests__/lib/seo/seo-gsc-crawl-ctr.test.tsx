import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import robots from '@/app/robots';
import { resolveSubdomainSeoDecision, isPublicCatalogPath } from '@/lib/seo/subdomain-guard';
import {
  buildCompanySeoTitle,
  buildCompanySeoDescription,
  buildHyperlocalSeoTitle,
} from '@/lib/seo/company-metadata';
import LocalMarketInsightsBlock, {
  computeLocalMarketInsights,
} from '@/components/seo/LocalMarketInsightsBlock';

describe('Fase 1: robots.ts e isolamento de subdomínios', () => {
  it('bloqueia filtros facetados e sub-rotas noindex no robots.ts preservando paginação crawlable', () => {
    const config = robots();
    const rules = Array.isArray(config.rules) ? config.rules[0] : config.rules;
    const disallow = Array.isArray(rules.disallow) ? rules.disallow : [];

    expect(disallow).toContain('/companies/*/review');
    expect(disallow).toContain('/companies/*/claim');
    expect(disallow).toContain('/categories/*/solutions');
    expect(disallow).toContain('/categories/*/compare');
    expect(disallow).toContain('/categories/*/matching');
    expect(disallow).toContain('/*?*category_ids=*');
    expect(disallow).toContain('/*?*project_types=*');
    expect(disallow).not.toContain('/*?*page=*');
  });

  it('redireciona rotas públicas em app./crm. para www e aplica X-Robots-Tag', () => {
    expect(isPublicCatalogPath('/companies/energia-solar/rs/caxias-do-sul')).toBe(true);
    expect(isPublicCatalogPath('/dashboard/leads')).toBe(false);

    const appCatalog = resolveSubdomainSeoDecision(
      'company_app',
      '/companies/energia-solar/rs/caxias-do-sul',
      '?project_types=Industriais'
    );
    expect(appCatalog.redirectUrl).toBe(
      'https://www.avaliasolar.com.br/companies/energia-solar/rs/caxias-do-sul?project_types=Industriais'
    );
    expect(appCatalog.noindexHeader).toBe(true);

    const crmLogin = resolveSubdomainSeoDecision('crm', '/login', '?redirect=/');
    expect(crmLogin.redirectUrl).toBeNull();
    expect(crmLogin.noindexHeader).toBe(true);

    const publicDir = resolveSubdomainSeoDecision('public', '/companies');
    expect(publicDir.redirectUrl).toBeNull();
    expect(publicDir.noindexHeader).toBe(false);
  });
});

describe('Fase 2: CTR metadata e anti-canibalização', () => {
  it('gera título e description voltados a CTR para perfis de empresa', () => {
    const title = buildCompanySeoTitle({
      name: 'Auten Energy',
      city: 'São Paulo',
      state: 'SP',
      seo_title: 'Auten Energy | Energia Solar',
    });
    expect(title).toBe('Auten Energy em São Paulo-SP: Avaliações, Telefone e Orçamento | Avalia Solar');

    const desc = buildCompanySeoDescription({
      name: 'Topsun Energia Solar',
      city: 'Florianópolis',
      state: 'SC',
      rating_avg: 4.8,
      rating_count: 14,
    });
    expect(desc).toContain('Nota 4,8/5 (14 avaliações reais)');
    expect(desc.length).toBeLessThanOrEqual(160);
  });

  it('gera título hiperlocal para páginas de cidade/estado', () => {
    expect(
      buildHyperlocalSeoTitle({
        verticalLabel: 'Energia Solar',
        city: 'Cuiabá',
        state: 'MT',
        totalCompanies: 15,
      })
    ).toBe('15 Empresas de Energia Solar em Cuiabá (MT) | Avalia Solar');
  });
});

describe('Fase 3: LocalMarketInsightsBlock com dados proprietários reais', () => {
  it('calcula serviços, maturidade, nota ponderada e filtra cidades vizinhas thin (< 3 empresas)', () => {
    const insights = computeLocalMarketInsights(
      [
        { founded_year: 2018, rating_avg: 4.9, rating_count: 10, services_offered: ['Instalação', 'Projeto'] },
        { founded_year: 2022, rating_avg: 4.5, rating_count: 2, services_offered: ['Instalação', 'Manutenção'] },
      ],
      [
        { city: 'Várzea Grande', state: 'MT', href: '/companies/energia-solar/mt/varzea-grande', companies_count: 9 },
        { city: 'Poconé', state: 'MT', href: '/companies/energia-solar/mt/pocone', companies_count: 1 },
      ],
      2026
    );

    expect(insights.oldestFoundedYear).toBe(2018);
    expect(insights.averageYearsActive).toBe(6);
    expect(insights.topServices[0]).toEqual({ name: 'Instalação', count: 2 });
    expect(insights.approvedReviewsCount).toBe(12);
    expect(insights.weightedAverageRating).toBe(4.8);
    expect(insights.eligibleNearbyCities).toHaveLength(1);
    expect(insights.eligibleNearbyCities[0].city).toBe('Várzea Grande');
  });

  it('renderiza panorama local apenas com dados reais e omite quando lista está vazia', () => {
    const { container: empty } = render(
      <LocalMarketInsightsBlock
        locality="Cuiabá/MT"
        verticalLabel="Energia Solar"
        totalCompanies={0}
        verifiedCompanies={0}
        companies={[]}
      />
    );
    expect(empty.firstChild).toBeNull();

    render(
      <LocalMarketInsightsBlock
        locality="Cuiabá/MT"
        verticalLabel="Energia Solar"
        totalCompanies={15}
        verifiedCompanies={3}
        companies={[
          { founded_year: 2020, rating_avg: 4.7, rating_count: 5, services_offered: ['Instalação'] },
          { founded_year: 2024, rating_avg: 0, rating_count: 0, services_offered: ['Instalação', 'Manutenção'] },
        ]}
        nearbyLocations={[
          { city: 'Rondonópolis', state: 'MT', href: '/companies/energia-solar/mt/rondonopolis', companies_count: 10 },
          { city: 'Cidade Thin', state: 'MT', href: '/companies/energia-solar/mt/thin', companies_count: 2 },
        ]}
      />
    );

    expect(screen.getByTestId('local-market-insights-block')).toBeInTheDocument();
    expect(screen.getByText(/Atuação desde 2020/)).toBeInTheDocument();
    expect(screen.getByText('Rondonópolis/MT')).toBeInTheDocument();
    expect(screen.queryByText('Cidade Thin/MT')).not.toBeInTheDocument();
  });
});
