import '@testing-library/jest-dom';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { CompaniesContent } from '../../app/companies/CompaniesPageClient';

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
};
const mockTrack = jest.fn();
const mockGetCoordinates = jest.fn();
const mockClearError = jest.fn();
let mockSearchParams = new URLSearchParams();

jest.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
  usePathname: () => '/companies',
  useSearchParams: () => mockSearchParams,
}));

jest.mock('@/hooks/useIsMobile', () => ({
  useIsMobile: () => true,
}));

jest.mock('@/hooks/usePageTracking', () => ({
  usePageTracking: jest.fn(),
}));

jest.mock('@/hooks/useCategoriesTree', () => ({
  useCategoriesTree: () => ({ categories: [] }),
}));

jest.mock('@/hooks/useCompanyGeolocation', () => ({
  useCompanyGeolocation: () => ({
    detectingGps: false,
    gpsError: null,
    getCoordinates: mockGetCoordinates,
    clearError: mockClearError,
  }),
}));

jest.mock('@/lib/analytics/consolidated', () => ({
  track: (...args: unknown[]) => mockTrack(...args),
}));

jest.mock('@/hooks/useComparison', () => ({
  useComparison: () => ({
    comparisonList: [],
    toggleComparison: jest.fn(),
    canAddMore: true,
    isInComparison: () => false,
  }),
}));

jest.mock('@/components/filters/FilterSidebar', () => ({
  FilterSidebar: () => <div data-testid="filter-sidebar" />,
}));

jest.mock('@/components/filters/ActiveFiltersSummary', () => ({
  ActiveFiltersSummary: () => <div data-testid="active-filters-summary" />,
}));

jest.mock('@/components/companies/filters/MobileCompanyFilterBar', () => {
  const MockMobileCompanyFilterBar = () => <div data-testid="mobile-filter-bar" />;
  MockMobileCompanyFilterBar.displayName = 'MockMobileCompanyFilterBar';
  return MockMobileCompanyFilterBar;
});

jest.mock('@/components/BannerByLocation', () => {
  const MockBannerByLocation = () => <div data-testid="banner" />;
  MockBannerByLocation.displayName = 'MockBannerByLocation';
  return MockBannerByLocation;
});

jest.mock('@/components/CompanyCard', () => {
  const MockCompanyCard = (props: { company?: { name?: string } }) => (
    <div data-testid="company-card">{props.company?.name}</div>
  );
  MockCompanyCard.displayName = 'MockCompanyCard';
  return MockCompanyCard;
});

jest.mock('@/lib/api-client', () => ({
  companiesApiSafe: {
    getAllPaginated: jest.fn().mockResolvedValue({
      data: [{ id: 1, name: 'Solar SC', city: 'Florianópolis', state: 'SC' }],
      meta: { pagination: { total: 1 } },
    }),
  },
}));

function renderDirectory() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <CompaniesContent />
    </QueryClientProvider>
  );
}

describe('CompaniesContent Location Banner', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    mockSearchParams = new URLSearchParams();
    window.history.replaceState(null, '', '/companies');
  });

  it('keeps banner visible with retry and manual city fallback when permission fails', async () => {
    mockGetCoordinates.mockRejectedValueOnce('denied');
    renderDirectory();

    const allowBtn = await screen.findByRole('button', { name: /Permitir localização/i });
    fireEvent.click(allowBtn);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Permita o acesso à localização/i);
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Escolher cidade/i })).toBeInTheDocument();
    expect(localStorage.getItem('avalia.location_gate.dismissed_at')).toBeNull();
    expect(mockTrack).toHaveBeenCalledWith('location_permission_denied', {
      source: 'companies_location_gate',
    });
  });

  it('applies distance sorting and updates URL on permission grant', async () => {
    mockGetCoordinates.mockResolvedValueOnce({ lat: -27.595, lng: -48.548 });
    const replaceStateSpy = jest.spyOn(window.history, 'replaceState');

    renderDirectory();

    const allowBtn = await screen.findByRole('button', { name: /Permitir localização/i });
    fireEvent.click(allowBtn);

    await waitFor(() => {
      expect(replaceStateSpy).toHaveBeenCalled();
    });

    const lastUrl = String(replaceStateSpy.mock.calls.at(-1)?.[2] || '');
    expect(lastUrl).toContain('lat=-27.595');
    expect(lastUrl).toContain('lng=-48.548');
    expect(lastUrl).toContain('radius_km=50');
    expect(lastUrl).toContain('sort=distance');
    expect(mockTrack).toHaveBeenCalledWith('location_permission_granted', {
      source: 'companies_location_gate',
    });
    expect(mockTrack).toHaveBeenCalledWith('location_filter_applied', {
      source: 'companies_location_gate',
      radius_km: 50,
    });

    replaceStateSpy.mockRestore();
  });
});
