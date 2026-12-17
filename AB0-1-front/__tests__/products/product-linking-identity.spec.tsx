import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { Company, Product } from '@/lib/api';
import ProductDetailClient from '@/app/products/[slug]/ProductDetailClient';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  usePathname: () => '/products/7721-callsun',
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock('next/image', () => ({
  __esModule: true,
  default: ({ alt, fill: _fill, priority: _priority, ...props }: { alt?: string; fill?: boolean; priority?: boolean; [k: string]: unknown }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={alt || ''} {...props} />
  ),
}));

jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [k: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

jest.mock('@/components/i18n/LocaleProvider', () => ({
  useLocale: () => ({ locale: 'pt-BR' }),
}));

jest.mock('@/hooks/useLocalizedContent', () => ({
  useLocalizedContent: () => null,
}));

jest.mock('@/components/i18n/useCompareCopy', () => ({
  useCompareCopy: () => ({ t: (text: string) => text }),
}));

jest.mock('@/lib/analytics/hooks/useIntentTracking', () => ({
  useCopyIntent: () => ({ onCopy: jest.fn() }),
  useHoverIntent: () => ({ onMouseEnter: jest.fn(), onMouseLeave: jest.fn() }),
  useIntersectionDwellTime: () => ({ current: null }),
}));

jest.mock('@/app/products/[slug]/useProductTracking', () => ({
  useProductTracking: () => ({
    trackCTA: jest.fn(),
    trackCompanyProfile: jest.fn(),
    trackCompatibilityChip: jest.fn(),
    trackRelatedProduct: jest.fn(),
    trackReviewsVisible: jest.fn(),
    trackTabChange: jest.fn(),
  }),
}));

jest.mock('@/components/products/ProductComparisonToggle', () => ({
  ProductComparisonToggle: () => null,
}));

jest.mock('@/components/favorites/FavoriteButton', () => ({
  FavoriteButton: () => null,
}));

jest.mock('@/components/quote/QuoteCTA', () => ({
  QuoteCTA: () => null,
}));

jest.mock('@/app/products/[slug]/components/ProductReviewModal', () => ({
  ProductReviewModal: () => null,
}));

jest.mock('@/app/companies/[id]/components/ProjectsGallery', () => ({
  __esModule: true,
  default: () => null,
}));

describe('ProductDetailClient — identidade Marca vs Empresa (BI01/BI02)', () => {
  beforeAll(() => {
    class MockObserver {
      observe() {}
      disconnect() {}
    }
    Object.defineProperty(window, 'IntersectionObserver', {
      writable: true,
      value: MockObserver,
    });
  });

  it('não gera link genérico para /companies e exibe portfólio da marca quando não há empresa vinculada', () => {
    const product = {
      id: 7721,
      name: 'Módulo Callsun 550W',
      sku: 'CS-550',
      description: 'Módulo fotovoltaico monocristalino.',
      image_url: '/product-templates/solar-panel/generic.webp',
      company_id: null,
      company: null,
      brand_id: 78,
      brand: {
        id: 78,
        name: 'Callsun Solar',
        slug: 'callsun-solar',
        logo_url: null,
      },
      specs: [],
      company_relationships: [],
    } as unknown as Product;

    const { container } = render(
      <ProductDetailClient
        product={product}
        company={null}
        category={null}
        reviewsData={null}
        projects={[]}
        relatedProducts={[]}
      />
    );

    const links = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(links).not.toContain('/companies');
    expect(links).not.toContain('/companies/');
    expect(links).toContain('/products?brand_id=78');

    expect(screen.getByText('Marca')).toBeInTheDocument();
    expect(screen.getByText(/Ver catálogo da marca Callsun Solar/i)).toBeInTheDocument();
    expect(screen.queryByText('Fabricante não informado')).not.toBeInTheDocument();
  });

  it('exibe CTA de perfil institucional apenas quando há empresa pública associada', () => {
    const company = {
      id: 5451,
      name: 'ZK Inverter',
      slug: 'zk-inverter',
      status: 'active',
      segment: 'manufacturer',
      verified: true,
      rating_avg: 4.9,
    } as unknown as Company;

    const product = {
      id: 7740,
      name: 'Inversor ZK FD600',
      sku: 'ZK-FD600',
      description: 'Inversor para bombeamento solar.',
      image_url: 'https://avalia-backups.nyc3.digitaloceanspaces.com/products/zk-inverter/zk-fd600.png',
      company_id: 5451,
      company,
      brand: null,
      specs: [],
      company_relationships: [],
    } as unknown as Product;

    const { container } = render(
      <ProductDetailClient
        product={product}
        company={company}
        category={null}
        reviewsData={null}
        projects={[]}
        relatedProducts={[]}
      />
    );

    const links = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(links).toContain('/companies/zk-inverter');
    expect(screen.getByText(/Fabricante: ZK Inverter/i)).toBeInTheDocument();
  });
});
