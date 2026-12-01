import type { Metadata } from 'next';
import { internationalPreviewMetadata } from '@/lib/i18n/preview-metadata';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { INTERNATIONAL_FAQ } from '@/lib/i18n/international-faq';
import { INTERNATIONAL_COPY } from '@/lib/i18n/international-copy';
import { internationalHome, parseInternationalPrefix } from '@/lib/i18n/routes';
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
        {(['companies', 'products', 'categories', 'blog'] as const).map((resource) => (
          <Link key={resource} href={`${internationalHome(locale)}/${resource}`} className="rounded-lg border p-4 text-sm font-semibold hover:bg-slate-50">
            {copy[resource]}
          </Link>
        ))}
      </div>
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
