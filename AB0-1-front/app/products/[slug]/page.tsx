import { Metadata } from 'next';
import { notFound } from 'next/navigation';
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
    const canonicalUrl = `${siteUrl}/products/${params.slug}`;
    const description = product.description?.trim() || undefined;

    return {
      title: `${product.name} | Avalia Solar`,
      description,
      openGraph: {
        title: `${product.name} - Produto de Energia Solar`,
        description,
        url: canonicalUrl,
        type: 'website',
        images: product.image_url ? [{ url: product.image_url }] : [],
      },
      twitter: {
        card: 'summary_large_image',
        title: `${product.name} | Avalia Solar`,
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
  const canonicalUrl = `${siteUrl}/products/${params.slug}`;

  const jsonLd = buildProductJsonLd(pageData.product, canonicalUrl);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProductDetailClient {...pageData} />
    </>
  );
}
