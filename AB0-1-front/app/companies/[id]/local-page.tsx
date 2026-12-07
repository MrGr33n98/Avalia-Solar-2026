import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Filter,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
} from 'lucide-react';

import BannerByLocation from '@/components/BannerByLocation';
import PublicCompanyCard from '@/components/company/PublicCompanyCard';
import { cleanCityName, resolveCompanyCountryCode } from '@/lib/seo/company-location';
import AnswerBlock from '@/components/seo/AnswerBlock';
import LocalDirectAnswerBlock, { computeLocalAggregateStats } from '@/components/seo/LocalDirectAnswerBlock';
import LocalMarketInsightsBlock from '@/components/seo/LocalMarketInsightsBlock';
import { buildHyperlocalSeoTitle } from '@/lib/seo/company-metadata';
import { type Company, type LocalSolarPageResponse } from '@/lib/api-client';
import { publicLocalSolarPagesApi } from '@/lib/api-public';
import { projectTypeVisualFor } from '@/lib/company-project-visuals';
import {
  LOCAL_PAGE_FILTER_KEYS,
  shouldNoindexSearchParams,
} from '@/lib/seo/search-params';
import { isLocalPageIndexable, LOCAL_PAGE_MIN_COMPANIES } from '@/lib/seo/local-page-quality';
import { SITE, absoluteUrl } from '@/lib/site';
import { CategoryCarousel } from './CategoryCarousel';

type SearchParams = Record<string, string | string[] | undefined>;

type LocalSolarPageInput = {
  vertical: string;
  state: string;
  city?: string | null;
  searchParams?: SearchParams;
};

function verticalNameFor(slug: string): string {
  switch (slug) {
    case 'energia-solar':
      return 'energia solar';
    case 'frotas-eletricas':
      return 'frotas elétricas';
    case 'mobilidade-eletrica':
      return 'mobilidade elétrica';
    case 'hubs-eletromobilidade':
      return 'hubs de eletromobilidade e recarga';
    default:
      return slug.replace(/-/g, ' ');
  }
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function allParams(value: string | string[] | undefined): string[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function hasActiveLocalFilters(searchParams?: SearchParams): boolean {
  if (!searchParams) return false;

  return LOCAL_PAGE_FILTER_KEYS.some((key) =>
    allParams(searchParams[key]).some((value) => value.trim().length > 0)
  );
}

function cleanLocalPath(input: LocalSolarPageInput): string {
  return `/companies/${input.vertical}/${input.state.toLowerCase()}${
    input.city ? `/${input.city}` : ''
  }`;
}

function buildApiFilters(searchParams?: SearchParams) {
  const categoryIds = allParams(searchParams?.category_ids)
    .flatMap((value) => value.split(','))
    .map((value) => value.trim())
    .filter(Boolean);
  const projectTypes = allParams(searchParams?.project_types)
    .flatMap((value) => value.split(','))
    .map((value) => value.trim())
    .filter(Boolean);

  return {
    q: firstParam(searchParams?.q),
    category_ids: categoryIds,
    project_types: projectTypes,
    featured: firstParam(searchParams?.featured),
    verified: firstParam(searchParams?.verified),
    min_rating: firstParam(searchParams?.min_rating),
    sort: firstParam(searchParams?.sort) || 'recommended',
    page: firstParam(searchParams?.page) || '1',
    per_page: '12',
  };
}

function buildQuery(searchParams: SearchParams | undefined, overrides: Record<string, string | number | null>) {
  const params = new URLSearchParams();

  LOCAL_PAGE_FILTER_KEYS.forEach((key) => {
    allParams(searchParams?.[key]).forEach((value) => {
      if (value) params.append(key, value);
    });
  });

  Object.entries(overrides).forEach(([key, value]) => {
    params.delete(key);
    if (value !== null && value !== undefined && value !== '') {
      params.set(key, String(value));
    }
  });

  const query = params.toString();
  return query ? `?${query}` : '';
}

function selectedCategoryIds(data: LocalSolarPageResponse): number[] {
  return Array.isArray(data.filters.category_ids) ? data.filters.category_ids : [];
}

function selectedProjectTypes(data: LocalSolarPageResponse): string[] {
  return Array.isArray(data.filters.project_types) ? data.filters.project_types : [];
}

async function getLocalData(input: LocalSolarPageInput) {
  const filters = buildApiFilters(input.searchParams);

  try {
    return await publicLocalSolarPagesApi.get(input.state, input.city, {
      ...filters,
      vertical: input.vertical,
    }, { revalidate: 300, timeoutMs: 6_000 });
  } catch (error) {
    console.error('[LocalSolarDirectoryPage] Failed to fetch vertical local page:', error);

    if (input.vertical === 'energia-solar') {
      try {
        return await publicLocalSolarPagesApi.get(input.state, input.city, filters, {
          revalidate: 300,
          timeoutMs: 6_000,
        });
      } catch (fallbackError) {
        console.error('[LocalSolarDirectoryPage] Failed to fetch default local page fallback:', fallbackError);
      }
    }

    return null;
  }
}

async function getBaseLocalData(input: LocalSolarPageInput) {
  const baseFilters = {
    page: '1',
    per_page: '12',
  };

  try {
    return await publicLocalSolarPagesApi.get(input.state, input.city, {
      ...baseFilters,
      vertical: input.vertical,
    }, { revalidate: 900, timeoutMs: 6_000 });
  } catch (baseError) {
    console.error('[LocalSolarDirectoryPage] Failed to fetch base local page fallback:', baseError);
  }

  if (input.vertical === 'energia-solar') {
    try {
      return await publicLocalSolarPagesApi.get(input.state, input.city, baseFilters, {
        revalidate: 900,
        timeoutMs: 6_000,
      });
    } catch (fallbackError) {
      console.error('[LocalSolarDirectoryPage] Failed to fetch default base local page fallback:', fallbackError);
    }
  }

  return null;
}

export async function generateLocalSolarMetadata(input: LocalSolarPageInput): Promise<Metadata> {
  const metadataFilters = {
    page: 1,
    per_page: 1,
  };

  let data: LocalSolarPageResponse | null = null;

  try {
    data = await publicLocalSolarPagesApi.get(input.state, input.city, {
      ...metadataFilters,
      vertical: input.vertical,
    }, { revalidate: 900, timeoutMs: 5_000 });
  } catch (error) {
    console.error('[generateLocalSolarMetadata] Failed to fetch vertical local metadata:', error);

    if (input.vertical === 'energia-solar') {
      try {
        data = await publicLocalSolarPagesApi.get(input.state, input.city, metadataFilters, {
          revalidate: 900,
          timeoutMs: 5_000,
        });
      } catch (fallbackError) {
        console.error('[generateLocalSolarMetadata] Failed to fetch default local metadata fallback:', fallbackError);
      }
    }
  }

  if (!data) {
    return {
      title: 'Página local não encontrada | Avalia Solar',
      robots: { index: false, follow: false },
    };
  }

  const hasFilters = shouldNoindexSearchParams(input.searchParams);
  const isIndexable = isLocalPageIndexable(data, { hasSearchParams: hasFilters });
  const title = buildHyperlocalSeoTitle({
    verticalLabel: verticalNameFor(input.vertical),
    city: data.location.scope === 'city' ? data.location.city : null,
    state: data.location.state,
    stateName: data.location.state_name,
    totalCompanies: data.stats?.total_companies,
    fallbackTitle: data.seo.title,
  });

  return {
    title,
    description: data.seo.description,
    robots: isIndexable ? undefined : { index: false, follow: true },
    alternates: {
      canonical: absoluteUrl(data.location.canonical_path),
    },
    openGraph: {
      title,
      description: data.seo.description,
      url: absoluteUrl(data.location.canonical_path),
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: data.seo.description,
    },
  };
}

function jsonLdFor(data: LocalSolarPageResponse, vertical: string) {
  const pageUrl = absoluteUrl(data.location.canonical_path);
  const locality = data.location.scope === 'city'
    ? `${data.location.city}/${data.location.state}`
    : data.location.state_name;
  const verticalFriendly = verticalNameFor(vertical).replace(/^\w/, (c) => c.toUpperCase());

  const breadcrumbItems = [
    { '@type': 'ListItem', position: 1, name: 'Início', item: SITE.url },
    { '@type': 'ListItem', position: 2, name: 'Empresas', item: absoluteUrl('/companies') },
    { '@type': 'ListItem', position: 3, name: verticalFriendly, item: absoluteUrl(`/companies/${vertical}`) },
  ];

  if (data.location.scope === 'city') {
    breadcrumbItems.push(
      {
        '@type': 'ListItem',
        position: 4,
        name: data.location.state_name || data.location.state,
        item: absoluteUrl(`/companies/${vertical}/${data.location.state.toLowerCase()}`),
      },
      { '@type': 'ListItem', position: 5, name: locality, item: pageUrl }
    );
  } else {
    breadcrumbItems.push({ '@type': 'ListItem', position: 4, name: locality, item: pageUrl });
  }

  return [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: data.seo.title,
      description: data.seo.description,
      url: pageUrl,
      isPartOf: {
        '@type': 'WebSite',
        name: SITE.name,
        url: SITE.url,
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbItems,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `Empresas que atendem ${locality}`,
      numberOfItems: data.companies.length,
      itemListElement: data.companies.map((company, index) => {
        const ratingValue = Number(company.rating_avg || 0);
        const reviewCount = Number(company.rating_count || company.reviews_count || 0);
        const item: Record<string, unknown> = {
          '@type': 'LocalBusiness',
          name: company.name,
          url: absoluteUrl(`/companies/${company.slug || company.id}`),
          address: {
            '@type': 'PostalAddress',
            addressLocality: cleanCityName(company.city),
            addressRegion: company.state || undefined,
            addressCountry: resolveCompanyCountryCode(company),
          },
        };

        if (ratingValue > 0 && reviewCount > 0) {
          item.aggregateRating = {
            '@type': 'AggregateRating',
            ratingValue: Number(ratingValue.toFixed(1)),
            reviewCount,
            bestRating: 5,
            worstRating: 1,
          };
        }

        return {
          '@type': 'ListItem',
          position: index + 1,
          item,
        };
      }),
    },
  ];
}

function LocationLabel({ data }: { data: LocalSolarPageResponse }) {
  if (data.location.scope === 'city') {
    return <>{data.location.city}/{data.location.state}</>;
  }

  return <>{data.location.state_name}</>;
}

function FilterSidebar({ data, input }: { data: LocalSolarPageResponse; input: LocalSolarPageInput }) {
  const selected = selectedProjectTypes(data);
  const projectTypes = data.project_types || [];
  const minRating = String(data.filters.min_rating || '');
  const sort = data.filters.sort || 'recommended';

  return (
    <aside className="space-y-6">
      <form action={data.location.canonical_path} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <Filter className="h-4 w-4 text-blue-700" />
          <h2 className="font-bold text-slate-950">Filtrar empresas</h2>
        </div>

        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor="local-q">
          Buscar
        </label>
        <div className="relative mt-2">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="local-q"
            name="q"
            defaultValue={data.filters.q || ''}
            placeholder="Nome ou serviço"
            className="h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="mt-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Categorias</p>
          <div className="max-h-48 space-y-2 overflow-auto pr-1">
            {projectTypes.map((projectType) => (
              <label key={projectType.name} className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  name="project_types"
                  value={projectType.name}
                  defaultChecked={selected.includes(projectType.name)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                <span className="min-w-0 flex-1 truncate">{projectType.name}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              name="verified"
              value="true"
              defaultChecked={String(data.filters.verified) === 'true'}
              className="h-4 w-4 rounded border-slate-300 text-blue-700"
            />
            Verificadas
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              name="featured"
              value="true"
              defaultChecked={String(data.filters.featured) === 'true'}
              className="h-4 w-4 rounded border-slate-300 text-blue-700"
            />
            Destaques
          </label>
        </div>

        <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor="local-rating">
          Nota mínima
        </label>
        <select
          id="local-rating"
          name="min_rating"
          defaultValue={minRating}
          className="mt-2 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        >
          <option value="">Todas</option>
          <option value="4.5">4.5+</option>
          <option value="4">4.0+</option>
          <option value="3.5">3.5+</option>
        </select>

        <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor="local-sort">
          Ordenar por
        </label>
        <select
          id="local-sort"
          name="sort"
          defaultValue={sort}
          className="mt-2 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        >
          <option value="recommended">Mais relevantes</option>
          <option value="rating_desc">Melhor avaliação</option>
          <option value="reviews_desc">Mais avaliações</option>
          <option value="name_asc">Nome A-Z</option>
          <option value="newest">Mais recentes</option>
        </select>

        <button
          type="submit"
          className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-bold text-white transition hover:bg-blue-800"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Filtrar
        </button>
        <Link
          href={data.location.canonical_path}
          className="mt-3 block text-center text-sm font-semibold text-slate-500 hover:text-slate-900"
        >
          Limpar filtros
        </Link>
      </form>

      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-bold text-slate-950">Seja encontrado</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Cadastre sua empresa para aparecer em buscas locais qualificadas.
        </p>
        <ul className="mt-4 space-y-2 text-sm text-slate-700">
          <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600" /> Destaque para clientes da região</li>
          <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600" /> Destaque por cidade e categoria</li>
          <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600" /> Leads qualificados e visibilidade local</li>
        </ul>
        <Link
          href="/register"
          rel="nofollow"
          className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-lg bg-violet-700 px-4 text-sm font-bold text-white transition hover:bg-violet-800"
        >
          Cadastrar minha empresa
        </Link>
      </div>

      {data.nearby_locations.filter((item) => item.companies_count >= LOCAL_PAGE_MIN_COMPANIES).length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-bold text-slate-950">Cidades próximas</h2>
          <div className="mt-3 space-y-2">
            {data.nearby_locations
              .filter((item) => item.companies_count >= LOCAL_PAGE_MIN_COMPANIES)
              .map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center justify-between gap-3 rounded-md px-1 py-1.5 text-sm text-slate-700 hover:bg-slate-50 hover:text-blue-700"
              >
                <span>{item.city}/{item.state}</span>
                <span className="text-xs text-slate-400">{item.companies_count}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <BannerByLocation
        location="companies_right_rail"
        limit={1}
        state={input.state}
        city={input.city || undefined}
        className="rounded-lg"
      />
    </aside>
  );
}

function Pagination({ data, searchParams }: { data: LocalSolarPageResponse; searchParams?: SearchParams }) {
  const { pagination } = data;
  if (pagination.total_pages <= 1) return null;

  const prevPage = pagination.prev_page && pagination.prev_page > 1 ? pagination.prev_page : null;

  return (
    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
      {pagination.first_page ? (
        <span
          aria-disabled="true"
          className="inline-flex h-10 items-center gap-1 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-300"
        >
          <ChevronLeft className="h-4 w-4" />
          Anterior
        </span>
      ) : (
        <Link
          href={`${data.location.canonical_path}${buildQuery(searchParams, { page: prevPage })}`}
          rel="nofollow"
          className="inline-flex h-10 items-center gap-1 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:border-blue-200 hover:text-blue-700"
        >
          <ChevronLeft className="h-4 w-4" />
          Anterior
        </Link>
      )}
      <span className="text-sm text-slate-500">
        Página {pagination.page} de {pagination.total_pages}
      </span>
      {pagination.last_page ? (
        <span
          aria-disabled="true"
          className="inline-flex h-10 items-center gap-1 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-300"
        >
          Próxima
          <ChevronRight className="h-4 w-4" />
        </span>
      ) : (
        <Link
          href={`${data.location.canonical_path}${buildQuery(searchParams, { page: pagination.next_page || pagination.total_pages })}`}
          rel="nofollow"
          className="inline-flex h-10 items-center gap-1 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:border-blue-200 hover:text-blue-700"
        >
          Próxima
          <ChevronRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

function CompanyGrid({ companies }: { companies: Company[] }) {
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
      {companies.map((company, index) => (
        <PublicCompanyCard
          key={company.id}
          company={company}
          rank={index + 1}
        />
      ))}
    </div>
  );
}

export async function LocalSolarDirectoryPage(input: LocalSolarPageInput) {
  let data = await getLocalData(input);

  if (!data) {
    // A API falhou com os filtros atuais. Antes de retornar 404,
    // verificamos se a localização em si existe (sem filtros).
    const hasFilters = hasActiveLocalFilters(input.searchParams);

    if (hasFilters) {
      const baseData = await getBaseLocalData(input);

      if (baseData) {
        // A localização existe, mas os filtros causaram o erro.
        // Usar os dados base com companies vazio para não mostrar 404 falso.
        data = {
          ...baseData,
          companies: [],
          featured_companies: [],
          pagination: {
            ...baseData.pagination,
            total: 0,
            total_pages: 0,
            page: 1,
          },
          filters: {
            ...baseData.filters,
            ...(input.searchParams?.category_ids ? { category_ids: allParams(input.searchParams.category_ids).flatMap(v => v.split(',')).map(Number).filter(Boolean) } : {}),
            ...(input.searchParams?.project_types ? { project_types: allParams(input.searchParams.project_types).flatMap(v => v.split(',')).filter(Boolean) } : {}),
          },
        };
      } else {
        permanentRedirect(cleanLocalPath(input));
      }
    }

    // Se ainda não temos dados, a localização realmente não existe
    if (!data) notFound();
  }

  // TypeScript: após o guard acima, data é garantidamente não-null
  // (notFound() lança uma exceção e nunca retorna)
  const safeData = data as LocalSolarPageResponse;

  // Evita Soft 404: páginas locais sem filtros e sem empresas, ou ?page= acima do total real, retornam 404
  const hasFilters = shouldNoindexSearchParams(input.searchParams);
  const rawPage = Array.isArray(input.searchParams?.page) ? input.searchParams?.page[0] : input.searchParams?.page;
  const requestedPage = rawPage ? Number(rawPage) : 1;
  if (
    (!hasFilters && (safeData.stats?.total_companies || 0) === 0 && (safeData.companies || []).length === 0) ||
    (Number.isFinite(requestedPage) &&
      requestedPage > 1 &&
      safeData.pagination?.total_pages > 0 &&
      requestedPage > safeData.pagination.total_pages)
  ) {
    notFound();
  }

  const jsonLd = jsonLdFor(safeData, input.vertical);
  const locality = safeData.location.scope === 'city'
    ? `${safeData.location.city}/${safeData.location.state}`
    : safeData.location.state_name;
  const topProjectTypes = (safeData.project_types || []).filter((item) => item.companies_count > 0).slice(0, 3);
  const locationTitle = safeData.location.scope === 'city'
    ? safeData.location.city
    : safeData.location.state_name;
  const aggregateStats = computeLocalAggregateStats(
    safeData.companies || [],
    safeData.stats?.total_companies
  );

  return (
    <main className="min-h-screen bg-slate-50">
      {jsonLd.map((item, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(item) }}
        />
      ))}

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <nav className="mb-6 flex flex-wrap items-center gap-2 text-sm text-slate-500">
          <Link href="/" className="hover:text-blue-700">Início</Link>
          <ChevronRight className="h-4 w-4" />
          <Link href="/companies" className="hover:text-blue-700">Empresas</Link>
          <ChevronRight className="h-4 w-4" />
          <span className="font-medium text-slate-900"><LocationLabel data={safeData} /></span>
        </nav>

        <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
          <div className="w-full lg:w-[280px] xl:w-[320px] shrink-0">
            <FilterSidebar data={safeData} input={input} />
          </div>

          <div className="flex-1 min-w-0 space-y-8">
            <section className="space-y-4" aria-label="Resumo de empresas na região">
              <div className="grid gap-4 xl:grid-cols-[1fr_360px] xl:items-center">
                <div>
                <h1 className="max-w-4xl text-2xl font-bold leading-tight tracking-tight text-slate-950 sm:text-3xl">
                  Encontre empresas de {verticalNameFor(input.vertical)} em {locality}
                </h1>
                <p className="mt-2 max-w-3xl text-sm leading-5 text-slate-600">
                  Compare fornecedores, avaliações, categorias, serviços oferecidos e solicite orçamento com empresas que atendem sua região.
                </p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <Link
                    href="#todas"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800 sm:h-9"
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                    Solicitar orçamento
                  </Link>
                  <Link
                    href="#todas"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-bold text-slate-800 shadow-sm transition hover:border-blue-200 hover:text-blue-700 sm:h-9"
                  >
                    <Building2 className="h-4 w-4" />
                    Comparar empresas
                  </Link>
                </div>
                </div>

                <div className="overflow-hidden rounded-lg border border-blue-100 bg-gradient-to-br from-white via-sky-50 to-blue-100 shadow-sm">
                  <div className="grid gap-3 p-3 sm:grid-cols-[1fr_132px]">
                    <div>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-blue-700" />
                      <p className="text-base font-bold text-slate-950">{locationTitle}/{safeData.location.state}</p>
                    </div>
                    <p className="mt-1.5 text-xs leading-4 text-slate-700">
                      {safeData.stats.total_companies} empresas encontradas<br />
                      {safeData.stats.verified_companies} verificadas · {safeData.stats.featured_companies} em destaque
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
                      <div className="rounded-md bg-white/85 p-1.5 shadow-sm">
                        <Star className="mx-auto h-4 w-4 text-amber-500" />
                        <p className="mt-0.5 text-[11px] font-semibold text-slate-700">Ranking</p>
                      </div>
                      <div className="rounded-md bg-white/85 p-1.5 shadow-sm">
                        <Building2 className="mx-auto h-4 w-4 text-blue-600" />
                        <p className="mt-0.5 text-[11px] font-semibold text-slate-700">Local</p>
                      </div>
                      <div className="rounded-md bg-white/85 p-1.5 shadow-sm">
                        <ShieldCheck className="mx-auto h-4 w-4 text-emerald-600" />
                        <p className="mt-0.5 text-[11px] font-semibold text-slate-700">Verificadas</p>
                      </div>
                    </div>
                    </div>
                    <div className="hidden min-h-24 items-center justify-center gap-1.5 rounded-md bg-white/40 p-2 sm:flex">
                    {topProjectTypes.map((projectType) => {
                      const { iconSrc } = projectTypeVisualFor(projectType.name);
                      return iconSrc ? (
                        <div key={projectType.name} className="relative h-10 w-10 rounded-md bg-white shadow-sm">
                          <Image src={iconSrc} alt={projectType.name} fill sizes="40px" className="object-contain p-1.5" unoptimized />
                        </div>
                      ) : null;
                    })}
                    </div>
                  </div>
                </div>
              </div>

              {(safeData.project_types || []).length > 0 && <CategoryCarousel data={safeData} searchParams={input.searchParams} />}

              <AnswerBlock
                compact
                tone="emerald"
                question={`Quanto custa contratar ${verticalNameFor(input.vertical)} em ${locality}?`}
                answer={`O custo de ${verticalNameFor(input.vertical)} em ${locality} depende do consumo, tipo de imovel, distancia de atendimento, equipamentos, complexidade da instalacao e garantias oferecidas. Use a listagem para comparar empresas locais, verificar reputacao, filtrar categorias e solicitar propostas equivalentes antes de decidir.`}
                facts={[
                  `${safeData.stats.total_companies} empresas encontradas`,
                  `${safeData.stats.verified_companies} verificadas`,
                  `${safeData.stats.featured_companies} destaques`,
                ]}
                href="/help"
                linkLabel="Ver criterios para comparar propostas"
              />

              <LocalDirectAnswerBlock
                city={locationTitle || safeData.location.state_name || safeData.location.state}
                state={safeData.location.state}
                categoryName={verticalNameFor(input.vertical)}
                companiesCount={aggregateStats.companiesCount}
                approvedReviewsCount={aggregateStats.approvedReviewsCount}
                averageRating={aggregateStats.averageRating}
              />

              <LocalMarketInsightsBlock
                locality={locality}
                verticalLabel={verticalNameFor(input.vertical)}
                totalCompanies={safeData.stats.total_companies}
                verifiedCompanies={safeData.stats.verified_companies}
                companies={safeData.companies || []}
                nearbyLocations={safeData.nearby_locations || []}
                marketIntelligence={safeData.market_intelligence || null}
                rankingPath={safeData.seo.indexable ? (safeData.location.ranking_path || null) : null}
              />
            </section>

            <BannerByLocation
              location="companies_top"
              limit={5}
              categoryId={selectedCategoryIds(safeData)[0]}
              state={input.state}
              city={input.city || undefined}
              className="rounded-lg"
            />

            {(safeData.sponsored_companies || safeData.featured_companies).length > 0 && (
              <section
                aria-label="Destaques comerciais"
                data-testid="sponsored-companies-strip"
                className="space-y-3 rounded-xl border border-amber-200/70 bg-amber-50/40 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-slate-950">Destaques patrocinados</h2>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                      Espaço comercial · separado do ranking orgânico
                    </span>
                  </div>
                  <Link href="#todas" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700">
                    Ir para lista orgânica
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
                <CompanyGrid companies={safeData.sponsored_companies || safeData.featured_companies} />
              </section>
            )}

            <section id="todas" className="space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-xl font-bold text-slate-950">Empresas em {locality} (listagem orgânica)</h2>
                  <p className="text-sm text-slate-600">
                    {safeData.pagination.total} resultado(s) ordenados por relevância local, avaliações verificadas e completude — sem interferência paga.
                  </p>
                </div>
              </div>

              {safeData.companies.length > 0 ? (
                <>
                  <CompanyGrid companies={safeData.companies} />
                  <Pagination data={safeData} searchParams={input.searchParams} />
                </>
              ) : (
                <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
                  <p className="text-lg font-semibold text-slate-950">Nenhuma empresa encontrada com estes filtros.</p>
                  <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                    Ajuste categorias, nota mínima ou busca por nome para ver outras opções em {locality}.
                  </p>
                  <Link
                    href={safeData.location.canonical_path}
                    className="mt-5 inline-flex rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
                  >
                    Limpar filtros
                  </Link>
                </div>
              )}
            </section>

            <section className="rounded-lg bg-gradient-to-r from-emerald-700 to-cyan-700 p-6 text-white">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-2xl font-bold">Compare empresas e receba orçamentos grátis</h2>
                  <p className="mt-2 max-w-2xl text-sm text-emerald-50">
                    É rápido, gratuito e ajuda você a economizar tempo ao encontrar empresas que atendem {locality}.
                  </p>
                </div>
                <Link
                  href="#todas"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-white px-4 text-sm font-bold text-emerald-800 transition hover:bg-emerald-50"
                >
                  Solicitar orçamento grátis
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </section>

            <section className="grid gap-6 rounded-lg border border-slate-200 bg-white p-5 shadow-sm lg:grid-cols-[1.2fr_1fr]">
              <div>
                <h2 className="text-lg font-bold text-slate-950">
                  {verticalNameFor(input.vertical).replace(/^\w/, (c) => c.toUpperCase())} em {locality}
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {locationTitle} conta com empresas especializadas em {verticalNameFor(input.vertical)} residencial, comercial,
                  industrial, condomínios, sistemas off-grid e mobilidade elétrica. No Avalia Solar, você compara
                  fornecedores, verifica serviços oferecidos e solicita contato com empresas que atendem sua região.
                </p>
              </div>
              {safeData.categories.some((category) => Boolean(category.seo_url)) && (
                <div>
                  <h2 className="text-sm font-bold text-slate-950">Categorias mais buscadas</h2>
                  <div className="mt-3 grid gap-2 text-sm">
                    {safeData.categories
                      .filter((category) => Boolean(category.seo_url))
                      .slice(0, 5)
                      .map((category) => (
                        <Link
                          key={category.id}
                          href={`/categories/${category.seo_url}`}
                          className="font-medium text-blue-700 hover:text-blue-800"
                        >
                          {category.name}
                        </Link>
                      ))}
                  </div>
                </div>
              )}
            </section>

            <BannerByLocation
              location="companies_footer"
              limit={3}
              categoryId={selectedCategoryIds(safeData)[0]}
              className="rounded-lg"
            />
          </div>
        </div>
      </div>
    </main>
  );
}
