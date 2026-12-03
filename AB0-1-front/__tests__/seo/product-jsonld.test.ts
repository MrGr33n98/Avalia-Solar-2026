import type { Product } from '@/lib/api';
import { buildProductJsonLd } from '@/lib/seo/product-jsonld';

const product: Product = {
  id: 42,
  name: 'Módulo Solar 550 W',
  description: 'Módulo de teste para o contrato JSON-LD.',
  price: 1250,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
};

describe('buildProductJsonLd', () => {
  it('keeps identity fields and omits offer or ratings without product-specific evidence', () => {
    const jsonLd = buildProductJsonLd(product, 'https://example.test/products/42-module');

    expect(jsonLd).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'Product',
      '@id': 'https://example.test/products/42-module',
      name: product.name,
      description: product.description,
    });
    expect(jsonLd).not.toHaveProperty('offers');
    expect(jsonLd).not.toHaveProperty('aggregateRating');
    expect(jsonLd).not.toHaveProperty('additionalProperty');
  });

  it('includes only an explicitly associated brand', () => {
    const jsonLd = buildProductJsonLd(
      { ...product, brand: { id: 7, name: 'Marca Real', slug: 'marca-real' } },
      'https://example.test/products/42-module'
    );

    expect(jsonLd).toHaveProperty('brand', { '@type': 'Brand', name: 'Marca Real' });
  });
});
