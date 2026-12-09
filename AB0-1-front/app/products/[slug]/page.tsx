import { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import type {
  CampaignReviewProject,
  Category,
  Company,
  Product,
  ProductReviewsResponse,
} from '@/lib/api';
import {
  campaignReviewsApiSafe,
  categoriesApiSafe,
  companiesApiSafe,
  productsApiSafe,
} from '@/lib/api-client';
import { orderDiscovery } from '@/lib/products/decision-specs';
import { buildProductJsonLd } from '@/lib/seo/product-jsonld';
import { buildProductPath } from '@/lib/slug';
import ProductDetailClient from './ProductDetailClient';

interface Props {
  params: { slug: string };
}

function getProductIdFromSlug(slug: string): number | null {
  const idPart = slug.split('-')[0];
  const parsed = parseInt(idPart, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

async function getProductPageData(productId: number): Promise<{
  product: Product;
  company: Company | null;
  category: Category | null;
  reviewsData: ProductReviewsResponse | null;
  projects: CampaignReviewProject[];
  relatedProducts: Product[];
} | null> {
  const product = await productsApiSafe.getById(productId);
  if (!product) return null;

  const companyId = product.company_id ?? product.company?.id;
  const categoryId = product.categories?.[0]?.id ?? product.category?.id ?? product.category_id;

  const [company, category, reviewsData, projects, companyProducts, categoryResult, brandResult] = await Promise.all([
    companyId ? companiesApiSafe.getById(companyId) : Promise.resolve(null),
    categoryId ? categoriesApiSafe.getById(categoryId) : Promise.resolve(null),
    productsApiSafe.getReviews(productId, {
      limit: 6,
      ...(categoryId ? { category_id: categoryId } : {}),
    }),
    campaignReviewsApiSafe.getAll({ product_id: productId, limit: 6 }),
    companyId ? productsApiSafe.getByCompany(companyId) : Promise.resolve([]),
    categoryId ? productsApiSafe.getAllPaginated({ category_id: categoryId, per_page: 12, include_specs: true }) : Promise.resolve({ data: [] as Product[] }),
    product.brand_id ? productsApiSafe.getAllPaginated({ brand_id: product.brand_id, per_page: 8, include_specs: true }) : Promise.resolve({ data: [] as Product[] }),
  ]);

  // Category-based discovery is not a statement of technical equivalence.
  const relatedProducts = orderDiscovery(product, Array.from(new Map([...companyProducts, ...brandResult.data, ...categoryResult.data]
    .filter(item => item.id !== product.id && (!item.status || item.status === 'active'))
    .map(item => [item.id, item])).values())).slice(0, 6);

  return {
    product,
    company,
    category,
    reviewsData,
    projects,
    relatedProducts,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const productId = getProductIdFromSlug(params.slug);

  if (!productId) {
    return {
      title: 'Produto não encontrado | Avalia Solar',
    };
  }

  try {
    const product = await productsApiSafe.getById(productId);

    if (!product) {
      return {
        title: 'Produto não encontrado | Avalia Solar',
      };
    }

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.avaliasolar.com.br';
    const canonicalPath = buildProductPath(product.id, product.name);
    const canonicalUrl = `${siteUrl}${canonicalPath}`;
    const isDraftOrInactive = Boolean(product.status && product.status !== 'active');
    const seoTitle = product.seo_title?.trim() || `${product.name} | Avalia Solar`;
    const description =
      product.seo_description?.trim() || product.description?.trim() || undefined;

    return {
      title: seoTitle,
      description,
      ...(isDraftOrInactive ? { robots: { index: false, follow: false } } : {}),
      openGraph: {
        title: seoTitle,
        description,
        url: canonicalUrl,
        type: 'website',
        images: product.image_url ? [{ url: product.image_url }] : [],
      },
      twitter: {
        card: 'summary_large_image',
        title: seoTitle,
        description,
      },
      alternates: {
        canonical: canonicalUrl,
      },
    };
  } catch (error) {
    console.error('Erro no generateMetadata de produtos:', error);
    return {
      title: 'Produto não encontrado | Avalia Solar',
    };
  }
}

export const revalidate = 3600;

export default async function ProductDetailPage({ params }: Props) {
  const productId = getProductIdFromSlug(params.slug);

  if (!productId) {
    notFound();
  }

  const pageData = await getProductPageData(productId);

  if (!pageData) {
    notFound();
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.avaliasolar.com.br';
  const canonicalPath = buildProductPath(pageData.product.id, pageData.product.name);
  const expectedSlug = canonicalPath.replace(/^\/products\//, '');

  if (params.slug !== expectedSlug) {
    permanentRedirect(canonicalPath);
  }

  const canonicalUrl = `${siteUrl}${canonicalPath}`;
  const jsonLd = buildProductJsonLd(pageData.product, canonicalUrl);
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: siteUrl },
      { '@type': 'ListItem', position: 2, name: 'Produtos', item: `${siteUrl}/products` },
      ...(pageData.category?.name
        ? [
            {
              '@type': 'ListItem',
              position: 3,
              name: pageData.category.name,
              item: `${siteUrl}/products?category=${pageData.category.id}`,
            },
          ]
        : []),
      {
        '@type': 'ListItem',
        position: pageData.category?.name ? 4 : 3,
        name: pageData.product.name,
        item: canonicalUrl,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <ProductDetailClient {...pageData} />
    </>
  );
}
