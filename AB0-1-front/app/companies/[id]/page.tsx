import type { Metadata } from 'next';
import { Suspense } from 'react';
import { notFound, permanentRedirect } from 'next/navigation';
import CompanyDetailClient from './CompanyDetailClient';
import { getCompanyForInitialRender } from '@/lib/server/performance/company';
import { buildCompanyFaqJsonLd } from '@/lib/seo/company-jsonld';
import { buildCompanySeoDescription, buildCompanySeoTitle } from '@/lib/seo/company-metadata';
import CompanyReviewsSection from './components/CompanyReviewsSection';
import { buildGeoOtherMeta } from '@/lib/seo/geo-metadata';
import { buildCompanyPath } from '@/lib/slug';
import { absoluteUrl } from '@/lib/site';
import { BreadcrumbSchema } from '@/components/seo/BreadcrumbSchema';

interface Props {
  params: { id: string }; // slug da empresa
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const company = await getCompanyForInitialRender(params.id);

  if (!company) {
    return {
      title: 'Empresa não encontrada | Avalia Solar',
      robots: {
        index: false,
        follow: false,
      },
      alternates: {
        canonical: null,
      },
    };
  }

  const canonicalPath = buildCompanyPath(company.slug, company.name, company.id);
  const canonicalUrl = absoluteUrl(canonicalPath);

  const locationLabel = [company.city, company.state].filter(Boolean).join(' - ');
  const seoTitle = buildCompanySeoTitle(company);
  const seoDescription = buildCompanySeoDescription(company);
  const seoKeywords =
    company.seo_keywords ||
    ['energia solar', company.name, 'avaliação solar', 'orçamento solar', locationLabel]
      .filter(Boolean)
      .join(', ');

  const geoMeta = buildGeoOtherMeta({
    city: company.city,
    state: company.state,
    latitude: company.latitude,
    longitude: company.longitude,
  });

  return {
    title: seoTitle,
    description: seoDescription,
    keywords: seoKeywords,
    other: geoMeta,
    openGraph: {
      title: seoTitle,
      description: seoDescription,
      url: canonicalUrl,
      images: company.banner_url ? [{ url: company.banner_url }] : [],
    },
    twitter: {
      card: 'summary_large_image',
      title: seoTitle,
      description: seoDescription,
    },
    alternates: {
      canonical: canonicalUrl,
    },
  };
}

// Enable ISR with 900s revalidation and on-demand static caching for dynamic slugs
export const revalidate = 900;
export const dynamicParams = true;

export async function generateStaticParams(): Promise<Array<{ id: string }>> {
  return [];
}

export default async function CompanyDetailPage({ params }: Props) {
  const company = await getCompanyForInitialRender(params.id);

  if (!company) {
    notFound();
  }

  const canonicalPath = buildCompanyPath(company.slug, company.name, company.id);
  const canonicalUrl = absoluteUrl(canonicalPath);
  const canonicalSegment = canonicalPath.split('/').pop();
  if (canonicalSegment && params.id !== canonicalSegment) {
    permanentRedirect(canonicalPath);
  }

  const faqJsonLd = buildCompanyFaqJsonLd({
    company,
    canonicalUrl,
  });

  return (
    <>
      <BreadcrumbSchema
        items={[
          { name: 'Início', item: '/' },
          { name: 'Empresas', item: '/companies' },
          { name: company.name, item: canonicalPath },
        ]}
      />
      <Suspense fallback={null}>
        <CompanyReviewsSection company={company} canonicalUrl={canonicalUrl} />
      </Suspense>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <CompanyDetailClient company={company} />
    </>
  );
}
