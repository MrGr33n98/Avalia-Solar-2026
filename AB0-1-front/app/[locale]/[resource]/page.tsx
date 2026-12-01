import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { internationalPreviewMetadata } from '@/lib/i18n/preview-metadata';
import { INTERNATIONAL_COPY } from '@/lib/i18n/international-copy';
import { LIST_COPY } from '@/lib/i18n/international-list-copy';
import { internationalHome, parseInternationalPrefix, parseInternationalResource } from '@/lib/i18n/routes';
import { getInternationalList } from '@/lib/server/i18n/international-list';

export const dynamic = 'force-dynamic';
type Props = { params: { locale: string; resource: string }; searchParams?: { after_id?: string | string[] } };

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
  const afterId = searchParams?.after_id ?? '0';
  if (typeof afterId !== 'string' || !/^(0|[1-9][0-9]{0,15})$/.test(afterId) || !Number.isSafeInteger(Number(afterId))) notFound();
  const page = await getInternationalList(locale, resource, afterId);
  if (!page) notFound();
  const copy = INTERNATIONAL_COPY[locale];
  const list = LIST_COPY[locale];
  const base = `${internationalHome(locale)}/${resource}`;
  return (
    <main lang={locale} className="mx-auto max-w-5xl space-y-6 px-4 py-10 md:px-8">
      <Link href={internationalHome(locale)} className="text-sm underline">{copy.home}</Link>
      <h1 className="text-3xl font-semibold tracking-tight">{copy[resource]}</h1>
      <p className="text-sm text-slate-600">{list.intro}</p>
      {page.items.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {page.items.map((item) => (
            <li key={item.id} className="space-y-2 rounded-lg border p-4">
              <h2 className="break-words text-lg font-semibold"><Link href={`${base}/${item.slug}`}>{item.title}</Link></h2>
              <p className="line-clamp-4 whitespace-pre-wrap break-words text-sm">{item.description}</p>
              <Link className="inline-flex text-sm underline" href={`${base}/${item.slug}`}>{list.details}</Link>
            </li>
          ))}
        </ul>
      ) : <p className="rounded-lg border p-4 text-sm">{list.empty}</p>}
      <nav className="flex flex-wrap gap-4">
        {afterId !== '0' && <Link href={base} className="text-sm underline">{list.first}</Link>}
        {page.nextAfterId && <Link href={`${base}?after_id=${page.nextAfterId}`} className="text-sm underline">{list.next}</Link>}
        <Link href={`/${resource}`} className="text-sm underline">{copy.original}</Link>
      </nav>
      <p className="text-sm text-slate-600">{copy.preview}</p>
    </main>
  );
}
