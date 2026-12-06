import { fireEvent, render, screen } from '@testing-library/react';
import { CategoryHeroBanner } from './CategoryHeroBanner';

jest.mock('./category-branding-assets', () => ({
  familyArtwork: {
    solar: {
      desktop: '/images/category-branding/v1/solar/desktop.webp',
      tablet: '/images/category-branding/v1/solar/tablet.webp',
      mobile: '/images/category-branding/v1/solar/mobile.webp',
    },
  },
}));
jest.mock('./CategoryIcon', () => ({
  CategoryIcon: () => <span data-testid="artwork-fallback" />,
}));
jest.mock('@/components/brand/BrandLogo', () => ({
  BrandLogo: () => <span data-testid="official-logo" />,
}));

describe('CategoryHeroBanner artwork', () => {
  it('uses responsive sources without requesting fallback art concurrently', () => {
    const { container } = render(<CategoryHeroBanner name="Energia Solar" slug="energia-solar" />);
    expect(screen.getByTestId('official-logo')).toBeInTheDocument();
    expect(screen.getByTestId('category-branding-label')).toHaveTextContent('Energia Solar');
    expect(screen.getByText('Compare. Avalie. Escolha.')).toBeInTheDocument();
    expect(screen.getByTestId('category-branding-banner')).toHaveAttribute('data-branding-family','solar');
    expect(container.querySelector('source[media="(max-width: 767px)"]')).toHaveAttribute('srcset','/images/category-branding/v1/solar/mobile.webp');
    expect(screen.queryByTestId('artwork-fallback')).not.toBeInTheDocument();
    const image = container.querySelector('picture img');
    expect(image).not.toBeNull();
    fireEvent.error(image!);
    expect(screen.getByTestId('artwork-fallback')).toBeInTheDocument();
    expect(container.querySelector('picture')).toBeNull();
    expect(screen.getByTestId('official-logo')).toBeInTheDocument();
  });

  it('provides a branded fallback for future categories', () => {
    render(<CategoryHeroBanner name="New category" slug="future-category" />);
    expect(screen.getByTestId('category-branding-banner')).toHaveAttribute('data-branding-family','default');
    expect(screen.getByTestId('official-logo')).toBeInTheDocument();
    expect(screen.getByTestId('artwork-fallback')).toBeInTheDocument();
  });
});
