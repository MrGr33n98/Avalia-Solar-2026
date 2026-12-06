import type { ReactElement } from 'react';

import type { Product } from '@/lib/api';
import {
  campaignReviewsApiSafe,
  categoriesApiSafe,
  companiesApiSafe,
  productsApiSafe,
} from '@/lib/api-client';
import ProductDetailPage, { generateMetadata } from '../../app/products/[slug]/page';

jest.mock('../../app/products/[slug]/ProductDetailClient', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('@/lib/api-client', () => ({
  campaignReviewsApiSafe: { getAll: jest.fn() },
  categoriesApiSafe: { getById: jest.fn() },
  companiesApiSafe: { getById: jest.fn() },
  productsApiSafe: {
    getById: jest.fn(),
    getByCompany: jest.fn(),
    getReviews: jest.fn(),
  },
}));

const productFixture = (attributes: Partial<Product> = {}): Product => ({
  id: 42,
  name: 'Módulo solar de teste',
  description: '',
  image_url: '',
  brand: null,
  company_id: null,
  ...attributes,
} as Product);

describe('página SSR de produto', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (productsApiSafe.getById as jest.Mock).mockResolvedValue(productFixture());
    (productsApiSafe.getByCompany as jest.Mock).mockResolvedValue([]);
    (productsApiSafe.getReviews as jest.Mock).mockResolvedValue(null);
    (companiesApiSafe.getById as jest.Mock).mockResolvedValue(null);
    (categoriesApiSafe.getById as jest.Mock).mockResolvedValue(null);
    (campaignReviewsApiSafe.getAll as jest.Mock).mockResolvedValue([]);
  });

  it('omite descrição sem fonte e mantém canonical da rota real', async () => {
    const metadata = await generateMetadata({ params: { slug: '42-modulo-solar' } });

    expect(metadata.description).toBeUndefined();
    expect(metadata.openGraph?.description).toBeUndefined();
    expect(metadata.twitter?.description).toBeUndefined();
    expect(metadata.alternates?.canonical).toBe('https://www.avaliasolar.com.br/products/42-modulo-solar');
  });

  it('usa a descrição publicada sem acrescentar categoria desconhecida', async () => {
    (productsApiSafe.getById as jest.Mock).mockResolvedValue(
      productFixture({ description: '  Ficha técnica publicada.  ' })
    );

    const metadata = await generateMetadata({ params: { slug: '42-modulo-solar' } });

    expect(metadata.description).toBe('Ficha técnica publicada.');
    expect(metadata.openGraph?.description).toBe('Ficha técnica publicada.');
    expect(metadata.twitter?.description).toBe('Ficha técnica publicada.');
  });

  it('renderiza JSON-LD no server component sem oferta ou specs sem evidência', async () => {
    (productsApiSafe.getById as jest.Mock).mockResolvedValue(
      productFixture({ description: '  Módulo para geração solar.  ', price: 1234, specs: [] })
    );

    const page = await ProductDetailPage({ params: { slug: '42-modulo-solar' } });
    const script = (page as ReactElement).props.children[0] as ReactElement;
    const jsonLd = JSON.parse(script.props.dangerouslySetInnerHTML.__html);

    expect(jsonLd).toMatchObject({
      '@type': 'Product',
      name: 'Módulo solar de teste',
      description: 'Módulo para geração solar.',
    });
    expect(jsonLd).not.toHaveProperty('offers');
    expect(jsonLd).not.toHaveProperty('aggregateRating');
    expect(jsonLd).not.toHaveProperty('additionalProperty');
  });
});
