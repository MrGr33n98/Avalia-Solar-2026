import dynamic from 'next/dynamic';
import type { Metadata } from 'next';
import { SITE } from '@/lib/site-core';
import { Suspense } from 'react';
import { unstable_cache } from 'next/cache';

import { BreadcrumbSchema } from '@/components/seo/BreadcrumbSchema';
import DeferredHomeSections from '@/components/home/DeferredHomeSections';
import HomeComparisonPreview from '@/components/home/HomeComparisonPreview';
import { HomeCategoriesSection } from '@/components/home/HomeCategoriesSection';
import { HomeFallbackCompaniesSection } from '@/components/home/HomeFallbackCompaniesSection';
import { HomeFaqAndConversionSection } from '@/components/home/HomeFaqAndConversionSection';
import RecommendedCompaniesSection from '@/components/home/RecommendedCompaniesSection';
import HomeCategoryRibbon from '@/components/home/HomeCategoryRibbon';
import HomeHeroBanner from '@/components/home/HomeHeroBanner';
import HomeSolutionsRail from '@/components/home/HomeSolutionsRail';
import HomeCompaniesRail from '@/components/home/HomeCompaniesRail';
import { publicCompaniesApi } from '@/lib/api-public';
import type { Category, Company, Banner } from '@/lib/api';
import { getFallbackCategories } from '@/lib/constants/fallback-categories';
import {
  getCachedActiveCategories,
  getCachedFeaturedCategories,
  getCachedBanners,
} from '@/lib/server/home-fallback-cache';

const HomePageTracking = dynamic(() => import('@/components/home/HomePageTracking'), {
  ssr: false,
  loading: () => null,
});

// SEO específico da página inicial: não herdar canonical / index-follows
// no HTML de páginas inexistentes, erros ou rotas públicas.
export const metadata: Metadata = {
  alternates: {
    canonical: '/',
    languages: { 'pt-BR': '/' },
  },
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    url: SITE.url,
    siteName: SITE.name,
    title: 'Avalia Solar | Compare Empresas de Energia Solar',
    description: SITE.description,
    images: [
      { url: SITE.ogImagePath, width: 1200, height: 630, alt: 'Avalia Solar' },
    ],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export const revalidate = 300;
const FALLBACK_CATEGORY_MIN_ID = 9000;

async function getHomeData(): Promise<{
  featuredCategories: Category[];
  activeCategories: Category[];
}> {
  const [featuredCategoriesRaw, activeCategoriesRaw] = await Promise.all([
    getCachedFeaturedCategories(),
    getCachedActiveCategories(),
  ]);
  const featuredCategories = Array.isArray(featuredCategoriesRaw) ? featuredCategoriesRaw : [];
  const activeCategories = Array.isArray(activeCategoriesRaw) ? activeCategoriesRaw : [];
  const categoriesForHome =
    featuredCategories.length > 0 ? featuredCategories : activeCategories.slice(0, 8);

  const mergedById = new Map<number | string, Category>();
  for (const category of [...activeCategories, ...featuredCategories]) {
    if (category && typeof category === 'object') {
      const key = category.id ?? category.seo_url ?? category.slug;
      if (key !== undefined && !mergedById.has(key)) {
        mergedById.set(key, category);
      }
    }
  }

  return {
    featuredCategories: categoriesForHome,
    activeCategories: Array.from(mergedById.values()),
  };
}

async function getCompaniesData(): Promise<{ companies: Company[] }> {
  const companies = await publicCompaniesApi.getAll(
    {
      status: 'active',
      featured: true,
      limit: 12,
      include:
        'logo_url,banner_url,badges,verified_badge_image_url,verified_badge_url,average_rating,rating_count,verified,city,state,coverage_cities,coverage_states,response_time_sla,delivered_projects_score,warranty_years',
    },
    { fallback: [] }
  );

  return { companies: Array.isArray(companies) ? companies : [] };
}

const getHomeDataCached = unstable_cache(
  async () => getHomeData(),
  ['home-categories-section-v2'],
  {
    revalidate: 600,
    tags: ['home-data', 'home-categories'],
  }
);

const getCompaniesDataCached = unstable_cache(
  async () => getCompaniesData(),
  ['home-companies-section-v4'],
  { revalidate: 600, tags: ['home-data', 'home-companies'] }
);

const getHomeBannersCached = unstable_cache(
  async () => {
    const heroBanners = await getCachedBanners('home_hero');
    if (Array.isArray(heroBanners) && heroBanners.length > 0) {
      return heroBanners;
    }
    return getCachedBanners('home_top');
  },
  ['home-hero-banners-v3'],
  { revalidate: 60, tags: ['home-data', 'banners', 'home-hero'] }
);

export default async function Home() {
  const categoriesDataPromise = getHomeDataCached();
  const companiesDataPromise = getCompaniesDataCached();
  const bannersDataPromise = getHomeBannersCached();

  return (
    <main className="flex-grow bg-transparent">
      <BreadcrumbSchema items={[{ name: 'Home', item: '/' }]} />
      <Suspense fallback={null}>
        <HomePageTracking />
      </Suspense>

      {/* 1. Ribbon Única Borderless de Categorias & Atalhos 3D com Dropdown/Drawer */}
      <Suspense fallback={<div className="h-[76px] sm:h-[82px] w-full animate-pulse bg-white border-b border-slate-100" />}>
        <HomeCategoryRailWrapper dataPromise={categoriesDataPromise} />
      </Suspense>

      {/* 2. Hero Banner Compacto com Foto, CTA e Banners do ActiveAdmin */}
      <div className="mx-auto max-w-[1330px] pt-1 md:pt-2">
        <Suspense
          fallback={
            <div className="aspect-[39/23] md:aspect-[133/23] w-full max-w-[1330px] animate-pulse rounded-none md:rounded-xl bg-slate-100 mx-auto my-0 md:my-2" />
          }
        >
          <HomeHeroBannerWrapper dataPromise={bannersDataPromise} />
        </Suspense>
      </div>

      {/* 3. Empresas em destaque: mesmo grid horizontal do Header, da Ribbon e do Hero */}
      <div className="mx-auto max-w-[1330px]" data-testid="home-featured-companies-layout">
        <Suspense
          fallback={<div className="h-44 w-full animate-pulse rounded-2xl bg-slate-50 mx-4 my-2" />}
        >
          <HomeCompaniesRailWrapper dataPromise={companiesDataPromise} />
        </Suspense>
      </div>

      {/* 4. Tipos de solução: mantém navegação/links canônicos no mobile, sem redundância visual no desktop */}
      <div className="mx-auto max-w-[1320px] md:hidden" data-testid="home-solutions-mobile-only">
        <Suspense fallback={<div className="h-24 animate-pulse rounded bg-slate-50" />}>
          <HomeSolutionsRailWrapper dataPromise={categoriesDataPromise} />
        </Suspense>
      </div>

      <DeferredHomeSections />

      <Suspense fallback={<div className="h-[520px] animate-pulse bg-slate-50" />}>
        <CategoriesSectionWrapper dataPromise={categoriesDataPromise} />
      </Suspense>

      <Suspense fallback={<div className="h-[720px] animate-pulse bg-white" />}>
        <CompaniesSectionWrapper dataPromise={companiesDataPromise} />
      </Suspense>

      <Suspense fallback={<div className="h-96 animate-pulse bg-white" />}>
        <ComparisonSectionWrapper dataPromise={companiesDataPromise} />
      </Suspense>

      <HomeFaqAndConversionSection />
    </main>
  );
}

async function HomeHeroBannerWrapper({
  dataPromise,
}: {
  dataPromise: ReturnType<typeof getHomeBannersCached>;
}) {
  let banners: Banner[] = [];
  try {
    const data = await dataPromise;
    banners = Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('[Home] HomeHeroBannerWrapper fallback triggered:', error);
  }

  return <HomeHeroBanner banners={banners} />;
}

async function HomeCategoryRailWrapper({
  dataPromise,
}: {
  dataPromise: ReturnType<typeof getHomeDataCached>;
}) {
  let categories: Category[] = [];
  try {
    const data = await dataPromise;
    categories = Array.isArray(data?.activeCategories)
      ? data.activeCategories
      : Array.isArray(data?.featuredCategories)
      ? data.featuredCategories
      : [];
  } catch (error) {
    console.error('[Home] HomeCategoryRailWrapper fallback triggered:', error);
  }

  return <HomeCategoryRibbon categories={categories} />;
}

async function HomeSolutionsRailWrapper({
  dataPromise,
}: {
  dataPromise: ReturnType<typeof getHomeDataCached>;
}) {
  let categories: Category[] = [];
  try {
    const data = await dataPromise;
    categories = Array.isArray(data?.activeCategories)
      ? data.activeCategories
      : Array.isArray(data?.featuredCategories)
      ? data.featuredCategories
      : [];
  } catch (error) {
    console.error('[Home] HomeSolutionsRailWrapper fallback triggered:', error);
  }

  return <HomeSolutionsRail categories={categories} />;
}


async function HomeCompaniesRailWrapper({
  dataPromise,
}: {
  dataPromise: ReturnType<typeof getCompaniesDataCached>;
}) {
  let companies: Company[] = [];
  try {
    const data = await dataPromise;
    companies = Array.isArray(data?.companies) ? data.companies : [];
  } catch (error) {
    console.error('[Home] HomeCompaniesRailWrapper fallback triggered:', error);
  }

  if (companies.length === 0) return null;

  return <HomeCompaniesRail companies={companies} />;
}

async function CategoriesSectionWrapper({
  dataPromise,
}: {
  dataPromise: ReturnType<typeof getHomeDataCached>;
}) {
  let featuredCategories: Category[] = [];
  try {
    const data = await dataPromise;
    featuredCategories = Array.isArray(data?.featuredCategories) ? data.featuredCategories : [];
  } catch (error) {
    console.error('[Home] CategoriesSectionWrapper fallback triggered:', error);
  }

  const safeCategories =
    featuredCategories.length > 0 ? featuredCategories : getFallbackCategories(8);
  const usingFallbackCategories =
    safeCategories.length > 0 &&
    safeCategories.every((category) => Number(category?.id) >= FALLBACK_CATEGORY_MIN_ID);

  return (
    <HomeCategoriesSection
      categories={safeCategories}
      usingFallbackCategories={usingFallbackCategories}
    />
  );
}

async function CompaniesSectionWrapper({
  dataPromise,
}: {
  dataPromise: ReturnType<typeof getCompaniesDataCached>;
}) {
  let companies: Company[] = [];
  try {
    const data = await dataPromise;
    companies = Array.isArray(data?.companies) ? data.companies : [];
  } catch (error) {
    console.error('[Home] CompaniesSectionWrapper fallback triggered:', error);
  }

  const isRecommendationsEngineEnabled =
    process.env.NEXT_PUBLIC_RECOMMENDATIONS_ENGINE_ENABLED !== 'false';

  if (!isRecommendationsEngineEnabled) {
    return <HomeFallbackCompaniesSection companies={companies} />;
  }

  return <RecommendedCompaniesSection initialCompanies={companies} />;
}

async function ComparisonSectionWrapper({
  dataPromise,
}: {
  dataPromise: ReturnType<typeof getCompaniesDataCached>;
}) {
  try {
    const data = await dataPromise;
    return (
      <HomeComparisonPreview companies={Array.isArray(data?.companies) ? data.companies : []} />
    );
  } catch (error) {
    console.error('[Home] ComparisonSectionWrapper fallback triggered:', error);
    return null;
  }
}
