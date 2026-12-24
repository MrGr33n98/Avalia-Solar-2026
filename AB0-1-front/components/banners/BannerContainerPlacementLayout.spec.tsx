import { fireEvent, render, screen } from '@testing-library/react';
import { Children, type ReactNode } from 'react';
import { resolveBannerAspectRatio } from '@/lib/banners/aspect-ratio';
import { getPlacementDisplaySpec } from '@/lib/banners/placements';
import { analyticsApi } from '@/lib/api-analytics';
import { BannerContainer, type BannerData } from '@/components/BannerContainer';

jest.mock('next/image', () => ({
  __esModule: true,
  default: ({ alt, onError, onLoad, sizes, className }: { alt?: string; onError?: () => void; onLoad?: () => void; sizes?: string; className?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img data-testid="banner-image" alt={alt || ''} onError={onError} onLoad={onLoad} sizes={sizes} className={className} />
  ),
}));

jest.mock('@/components/PremiumBannerCarousel', () => ({
  PremiumBannerCarousel: ({ items, controlsBelow, aspectRatio, aspectRatios }: { items: ReactNode[]; controlsBelow?: boolean; aspectRatio?: string; aspectRatios?: string[] }) => (
    <div data-testid="premium-carousel" data-controls-below={String(Boolean(controlsBelow))} data-aspect-ratio={aspectRatio} data-creative-ratios={aspectRatios?.join(",")}>{Children.toArray(items)}</div>
  ),
}));

jest.mock('@/lib/api-analytics', () => ({
  analyticsApi: { trackBannerEvent: jest.fn() },
}));

jest.mock('@/lib/analytics/lazy', () => ({
  track: jest.fn(),
}));

const editorialBanner: BannerData = {
  id: 10,
  title: 'Avalia Solar',
  headline: 'Compare empresas verificadas de energia solar',
  subtitle: 'Avaliações reais e perfis auditados',
  image_url: '/banner-editorial.jpg',
  link_url: 'https://example.com',
  creative_mode: 'photo_with_html',
  sponsored: true,
};

const photoOnlyTitleBanner: BannerData = {
  id: 11,
  title: 'Avalia Solar',
  image_url: '/banner-horizontal.jpg',
  link_url: 'https://example.com',
  creative_mode: 'photo_with_html',
  sponsored: true,
};

function collectClassNames(container: HTMLElement): string {
  return Array.from(container.querySelectorAll('*'))
    .map((node) => node.getAttribute('class') || '')
    .join(' ');
}

describe('BannerContainer - seleção de layout por placement', () => {
  it('placement horizontal com photo_with_html editorial usa HorizontalBannerCreative em 100% da largura', () => {
    const { container } = render(
      <BannerContainer banners={[editorialBanner]} position="company_profile_about_inline" />
    );

    const creative = screen.getByTestId('horizontal-banner-creative');
    expect(creative).toBeInTheDocument();
    expect(creative.className).toContain('w-full');
    expect(creative.className).toContain('max-w-none');
    expect(collectClassNames(container)).not.toContain('max-w-[300px]');
    expect(screen.getByTestId('premium-carousel')).toBeInTheDocument();
  });

  it('placement horizontal com photo_with_html sem headline/subtitle renderiza imagem em largura total', () => {
    const { container } = render(
      <BannerContainer banners={[photoOnlyTitleBanner]} position="company_profile_about_inline" />
    );

    expect(screen.queryByTestId('horizontal-banner-creative')).not.toBeInTheDocument();
    expect(screen.getByTestId('premium-carousel')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Patrocinado/ })).toHaveAttribute(
      'href',
      '/api/v1/banner_clicks/11'
    );
    expect(collectClassNames(container)).not.toContain('max-w-[300px]');
  });

  it('placement desconhecido não é tratado como sidebar', () => {
    const { container } = render(
      <BannerContainer banners={[editorialBanner]} position="placement_novo_desconhecido" />
    );

    expect(screen.getByTestId('horizontal-banner-creative')).toBeInTheDocument();
    expect(collectClassNames(container)).not.toContain('max-w-[300px]');
  });

  it('removes the disclosure when the only campaign image fails to load', () => {
    const invalidCampaign: BannerData = {
      id: 501,
      title: 'Campaign unavailable',
      image_url: '/broken-image.webp',
      position: 'company_access_sidebar',
      width: 300,
      height: 250,
      creative_mode: 'image_only',
      sponsored: true,
    };
    render(
      <BannerContainer
        banners={[invalidCampaign]}
        position="company_access_sidebar"
        showDisclosure
        page="select-company"
      />
    );

    expect(screen.getByText('Publicidade')).toBeInTheDocument();
    fireEvent.error(screen.getByTestId('banner-image'));

    expect(screen.queryByText('Publicidade')).not.toBeInTheDocument();
    expect(screen.queryByText('Patrocinado')).not.toBeInTheDocument();
  });

  it('Brand Page PWA: solicita imagem nítida do patrocinado em largura real (300px), sem 0px', () => {
    const imageOnlyCampaign: BannerData = {
      id: 521,
      title: 'Patrocinado - Brand Page',
      image_url: '/ad-300x600.webp',
      position: 'company_profile_sidebar_sponsored',
      creative_mode: 'image_only',
      width: 300,
      height: 600,
      sponsored: true,
    };
    render(<BannerContainer banners={[imageOnlyCampaign]} position="company_profile_sidebar_sponsored" />);

    const creativeImage = screen.getByTestId('banner-image');
    expect(creativeImage).toHaveAttribute('sizes', '300px');
    expect(creativeImage).not.toHaveAttribute('sizes', '(max-width: 1023px) 0px, 300px');
    expect(screen.getAllByTestId('banner-image')).toHaveLength(1); // sem fundo com blur
  });

  it('placement de sidebar mantém o card lateral limitado a 300px', () => {
    const { container } = render(
      <BannerContainer banners={[editorialBanner]} position="compare_page_sidebar" />
    );

    expect(screen.queryByTestId('horizontal-banner-creative')).not.toBeInTheDocument();
    expect(screen.queryByTestId('premium-carousel')).not.toBeInTheDocument();
    expect(collectClassNames(container)).toContain('max-w-[300px]');
  });

  it('placement compare_page_sidebar propaga classes responsivas desktop-only (hidden xl:block)', () => {
    const { container } = render(
      <BannerContainer
        banners={[editorialBanner]}
        position="compare_page_sidebar"
        className="hidden xl:block"
      />
    );

    expect(collectClassNames(container)).toContain('hidden xl:block');
  });
});

describe('BannerContainer - fundo desfocado (ambientBackground)', () => {
  const imageOnlyBanner: BannerData = {
    id: 20,
    title: 'UPFRONT 2027',
    alt_text: 'UPFRONT 2027',
    image_url: '/upfront-2027.png',
    link_url: 'https://example.com',
    creative_mode: 'image_only',
    sponsored: true,
  };

  it.each([
    'company_profile_sidebar_sponsored',
    'companies_right_rail',
    'categories_right_rail',
    'compare_page_sidebar',
  ])('placement lateral %s não renderiza cópia desfocada da imagem', (position) => {
    render(<BannerContainer banners={[imageOnlyBanner]} position={position} />);

    expect(screen.getAllByTestId('banner-image')).toHaveLength(1);
  });

  it('Brand Page inline: mantém proporção do card, preserva arte sem corte e sem blur', () => {
    const { container } = render(
      <BannerContainer banners={[imageOnlyBanner]} position="company_profile_about_inline" />
    );

    const images = screen.getAllByTestId('banner-image');
    expect(images).toHaveLength(1);
    expect(images[0]).toHaveClass('object-contain');
    expect(images[0]).not.toHaveClass('object-cover');
    expect(container.querySelector('[class*="blur-xl"]')).not.toBeInTheDocument();
    expect(screen.getByText('Patrocinado')).toBeInTheDocument();
  });
});

describe('companies_top — geometria responsiva V2', () => {
  const creative: BannerData = {
    id: 710, title: 'Campanha solar', image_url: '/ad.webp',
    image_mobile_url: '/ad-mobile.webp', link_url: 'https://example.com',
    position: 'companies_top', width: 1500, height: 200,
    creative_mode: 'image_only', sponsored: true,
  };

  it('defines a stable placement geometry independent of uploaded image dimensions', () => {
    const spec = getPlacementDisplaySpec('companies_top');
    expect(spec).toMatchObject({
      mobileAspectRatio: '4/1', tabletAspectRatio: '6/1',
      desktopAspectRatio: '15/2', fit: 'contain',
      ambientBackground: false, ignoreCreativeDimensions: true,
    });
    expect(resolveBannerAspectRatio({ position: 'companies_top', width: 100, height: 300 })).toBe('15/2');
  });

  it('keeps the complete art, isolates disclosure and keeps controls below', () => {
    const { container } = render(<BannerContainer banners={[creative]} position="companies_top" />);
    const artwork = screen.getByTestId('companies-top-banner-artwork');
    const disclosure = screen.getByTestId('companies-top-banner-disclosure');
    const badge = screen.getByTestId('sponsored-badge');
    expect(artwork).toHaveClass('aspect-[4/1]', 'md:aspect-[6/1]', 'lg:aspect-[15/2]');
    expect(disclosure).toContainElement(badge);
    expect(artwork).not.toContainElement(badge);
    expect(badge).toHaveClass('static');
    expect(screen.getByTestId('banner-image')).toHaveClass('object-contain');
    expect(container.querySelector('picture source')).toHaveAttribute('srcset', '/ad-mobile.webp');
    expect(screen.getByTestId('premium-carousel')).toHaveAttribute('data-controls-below', 'true');
    expect(screen.getByTestId('premium-carousel')).not.toHaveAttribute('data-creative-ratios');
    fireEvent.click(screen.getByRole('link', { name: /Patrocinado/ }));
    expect(analyticsApi.trackBannerEvent).toHaveBeenCalledWith(expect.objectContaining({ banner_id: 710, event_type: 'click' }));
  });

  it('preserves the editorial headline, subtitle and CTA with a single disclosure', () => {
    render(<BannerContainer banners={[{ ...editorialBanner, cta_label: 'Comparar empresas' }]} position="companies_top" />);
    expect(screen.getByText(editorialBanner.headline!)).toBeInTheDocument();
    expect(screen.getByText(editorialBanner.subtitle!)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Comparar empresas' })).toHaveAttribute('href', '/api/v1/banner_clicks/10');
    expect(screen.getAllByTestId('sponsored-badge')).toHaveLength(1);
    expect(screen.getByTestId('horizontal-banner-creative')).toHaveClass('min-h-[74px]');
    expect(screen.getByTestId('companies-top-banner-artwork')).not.toHaveClass('aspect-[4/1]');
  });

  it('retains identical image geometry for organic and sponsored creatives', () => {
    render(<BannerContainer banners={[creative, { ...creative, id: 711, sponsored: false, width: 900, height: 300 }]} position="companies_top" />);
    const artworks = screen.getAllByTestId('companies-top-banner-artwork');
    expect(artworks).toHaveLength(2);
    expect(artworks[0].className).toBe(artworks[1].className);
    expect(screen.getAllByTestId('sponsored-badge')).toHaveLength(1);
  });

  it('does not change the placement-specific layout for other surfaces', () => {
    render(<BannerContainer banners={[creative]} position="search_mid" />);
    expect(screen.queryByTestId('companies-top-banner-frame')).not.toBeInTheDocument();
    expect(screen.getByTestId('premium-carousel')).toHaveAttribute('data-controls-below', 'false');
    expect(screen.getByTestId('banner-image')).toHaveClass('object-cover');
  });
});

describe('products_hero — background creative safety', () => {
  const banner: BannerData = { ...editorialBanner, id: 920, position: 'products_hero', delivery_id: 'delivery-920' };
  it('requires loaded media before disclosure, retains campaign identity and does not render a carousel', () => {
    render(<BannerContainer banners={[banner]} position="products_hero" heroBackground />);
    expect(screen.getByTestId('products-hero-campaign')).toBeInTheDocument();
    expect(screen.queryByTestId('sponsored-badge')).not.toBeInTheDocument();
    expect(screen.queryByTestId('premium-carousel')).not.toBeInTheDocument();
    fireEvent.load(screen.getByTestId('banner-image'));
    expect(screen.getByTestId('sponsored-badge')).toBeInTheDocument();
    const action = screen.getByRole('link', { name: /Ver campanha/ });
    fireEvent.click(action);
    const params = new URL(action.getAttribute('href')!, 'https://example.test').searchParams;
    expect(params.get('click_instance_id')).toBeTruthy();
    expect(params.get('delivery_id')).toBe('delivery-920');
    expect(analyticsApi.trackBannerEvent).toHaveBeenCalledWith(expect.objectContaining({
      banner_id: 920, event_type: 'click', delivery_id: 'delivery-920',
      click_instance_id: params.get('click_instance_id'),
    }));
  });
  it('does not use rasterized text art as a cover background', () => {
    render(<BannerContainer banners={[{ ...banner, creative_mode: 'image_only' }]} position="products_hero" heroBackground />);
    expect(screen.queryByTestId('products-hero-campaign')).not.toBeInTheDocument();
  });
  it('removes failed background media and sponsored controls', () => {
    render(<BannerContainer banners={[banner]} position="products_hero" heroBackground />);
    fireEvent.error(screen.getByTestId('banner-image'));
    expect(screen.queryByTestId('products-hero-campaign')).not.toBeInTheDocument();
    expect(screen.queryByTestId('sponsored-badge')).not.toBeInTheDocument();
  });
});


describe('comparison modal banner — geometry and disclosure', () => {
  const campaign: BannerData = {
    id: 930, title: 'Campanha solar', image_url: '/solar.webp',
    image_mobile_url: '/solar-mobile.webp', link_url: 'https://example.com',
    position: 'compare_page_top', width: 1500, height: 200,
    creative_mode: 'image_only', sponsored: true,
  };

  it('uses one complete creative, responsive artwork and disclosure outside the image', () => {
    const { container } = render(<BannerContainer banners={[campaign, { ...campaign, id: 931 }]}
      position="compare_page_top" presentation="comparison-modal" showDisclosure />);
    const artwork = screen.getByTestId('comparison-modal-banner-artwork');
    expect(artwork).toHaveClass('aspect-[4/1]', 'md:aspect-[6/1]', 'lg:aspect-[15/2]');
    expect(screen.getAllByTestId('banner-image')).toHaveLength(1);
    expect(screen.getByTestId('banner-image')).toHaveClass('object-contain');
    expect(container.querySelector('picture source')).toHaveAttribute('srcset', '/solar-mobile.webp');
    expect(screen.getAllByText('Patrocinado')).toHaveLength(1);
    expect(artwork).not.toContainElement(screen.getByText('Patrocinado'));
    expect(screen.queryByTestId('premium-carousel')).not.toBeInTheDocument();
    expect(collectClassNames(container)).not.toContain('max-h-[88px]');
    fireEvent.click(screen.getByRole('link', { name: /Patrocinado/ }));
    expect(analyticsApi.trackBannerEvent).toHaveBeenCalledWith(expect.objectContaining({ banner_id: 930, event_type: 'click' }));
  });

  it('lets editorial content grow instead of forcing a fixed artwork ratio', () => {
    render(<BannerContainer banners={[{ ...editorialBanner, cta_label: 'Comparar empresas' }]}
      position="compare_page_top" presentation="comparison-modal" showDisclosure />);
    expect(screen.getByText(editorialBanner.headline!)).toBeInTheDocument();
    expect(screen.getByText(editorialBanner.subtitle!)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Comparar empresas' })).toBeInTheDocument();
    expect(screen.getByTestId('comparison-modal-banner-artwork')).not.toHaveClass('aspect-[4/1]');
    expect(screen.getByTestId('banner-image')).toHaveClass('object-contain');
    expect(screen.getAllByText('Patrocinado')).toHaveLength(1);
  });

  it('collapses the single-image slot and disclosure on media failure', () => {
    render(<BannerContainer banners={[campaign]} position="compare_page_top"
      presentation="comparison-modal" showDisclosure />);
    fireEvent.error(screen.getByTestId('banner-image'));
    expect(screen.queryByTestId('comparison-modal-banner-frame')).not.toBeInTheDocument();
    expect(screen.queryByText('Publicidade')).not.toBeInTheDocument();
  });

  it('keeps the original full comparison page rendering unchanged', () => {
    render(<BannerContainer banners={[campaign]} position="compare_page_top" showDisclosure />);
    expect(screen.queryByTestId('comparison-modal-banner-frame')).not.toBeInTheDocument();
    expect(screen.getByTestId('premium-carousel')).toBeInTheDocument();
    expect(screen.getByTestId('banner-image')).toHaveClass('object-cover');
  });
});


describe('comparison modal media fallback', () => {
  const first: BannerData = { id: 960, title: 'First campaign', image_url: '/first.webp', position: 'compare_page_top', sponsored: true };
  const second: BannerData = { ...first, id: 961, title: 'Second campaign', image_url: '/second.webp' };

  it('advances to the next eligible artwork on failure and shows only one image', () => {
    render(<BannerContainer banners={[first, second]} position="compare_page_top" presentation="comparison-modal" showDisclosure fallback={<p>House banner</p>} />);
    expect(screen.getByTestId('banner-image')).toHaveAttribute('alt', 'First campaign');
    fireEvent.error(screen.getByTestId('banner-image'));
    expect(screen.getAllByTestId('banner-image')).toHaveLength(1);
    expect(screen.getByTestId('banner-image')).toHaveAttribute('alt', 'Second campaign');
    expect(screen.queryByText('House banner')).not.toBeInTheDocument();
    fireEvent.error(screen.getByTestId('banner-image'));
    expect(screen.getByText('House banner')).toBeInTheDocument();
    expect(screen.queryByText('Patrocinado')).not.toBeInTheDocument();
  });

  it('renders a title-only editorial campaign without a blank image frame', () => {
    render(<BannerContainer banners={[{ ...first, creative_mode: 'photo_with_html', image_url: null }]} position="compare_page_top" presentation="comparison-modal" showDisclosure />);
    expect(screen.getByText('First campaign')).toBeInTheDocument();
    expect(screen.queryByTestId('banner-image')).not.toBeInTheDocument();
  });
});
