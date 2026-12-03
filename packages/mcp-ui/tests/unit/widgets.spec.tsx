import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HostProvider } from '../../src/bridge/host-adapter';
import { CategoriesWidgetView } from '../../src/widgets/CategoriesWidget';
import { CompareStandaloneView } from '../../src/widgets/CompareStandalone';
import { ProfileStandaloneView } from '../../src/widgets/ProfileStandalone';
import { ReputationStandaloneView } from '../../src/widgets/ReputationStandalone';
import { SearchWidgetView } from '../../src/widgets/SearchWidget';
import {
  FIXTURE_CATEGORIES,
  FIXTURE_COMPARE,
  FIXTURE_INTEGRATORS,
  FIXTURE_PROFILE,
  FIXTURE_REPUTATION_ZERO,
} from '../../src/fixtures/staging-fixtures';

describe('R1 MCP Interactive UI Widgets', () => {
  beforeEach(() => {
    delete window.__AVALIA_MCP_HARNESS__;
  });

  it('W01+W02: SearchWidget renders cards, separates sede from declared coverage, and triggers comparison', async () => {
    const callTool = vi.fn().mockResolvedValue({ structuredContent: FIXTURE_COMPARE });
    window.__AVALIA_MCP_HARNESS__ = {
      toolOutput: FIXTURE_INTEGRATORS,
      callTool,
    };

    render(
      <HostProvider appName="search-test">
        <SearchWidgetView />
      </HostProvider>
    );

    expect(screen.getByText('Solar Staging Alfa LTDA')).toBeInTheDocument();
    expect(screen.getByText(/Cobertura não informada/i)).toBeInTheDocument();

    const checkboxes = screen.getAllByRole('checkbox', { name: /Comparar/i });
    fireEvent.click(checkboxes[0]);
    fireEvent.click(checkboxes[1]);

    const compareBtn = screen.getByRole('button', { name: /Comparar \(2\)/i });
    expect(compareBtn).toBeEnabled();
    fireEvent.click(compareBtn);

    await vi.waitFor(() => {
      expect(callTool).toHaveBeenCalledWith('compare_integrators', { company_ids: [3, 4] });
    });
    expect(await screen.findByText(/Comparação \(3 integradores\)/i)).toBeInTheDocument();
  });

  it('preserves headquarters city with state and sort changes', async () => {
    const callTool = vi.fn().mockResolvedValue({ structuredContent: FIXTURE_INTEGRATORS });
    window.__AVALIA_MCP_HARNESS__ = {
      toolOutput: FIXTURE_INTEGRATORS,
      toolInput: { headquarters_city: 'Florianópolis', state: 'SC' },
      callTool,
    };
    render(<HostProvider appName="search-test"><SearchWidgetView /></HostProvider>);
    fireEvent.change(screen.getByLabelText('Ordenar por'), { target: { value: 'review_count' } });
    await vi.waitFor(() => expect(callTool).toHaveBeenCalledWith('list_integrators', {
      headquarters_city: 'Florianópolis', state: 'SC', sort: 'review_count', limit: 10,
    }));
  });

  it('W03+W05: ProfileStandaloneView displays verification caveat, coverage distinction, and official link', () => {
    window.__AVALIA_MCP_HARNESS__ = {
      toolOutput: FIXTURE_PROFILE,
    };

    render(
      <HostProvider appName="profile-test">
        <ProfileStandaloneView />
      </HostProvider>
    );

    expect(screen.getByText(/Solar Staging Alfa LTDA/i)).toBeInTheDocument();
    expect(screen.getByText(/não substitui vistoria técnica/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Abrir perfil oficial/i })).toHaveAttribute(
      'href',
      'https://www.avaliasolar.com.br/companies/solar-staging-alfa'
    );
  });

  it('loads the public profile logo eagerly and retains the image version through the bridge', () => {
    const logo = 'https://avalia-backups.nyc3.digitaloceanspaces.com/test-logo';
    window.__AVALIA_MCP_HARNESS__ = {
      toolOutput: {
        ...FIXTURE_PROFILE,
        data: { integrator: { ...FIXTURE_PROFILE.data.integrator, logo_url: logo, image_version: 'v1' } },
      },
    };
    const { container } = render(
      <HostProvider appName="profile-logo-test"><ProfileStandaloneView /></HostProvider>
    );
    const img = container.querySelector('[data-sdk-primitive="CompanyAvatar"] img')!;
    expect(img).toHaveAttribute('src', logo + '?v=v1');
    expect(img).toHaveAttribute('loading', 'eager');
    fireEvent.load(img);
    expect(img.closest('[data-sdk-primitive="CompanyAvatar"]')).not.toHaveAttribute('data-fallback');
    expect(screen.getByRole('img', { name: /Logotipo de Solar Staging Alfa/i })).toBeInTheDocument();
  });

  it('W04: ReputationStandaloneView renders null rating cleanly for 0 approved reviews', () => {
    window.__AVALIA_MCP_HARNESS__ = {
      toolOutput: FIXTURE_REPUTATION_ZERO,
    };

    render(
      <HostProvider appName="rep-test">
        <ReputationStandaloneView />
      </HostProvider>
    );

    expect(screen.getByText(/Sem avaliações \(0\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Nota não atribuída/i)).toBeInTheDocument();
  });

  it('W06: CompareStandaloneView displays unknown fields and never declares a winner', () => {
    window.__AVALIA_MCP_HARNESS__ = {
      toolOutput: FIXTURE_COMPARE,
    };

    render(
      <HostProvider appName="cmp-test">
        <CompareStandaloneView />
      </HostProvider>
    );

    expect(screen.getByText(/sem vencedor absoluto/i)).toBeInTheDocument();
    expect(screen.getAllByText('Não informado').length).toBeGreaterThanOrEqual(2);
  });

  it('W07: CategoriesWidgetView drills down into list_integrators on category selection', async () => {
    const callTool = vi.fn().mockResolvedValue({ structuredContent: FIXTURE_INTEGRATORS });
    window.__AVALIA_MCP_HARNESS__ = {
      toolOutput: FIXTURE_CATEGORIES,
      callTool,
    };

    render(
      <HostProvider appName="cat-test">
        <CategoriesWidgetView />
      </HostProvider>
    );

    fireEvent.click(screen.getByText('Projetos Comerciais'));

    await vi.waitFor(() => {
      expect(callTool).toHaveBeenCalledWith('list_integrators', {
        category_slug: 'projetos-comerciais',
        sort: 'review_count',
        limit: 20,
      });
    });
    expect(await screen.findByText('Solar Staging Alfa LTDA')).toBeInTheDocument();
  });
  it('propagates an explicit locale across widget calls without changing filter identifiers', async () => {
    const callTool = vi.fn().mockResolvedValue({ structuredContent: FIXTURE_INTEGRATORS });
    window.__AVALIA_MCP_HARNESS__ = {
      toolOutput: { ...FIXTURE_INTEGRATORS, data: { ...FIXTURE_INTEGRATORS.data, ui_copy: { locale: 'en', labels: { 'Integradores Solares': 'Solar integrators', 'Ordenar por': 'Sort by' } } } }, toolInput: { locale: 'en', state: 'SC' }, callTool,
    };
    render(<HostProvider appName="localized-search"><SearchWidgetView /></HostProvider>);
    expect(screen.getByText('Solar integrators')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'review_count' } });
    await vi.waitFor(() => expect(callTool).toHaveBeenCalledWith('list_integrators', {
      state: 'SC', sort: 'review_count', limit: 10, locale: 'en',
    }));
  });
});
