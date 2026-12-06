import React from 'react';
import fs from 'fs';
import path from 'path';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

import {
  buildCompanyOutboundRedirectUrl,
  openTrackedOutboundUrl,
  SPONSORED_LINK_REL,
} from '@/lib/seo/outbound-links';
import OutboundWebsiteButton from '@/components/company/OutboundWebsiteButton';
import { CategoryCarousel } from '@/app/companies/[id]/CategoryCarousel';
import type { LocalSolarPageResponse } from '@/lib/api-client';

const mockPush = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

jest.mock('embla-carousel-autoplay', () => () => ({}));

jest.mock('@/components/ui/carousel', () => ({
  Carousel: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CarouselContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CarouselItem: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const FRONTEND_ROOT = path.resolve(__dirname, '..', '..', '..');

function readFrontendFile(relativePath: string): string {
  return fs.readFileSync(path.join(FRONTEND_ROOT, relativePath), 'utf8');
}

describe('SEO Robots Leak Prevention (P0 + P1 + P2)', () => {
  beforeEach(() => {
    mockPush.mockReset();
  });

  it('builds tracked outbound redirect URL and opens it via <button> without emitting <a href="/api/...">', () => {
    const url = buildCompanyOutboundRedirectUrl(336, 'profile');
    expect(url).toBe('/api/v1/outbound/redirect?company_id=336&source_context=profile');
    expect(SPONSORED_LINK_REL).toBe('sponsored nofollow noopener noreferrer');

    const openSpy = jest.spyOn(window, 'open').mockImplementation(() => null);
    const onTrackClick = jest.fn();

    const { container } = render(
      <OutboundWebsiteButton
        companyId={336}
        sourceContext="profile"
        onTrackClick={onTrackClick}
      >
        empresa-solar.com.br
      </OutboundWebsiteButton>
    );

    expect(container.querySelector('a')).toBeNull();
    const button = screen.getByRole('button', { name: /empresa-solar\.com\.br/i });
    fireEvent.click(button);

    expect(openSpy).toHaveBeenCalledWith(
      '/api/v1/outbound/redirect?company_id=336&source_context=profile',
      '_blank',
      'noopener,noreferrer'
    );
    expect(onTrackClick).toHaveBeenCalledTimes(1);

    openSpy.mockRestore();
  });

  it('CategoryCarousel renders client <button> filters (zero <a href> with ?project_types=) and preserves canonical "Ver todas" link', () => {
    const sampleData = {
      location: {
        scope: 'city',
        state: 'MT',
        state_name: 'Mato Grosso',
        city: 'Cuiabá',
        city_slug: 'cuiaba',
        canonical_path: '/companies/energia-solar/mt/cuiaba',
      },
      seo: { title: 'Test', description: 'Test', indexable: true },
      stats: {
        total_companies: 15,
        verified_companies: 4,
        featured_companies: 2,
        sponsored_companies: 1,
        generated_at: '2026-12-06T00:00:00Z',
      },
      categories: [],
      project_types: [
        { name: 'Residenciais', companies_count: 10 },
        { name: 'Sistemas Off-grid', companies_count: 5 },
      ],
      featured_companies: [],
      companies: [],
      nearby_locations: [],
      filters: {
        project_types: [],
        category_ids: [],
      },
      pagination: {
        page: 1,
        per_page: 12,
        total: 15,
        total_pages: 2,
        first_page: true,
        last_page: false,
        next_page: 2,
        prev_page: null,
      },
    } as unknown as LocalSolarPageResponse;

    const { container } = render(
      <CategoryCarousel
        data={sampleData}
        searchParams={{ category_ids: '73' }}
      />
    );

    const links = Array.from(container.querySelectorAll('a'));
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', '/companies/energia-solar/mt/cuiaba');

    const offGridButton = screen.getByRole('button', { name: /Sistemas Off-grid/i });
    fireEvent.click(offGridButton);

    expect(mockPush).toHaveBeenCalledWith(
      '/companies/energia-solar/mt/cuiaba?project_types=Sistemas+Off-grid'
    );
  });

  it('handles default sourceContext, empty URL guard, and resilient onTrackClick errors in OutboundWebsiteButton', () => {
    expect(buildCompanyOutboundRedirectUrl(42)).toBe(
      '/api/v1/outbound/redirect?company_id=42&source_context=profile'
    );

    const openSpy = jest.spyOn(window, 'open').mockImplementation(() => null);
    openTrackedOutboundUrl('');
    expect(openSpy).not.toHaveBeenCalled();

    const { rerender } = render(
      <OutboundWebsiteButton companyId={42}>
        Abrir sem tracker
      </OutboundWebsiteButton>
    );
    fireEvent.click(screen.getByRole('button', { name: /Abrir sem tracker/i }));
    expect(openSpy).toHaveBeenCalledTimes(1);

    rerender(
      <OutboundWebsiteButton
        companyId={42}
        onTrackClick={() => {
          throw new Error('analytics offline');
        }}
      >
        Abrir com erro sincrono
      </OutboundWebsiteButton>
    );
    expect(() =>
      fireEvent.click(screen.getByRole('button', { name: /Abrir com erro sincrono/i }))
    ).not.toThrow();

    rerender(
      <OutboundWebsiteButton
        companyId={42}
        onTrackClick={() => Promise.reject(new Error('analytics async fail'))}
      >
        Abrir com erro assincrono
      </OutboundWebsiteButton>
    );
    fireEvent.click(screen.getByRole('button', { name: /Abrir com erro assincrono/i }));
    expect(openSpy).toHaveBeenCalledTimes(3);

    openSpy.mockRestore();
  });

  it('CategoryCarousel toggles active filter off to clean canonical URL and handles array searchParams', () => {
    const sampleData = {
      location: {
        scope: 'city',
        state: 'MT',
        state_name: 'Mato Grosso',
        city: 'Cuiabá',
        city_slug: 'cuiaba',
        canonical_path: '/companies/energia-solar/mt/cuiaba',
      },
      seo: { title: 'Test', description: 'Test', indexable: true },
      stats: {
        total_companies: 15,
        verified_companies: 4,
        featured_companies: 2,
        sponsored_companies: 1,
        generated_at: '2026-12-06T00:00:00Z',
      },
      categories: [],
      project_types: [
        { name: 'Residenciais', companies_count: 10 },
        { name: 'Tipo Desconhecido', companies_count: 2 },
      ],
      featured_companies: [],
      companies: [],
      nearby_locations: [],
      filters: {
        project_types: ['Residenciais'],
        category_ids: [],
      },
      pagination: {
        page: 1,
        per_page: 12,
        total: 15,
        total_pages: 2,
        first_page: true,
        last_page: false,
        next_page: 2,
        prev_page: null,
      },
    } as unknown as LocalSolarPageResponse;

    render(
      <CategoryCarousel
        data={sampleData}
        searchParams={{ project_types: ['Residenciais'], sort: 'rating_desc' }}
      />
    );

    const activeBtn = screen.getByRole('button', { name: /Residenciais/i });
    expect(activeBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(activeBtn);

    expect(mockPush).toHaveBeenCalledWith(
      '/companies/energia-solar/mt/cuiaba?sort=rating_desc'
    );
  });

  it('prevents <a href="/api/v1/outbound/redirect"> leaks across all company, category, and search components', () => {
    const targetFiles = [
      'app/companies/[id]/components/CompanySidebar.tsx',
      'app/companies/[id]/components/CompanyIdentityCard.tsx',
      'app/companies/[id]/components/CompanyContactCard.tsx',
      'app/companies/[id]/components/CompanyOverview.tsx',
      'components/categories/CategoryCompaniesTable.tsx',
      'components/search/SearchCompanyListCard.tsx',
    ];

    for (const file of targetFiles) {
      const source = readFrontendFile(file);
      expect(source).not.toMatch(/href=\{[^}]*\/api\/v1\/outbound\/redirect/);
    }
  });

  it('prevents ?category_ids= crawl leaks in local-page.tsx "Categorias mais buscadas"', () => {
    const source = readFrontendFile('app/companies/[id]/local-page.tsx');
    expect(source).not.toMatch(/buildQuery\([^)]*category_ids:\s*category\.id/);
    expect(source).toContain('/categories/${category.seo_url}');
  });

  it('enforces rel="sponsored nofollow noopener noreferrer" on banner_clicks anchors', () => {
    const bannerFiles = [
      'app/companies/[id]/components/SponsoredBanner.tsx',
      'components/categories/BannerCarousel.tsx',
      'components/BannerContainer.tsx',
      'components/notifications/PromotedCompanyCard.tsx',
      'components/compare/ComparisonSponsoredRecommendation.tsx',
      'components/banners/HorizontalBannerCreative.tsx',
      'components/banners/SidebarEditorialCreative.tsx',
      'components/banners/SidebarImageOnlyCreative.tsx',
      'components/home/HomeHeroBanner.tsx',
    ];

    for (const file of bannerFiles) {
      const source = readFrontendFile(file);
      expect(source).toMatch(/sponsored nofollow noopener noreferrer|SPONSORED_LINK_REL/);
    }
  });

  it('enforces canonical https://www.avaliasolar.com.br origin in public sharing and OG URLs', () => {
    const canonicalFiles = [
      'app/conquistas/verificar/[token]/page.tsx',
      'app/dashboard/components/content-studio/ContentStudioWorkspace.tsx',
      'components/sales/companies/Account360Content.tsx',
      'components/sales/campaigns/templates/dialogs/TemplateAiCreateDialog.tsx',
      'components/sales/campaigns/templates/editor/blocks/ButtonBlock.tsx',
      'components/sales/campaigns/templates/editor/TemplateEditor.tsx',
    ];

    for (const file of canonicalFiles) {
      const source = readFrontendFile(file);
      expect(source).not.toContain('https://avaliasolar.com.br');
    }
  });
});
