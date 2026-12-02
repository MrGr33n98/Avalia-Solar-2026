import type { Metadata } from 'next';
import CompaniesPage from '@/app/companies/(directory)/page';
import ProductsPage from '@/app/products/page';
import CategoriesPage from '@/app/categories/page';
import BlogIndexPage from '@/app/blog/page';
import { notFound } from 'next/navigation';
import { internationalPreviewMetadata } from '@/lib/i18n/preview-metadata';
import { INTERNATIONAL_COPY } from '@/lib/i18n/international-copy';
import { LIST_COPY } from '@/lib/i18n/international-list-copy';
import { parseInternationalPrefix, parseInternationalResource } from '@/lib/i18n/routes';

export const dynamic = 'force-dynamic';
type Props = { params: { locale: string; resource: string }; searchParams?: Record<string, string | string[] | undefined> };

function route(params: Props['params']) {
  const locale = parseInternationalPrefix(params.locale);
  const resource = parseInternationalResource(params.resource);
  if (!locale || !resource || process.env.I18N_PUBLIC_ROUTES_PREVIEW_ENABLED !== 'true') notFound();
  return { locale, resource };
}

export function generateMetadata({ params }: Props): Metadata {
  const { locale, resource } = route(params);
  return internationalPreviewMetadata(INTERNATIONAL_COPY[locale][resource], LIST_COPY[locale].intro, `/${resource}`);
}

export default async function InternationalDirectoryPage({ params, searchParams }: Props) {
  const { locale, resource } = route(params);
  const query = { ...searchParams };
  delete query.after_id;
  const blogQuery = Object.fromEntries(Object.entries(query).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
  return (
    <div lang={locale}>
      {resource === 'companies' ? <CompaniesPage searchParams={query} /> :
        resource === 'products' ? <ProductsPage searchParams={query} /> :
        resource === 'categories' ? <CategoriesPage /> :
        <BlogIndexPage searchParams={blogQuery} />}
    </div>
  );
}
