import { render, screen } from '@testing-library/react';
import { BannerSlot } from '../BannerSlot';
import { useBannersQuery } from '@/hooks/useBannersQuery';

jest.mock('@/hooks/useBannersQuery');
jest.mock('@/components/BannerContainer', () => ({
  BannerContainer: ({
    banners,
    position,
    priority,
    page,
    showDisclosure,
  }: {
    banners: Array<{ alt_text?: string | null; sponsored?: boolean }>;
    position: string;
    priority: boolean;
    page?: string;
    showDisclosure?: boolean;
  }) => (
    <div
      data-testid="banner-container"
      data-position={position}
      data-priority={String(priority)}
      data-page={page}
    >
      {showDisclosure && <span>Publicidade</span>}
      {showDisclosure && <span>{banners[0]?.sponsored ? 'Patrocinado' : 'Institucional'}</span>}
      {banners[0]?.alt_text}
    </div>
  ),
}));

const mockUseBannersQuery = useBannersQuery as jest.MockedFunction<typeof useBannersQuery>;

describe('BannerSlot', () => {
  it('renders the supplied fallback when no active banner exists', () => {
    mockUseBannersQuery.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as ReturnType<typeof useBannersQuery>);

    render(<BannerSlot placement="compare_hero" fallback={<p>Fallback do hero</p>} />);

    expect(screen.getByText('Fallback do hero')).toBeInTheDocument();
  });

  it('forwards accessible hero metadata through the existing banner pipeline', () => {
    mockUseBannersQuery.mockReturnValue({
      data: [
        {
          id: 10,
          title: 'Hero compare',
          alt_text: 'Casa solar com carro elétrico',
          image_url: 'https://cdn.example.com/hero.webp',
          position: 'compare_hero',
        },
      ],
      isLoading: false,
      error: null,
    } as ReturnType<typeof useBannersQuery>);

    render(<BannerSlot placement="compare_hero" priority limit={1} />);

    const container = screen.getByTestId('banner-container');
    expect(container).toHaveTextContent('Casa solar com carro elétrico');
    expect(container).toHaveAttribute('data-position', 'compare_hero');
    expect(container).toHaveAttribute('data-priority', 'true');
    expect(container).toHaveAttribute('data-page', 'compare');
  });

  it('colapsa o slot (retorna fallback ou null) quando banner image_only não possui image_url', () => {
    mockUseBannersQuery.mockReturnValue({
      data: [
        {
          id: 42,
          title: 'Anúncio sem imagem',
          position: 'compare_page_sidebar',
          creative_mode: 'image_only',
          image_url: null,
          sponsored: true,
        },
      ],
      isLoading: false,
      error: null,
    } as ReturnType<typeof useBannersQuery>);

    const { container } = render(<BannerSlot placement="compare_page_sidebar" />);
    expect(container.firstChild).toBeNull();
    expect(screen.queryByTestId('banner-container')).not.toBeInTheDocument();
  });

  it('renders the real 300x600 fallback at the creative source aspect, tracking the actual page', () => {
    mockUseBannersQuery.mockReturnValue({
      data: [{
        id: 14,
        title: 'UPFRONT 2027',
        alt_text: 'UPFRONT 2027',
        image_url: 'https://cdn.example.com/upfront.webp',
        position: 'company_profile_sidebar_sponsored',
        width: 300,
        height: 600,
        sponsored: true,
      }],
      isLoading: false,
      error: null,
    } as ReturnType<typeof useBannersQuery>);

    render(
      <BannerSlot
        placement="company_access_sidebar"
        fallbackPositions={['company_profile_sidebar_sponsored']}
        state="SC"
        page="select-company"
        showDisclosure
        lazy={false}
        limit={1}
      />
    );

    expect(mockUseBannersQuery).toHaveBeenCalledWith(expect.objectContaining({
      position: 'company_access_sidebar',
      fallbackPositions: ['company_profile_sidebar_sponsored'],
      state: 'SC',
      limit: 1,
    }));
    const slot = screen.getByTestId('banner-container');
    expect(slot).toHaveAttribute('data-position', 'company_profile_sidebar_sponsored');
    expect(slot).toHaveAttribute('data-page', 'select-company');
    expect(screen.getByText('Publicidade')).toBeInTheDocument();
    expect(screen.getByText('Patrocinado')).toBeInTheDocument();
  });

  it('does not render an empty advertisement wrapper when the API has no eligible campaign', () => {
    mockUseBannersQuery.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as ReturnType<typeof useBannersQuery>);

    render(<BannerSlot placement="company_access_sidebar" showDisclosure lazy={false} />);
    expect(screen.queryByText('Publicidade')).not.toBeInTheDocument();
    expect(screen.queryByTestId('banner-container')).not.toBeInTheDocument();
  });

  it('encaminha campos criativos de banner editorial photo_with_html com headline', () => {
    mockUseBannersQuery.mockReturnValue({
      data: [
        {
          id: 99,
          title: 'Energia Solar',
          headline: 'Reduza sua conta em 95%',
          subtitle: 'Projetos homologados com garantia',
          cta_label: 'Simular Agora',
          cta_href: '/calculadora',
          position: 'compare_page_sidebar',
          creative_mode: 'photo_with_html',
          image_url: null,
          sponsored: true,
        },
      ],
      isLoading: false,
      error: null,
    } as ReturnType<typeof useBannersQuery>);

    render(<BannerSlot placement="compare_page_sidebar" />);
    const container = screen.getByTestId('banner-container');
    expect(container).toBeInTheDocument();
    expect(container).toHaveAttribute('data-position', 'compare_page_sidebar');
  });
});

describe('products_hero format routing', () => {
  it.each(['photo_with_html', 'image_only'] as const)('renders %s in exactly one surface', creative_mode => {
    mockUseBannersQuery.mockReturnValue({
      data: [{ id: 920, title: 'Campaign', image_url: 'https://example.com/ad.webp', position: 'products_hero', creative_mode }],
      isLoading: false, error: null,
    } as ReturnType<typeof useBannersQuery>);
    render(<><BannerSlot placement="products_hero" creativeSurface="background" lazy={false} />
      <BannerSlot placement="products_hero" creativeSurface="legacy" lazy={false} /></>);
    expect(screen.getAllByTestId('banner-container')).toHaveLength(1);
  });
});


describe('comparison modal category targeting', () => {
  const campaign = { id: 930, title: 'Campaign', image_url: 'https://example.com/ad.webp',
    position: 'compare_page_top', category_ids: [78] };

  it.each([undefined, 99])('does not render a campaign explicitly targeting another category (%s)', categoryId => {
    mockUseBannersQuery.mockReturnValue({ data: [campaign], isLoading: false, error: null } as ReturnType<typeof useBannersQuery>);
    render(<BannerSlot placement="compare_page_top" presentation="comparison-modal"
      categoryId={categoryId} lazy={false} limit={1} showDisclosure />);
    expect(screen.queryByTestId('banner-container')).not.toBeInTheDocument();
  });

  it.each([campaign, { ...campaign, category_ids: [] }])('keeps eligible and generic campaigns', banner => {
    mockUseBannersQuery.mockReturnValue({ data: [banner], isLoading: false, error: null } as ReturnType<typeof useBannersQuery>);
    render(<BannerSlot placement="compare_page_top" presentation="comparison-modal"
      categoryId={78} lazy={false} limit={1} showDisclosure />);
    expect(screen.getByTestId('banner-container')).toBeInTheDocument();
  });
});


describe('comparison modal candidate fallback', () => {
  const generic = { id: 950, title: 'Global', alt_text: 'Generic campaign', image_url: 'https://example.com/global.webp', position: 'compare_page_top', sponsored: true };
  const targeted = { ...generic, id: 951, alt_text: 'Relevant campaign', category_ids: [78] };
  const wrong = { ...generic, id: 952, alt_text: 'Wrong campaign', category_ids: [99] };
  const institutional = { ...generic, id: 953, sponsored: false, alt_text: 'Institutional campaign' };
  const respond = (data: unknown[]) => mockUseBannersQuery.mockReturnValue({ data, isLoading: false, error: null } as ReturnType<typeof useBannersQuery>);

  it('requests multiple candidates but prioritizes the matching sponsored campaign after filtering', () => {
    respond([wrong, institutional, generic, targeted]);
    render(<BannerSlot placement="compare_page_top" presentation="comparison-modal" categoryId={78} limit={1} lazy={false} />);
    expect(mockUseBannersQuery).toHaveBeenCalledWith(expect.objectContaining({ limit: 8, category_id: 78 }));
    expect(screen.getByTestId('banner-container')).toHaveTextContent('Relevant campaign');
  });

  it('accepts numeric strings in delivery metadata without relaxing category targeting', () => {
    respond([{ ...targeted, category_ids: ['78'] }, generic]);
    render(<BannerSlot placement="compare_page_top" presentation="comparison-modal" categoryId={78} limit={1} lazy={false} />);
    expect(screen.getByTestId('banner-container')).toHaveTextContent('Relevant campaign');
  });

  it('uses an untargeted campaign if the first candidate is not eligible', () => {
    respond([wrong, institutional, generic]);
    render(<BannerSlot placement="compare_page_top" presentation="comparison-modal" limit={1} lazy={false} />);
    expect(screen.getByTestId('banner-container')).toHaveTextContent('Generic campaign');
  });

  it('renders an explicitly provided house fallback without displaying a mismatched campaign', () => {
    respond([wrong]);
    render(<BannerSlot placement="compare_page_top" presentation="comparison-modal" categoryId={78} limit={1} lazy={false} fallback={<p>House banner</p>} />);
    expect(screen.getByText('House banner')).toBeInTheDocument();
    expect(screen.queryByTestId('banner-container')).not.toBeInTheDocument();
  });

  it('does not show the house fallback before eligible inventory resolves', () => {
    mockUseBannersQuery.mockReturnValue({ data: undefined, isLoading: true, error: null } as ReturnType<typeof useBannersQuery>);
    render(<BannerSlot placement="compare_page_top" presentation="comparison-modal" limit={1} lazy={false} showLoadingSkeleton={false} fallback={<p>House banner</p>} />);
    expect(screen.queryByText('House banner')).not.toBeInTheDocument();
  });
});
