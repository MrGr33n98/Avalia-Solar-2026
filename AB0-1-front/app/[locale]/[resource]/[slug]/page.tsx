import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { INTERNATIONAL_COPY } from '@/lib/i18n/international-copy';
import { internationalHome, parseInternationalPrefix, parseInternationalResource } from '@/lib/i18n/routes';
import { getInternationalPage } from '@/lib/server/i18n/international-page';

export const dynamic = 'force-dynamic';
type Props = { params: { locale: string; resource: string; slug: string } };

async function load(params: Props['params']) {
  const locale = parseInternationalPrefix(params.locale);
  const resource = parseInternationalResource(params.resource);
  if (!locale || !resource || process.env.I18N_PUBLIC_ROUTES_PREVIEW_ENABLED !== 'true') notFound();
  const page = await getInternationalPage(locale, resource, params.slug);
  if (!page) notFound();
  return { locale, resource, page };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page } = await load(params);
  return { title: `${page.title} | Avalia Solar`, description: page.description.slice(0, 160),
    robots: { index: false, follow: false }, alternates: { canonical: page.originalPath } };
}

export default async function InternationalDetailPage({ params }: Props) {
  const { locale, resource, page } = await load(params);
  const copy = INTERNATIONAL_COPY[locale];
  return (
    <main lang={locale} className="mx-auto max-w-4xl px-4 py-10 md:px-8">
      <Link href={internationalHome(locale)} className="text-sm underline">{copy.home}</Link>
      <h1 className="mt-5 text-3xl font-semibold tracking-tight">{page.title}</h1>
      <p className="mt-3 text-sm font-medium text-slate-600">{copy.summary}</p>
      <p className="mt-4 whitespace-pre-wrap break-words leading-relaxed">{page.description}</p>
      <p className="mt-6 text-sm text-slate-600">{resource === 'blog' ? copy.articlePreview : copy.preview}</p>
      <Link href={page.originalPath} className="mt-5 inline-flex rounded-lg border px-4 py-3 text-sm font-semibold">
        {copy.original}
      </Link>
    </main>
  );
}
