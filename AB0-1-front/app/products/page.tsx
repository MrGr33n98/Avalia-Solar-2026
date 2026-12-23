import type { Metadata } from 'next';
import { unstable_noStore as noStore } from 'next/cache';
import { getInitialProductsResult } from '@/lib/server/performance/products';
import { absoluteUrl, SITE } from '@/lib/site';
import { buildProductPath } from '@/lib/slug';
import { BreadcrumbSchema } from '@/components/seo/BreadcrumbSchema';
import { ItemListJsonLd } from '@/components/ItemListJsonLd';
import ProductsPageClient from './ProductsPageClient';

export const revalidate = 60;

const PRODUCTS_TITLE = 'Equipamentos e Produtos Solares | Avalia Solar';
const PRODUCTS_DESCRIPTION =
  'Explore e compare painéis solares, inversores, baterias e carregadores elétricos com especificações técnicas e fabricantes verificados no Avalia Solar.';

function buildQueryString(
  searchParams?: Record<string, string | string[] | undefined>
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams || {})) {
    if (Array.isArray(value)) value.forEach((item) => params.append(key, item));
    else if (value !== undefined) params.set(key, value);
  }
  return params.toString();
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>;
}): Promise<Metadata> {
  const canonicalUrl = absoluteUrl('/products');
  const activeKeys = Object.entries(searchParams || {})
    .filter(([, value]) => {
      if (Array.isArray(value)) return value.some((v) => Boolean(v && String(v).trim()));
      return Boolean(value && String(value).trim());
    })
    .map(([key]) => key.toLowerCase());

  const hasNonTrackingParams = activeKeys.some(
    (key) => !key.startsWith('utm_') && !['gclid', 'fbclid', 'msclkid'].includes(key)
  );

  // Evita que uma indisponibilidade total sem fallback válido seja indexada como soft-404 (GAP-06).
  const ssrResult = hasNonTrackingParams
    ? null
    : await getInitialProductsResult(buildQueryString(searchParams));
  const shouldNoIndex = hasNonTrackingParams || ssrResult?.status === 'unavailable';

  return {
    title: PRODUCTS_TITLE,
    description: PRODUCTS_DESCRIPTION,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: shouldNoIndex ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      title: PRODUCTS_TITLE,
      description: PRODUCTS_DESCRIPTION,
      url: canonicalUrl,
      type: 'website',
      siteName: SITE.name,
      images: [SITE.ogImagePath],
    },
    twitter: {
      card: 'summary_large_image',
      title: PRODUCTS_TITLE,
      description: PRODUCTS_DESCRIPTION,
      images: [SITE.ogImagePath],
    },
  };
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const queryString = buildQueryString(searchParams);
  const ssrResult = await getInitialProductsResult(queryString);
  if (ssrResult.status === 'unavailable') {
    // Impede que uma indisponibilidade transitória envenene o cache ISR de /products (GAP-06).
    noStore();
  }
  const initialData = ssrResult.data;
  const collectionUrl = absoluteUrl('/products');
  const listItems = (initialData?.data || []).slice(0, 12).map((product, index) => ({
    name: product.name,
    url: buildProductPath(product.id, product.name),
    image: product.image_url || undefined,
    position: index + 1,
  }));

  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: PRODUCTS_TITLE,
    description: PRODUCTS_DESCRIPTION,
    url: collectionUrl,
    isPartOf: {
      '@type': 'WebSite',
      name: SITE.name,
      url: SITE.url,
    },
  };

  return (
    <>
      <BreadcrumbSchema
        items={[
          { name: 'Home', item: '/' },
          { name: 'Produtos Solares', item: '/products' },
        ]}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(collectionSchema).replace(/</g, '\\u003c'),
        }}
      />
      {listItems.length > 0 ? <ItemListJsonLd items={listItems} /> : null}
      <ProductsPageClient
        initialData={initialData}
        initialSearchParamsKey={queryString}
        initialSsrStatus={ssrResult.status}
        initialSsrErrorKind={
          ssrResult.status === 'unavailable' || ssrResult.status === 'stale_fallback'
            ? ssrResult.error.kind
            : null
        }
      />
    </>
  );
}
