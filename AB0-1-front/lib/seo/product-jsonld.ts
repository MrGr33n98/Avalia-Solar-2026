import type { Product } from '@/lib/api';

export function buildProductJsonLd(product: Product, canonicalUrl: string): Record<string, unknown> {
  const description = product.description?.trim();
  const image = product.image_url?.trim();
  const sku = product.sku?.trim();
  const brandName = product.brand?.name?.trim();

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': canonicalUrl,
    name: product.name,
    ...(description ? { description } : {}),
    ...(image ? { image } : {}),
    ...(sku ? { sku } : {}),
    ...(brandName ? { brand: { '@type': 'Brand', name: brandName } } : {}),
  };
}
