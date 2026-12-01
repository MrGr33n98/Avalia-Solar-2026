import type { Metadata } from 'next';
import { internationalPreviewMetadata } from '@/lib/i18n/preview-metadata';
import Link from 'next/link';
import { Suspense } from 'react';
import { HOME_COPY, HOME_RESOURCES, loadHomeSections } from '@/lib/i18n/international-home';
import { LIST_COPY } from '@/lib/i18n/international-list-copy';
import { getInternationalList } from '@/lib/server/i18n/international-list';
import { notFound } from 'next/navigation';
import { INTERNATIONAL_FAQ } from '@/lib/i18n/international-faq';
import { INTERNATIONAL_COPY } from '@/lib/i18n/international-copy';
import { internationalHome, parseInternationalPrefix, type InternationalLocale } from '@/lib/i18n/routes';
import { LOCALES, LOCALE_LABELS } from '@/lib/i18n/navigation';

export const dynamic = 'force-dynamic';
type Props = { params: { locale: string } };

export function generateMetadata({ params }: Props): Metadata {
  const locale = parseInternationalPrefix(params.locale);
  if (!locale || process.env.I18N_PUBLIC_ROUTES_PREVIEW_ENABLED !== 'true') notFound();
  const copy = INTERNATIONAL_COPY[locale];
  return internationalPreviewMetadata(copy.title, copy.intro, '/');
}

export default function InternationalHomePage({ params }: Props) {
  const locale = parseInternationalPrefix(params.locale);
  if (!locale || process.env.I18N_PUBLIC_ROUTES_PREVIEW_ENABLED !== 'true') notFound();
  const copy = INTERNATIONAL_COPY[locale];
  return (
    <main lang={locale} className="mx-auto max-w-5xl px-4 py-12 md:px-8 md:py-20">
      <p className="text-sm font-semibold text-slate-600">Avalia Solar</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-5xl">{copy.title}</h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed">{copy.intro}</p>
      <p className="mt-4 text-sm text-slate-600">{copy.preview}</p>
      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        {HOME_RESOURCES.map((resource) => (
          <Link key={resource} href={`${internationalHome(locale)}/${resource}`} className="rounded-lg border p-4 text-sm font-semibold hover:bg-slate-50">
            {copy[resource]}
          </Link>
        ))}
      </div>
      <Suspense fallback={null}>
        <HomeDiscovery locale={locale} />
      </Suspense>
      <section className="mt-10 border-t pt-8">
        <h2 className="text-xl font-semibold">{INTERNATIONAL_FAQ[locale].title}</h2>
        <div className="mt-4 space-y-3">
          {INTERNATIONAL_FAQ[locale].items.map(([question, answer]) => (
            <details key={question} className="rounded-lg border p-4">
              <summary className="cursor-pointer text-sm font-semibold">{question}</summary>
              <p className="mt-3 text-sm leading-relaxed">{answer}</p>
            </details>
          ))}
        </div>
      </section>
      <nav className="mt-8 flex flex-wrap gap-4" aria-label={copy.home}>
        {LOCALES.map((item) => (
          <Link key={item} href={internationalHome(item)} lang={item} aria-current={locale === item ? 'page' : undefined}
            className="text-sm underline underline-offset-4">{LOCALE_LABELS[item]}</Link>
        ))}
      </nav>
    </main>
  );
}

async function HomeDiscovery({ locale }: { locale: InternationalLocale }) {
  const sections = await loadHomeSections(locale, getInternationalList);
  const copy = INTERNATIONAL_COPY[locale];
  const list = LIST_COPY[locale];
  const home = HOME_COPY[locale];
  const base = internationalHome(locale);
  return (
    <section aria-labelledby="international-home-discovery" className="mt-10 space-y-8 border-t pt-8">
      <div>
        <h2 id="international-home-discovery" className="text-2xl font-semibold">{home.discovery}</h2>
        <p className="mt-2 text-sm text-slate-600">{list.intro}</p>
      </div>
      {sections.map(({ resource, status, items }) => (
        <section key={resource} aria-labelledby={`international-home-${resource}`} className="space-y-3">
          <h3 id={`international-home-${resource}`} className="text-lg font-semibold">{copy[resource]}</h3>
          {status === 'ready' ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {items.map((item) => (
                <li key={item.id} className="min-w-0 space-y-2 rounded-lg border p-4">
                  <h4 className="break-words font-semibold">
                    <Link href={`${base}/${resource}/${item.slug}`} className="hover:underline">{item.title}</Link>
                  </h4>
                  <p className="line-clamp-3 whitespace-pre-wrap break-words text-sm text-slate-600">{item.description}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg border p-4 text-sm text-slate-600">
              {status === 'empty' ? list.empty : home.unavailable}
            </p>
          )}
          <Link href={`${base}/${resource}`} aria-label={`${home.all}: ${copy[resource]}`}
            className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">{home.all}</Link>
        </section>
      ))}
    </section>
  );
}
