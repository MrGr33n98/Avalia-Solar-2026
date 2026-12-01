import type { Metadata } from 'next';
import { internationalPreviewMetadata } from '@/lib/i18n/preview-metadata';
import Link from 'next/link';
import { Suspense } from 'react';
import HomeHeroBanner from '@/components/home/HomeHeroBanner';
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
    <main lang={locale} className="mx-auto w-full max-w-[1330px] px-4 py-4 md:px-6 md:py-6">
      {/* Only the institutional creative is eligible until campaign translations are reviewed. */}
      <HomeHeroBanner headline={copy.title} subheadline={copy.intro}
        ctaText={copy.companies} ctaHref={`${internationalHome(locale)}/companies`} />
      <p className="mt-3 text-sm leading-relaxed text-slate-600">{copy.preview}</p>
      <nav aria-label={copy.home} className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
        {HOME_RESOURCES.map((resource) => (
          <Link key={resource} href={`${internationalHome(locale)}/${resource}`} className="flex min-h-11 items-center rounded-lg border px-3 py-2 text-sm font-semibold hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600">
            {copy[resource]}
          </Link>
        ))}
      </nav>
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
      <nav className="mt-8 flex flex-wrap gap-4" aria-label={LOCALE_LABELS[locale]}>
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
