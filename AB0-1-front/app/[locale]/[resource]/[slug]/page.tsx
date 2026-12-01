import type { Metadata } from 'next';
import { internationalPreviewMetadata } from '@/lib/i18n/preview-metadata';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { INTERNATIONAL_COPY } from '@/lib/i18n/international-copy';
import { internationalHome, parseInternationalPrefix, parseInternationalResource } from '@/lib/i18n/routes';
import RegisterPageLocales from '@/components/i18n/RegisterPageLocales';
import { LOCALE_LABELS } from '@/lib/i18n/navigation';
import { localizedCatalogPath } from '@/lib/i18n/seo';
import { SECTION_COPY } from '@/lib/i18n/public-sections';
import { ArticleHtmlRenderer } from '@/components/blog/ArticleHtmlRenderer';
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
  return internationalPreviewMetadata(page.title, page.description, page.originalPath);
}

export default async function InternationalDetailPage({ params }: Props) {
  const { locale, resource, page } = await load(params);
  const copy = INTERNATIONAL_COPY[locale];
  const sections = SECTION_COPY[locale];
  return (
    <main lang={locale} className="mx-auto max-w-4xl px-4 py-10 md:px-8">
      <RegisterPageLocales locales={page.availableLocales} />
      <Link href={internationalHome(locale)} className="text-sm underline">{copy.home}</Link>
      <Link href={`${internationalHome(locale)}/${resource}`} className="ml-4 text-sm underline">{sections.directory}</Link>
      <h1 className="mt-5 text-3xl font-semibold tracking-tight">{page.title}</h1>
      <p className="mt-3 text-sm font-medium text-slate-600">{copy.summary}</p>
      <p className="mt-4 whitespace-pre-wrap break-words leading-relaxed">{page.description}</p>
      {resource === 'blog' && page.articleBody && (
        <ArticleHtmlRenderer content={page.articleBody} articleSlug={params.slug} className="mt-8" />
      )}
      {page.services.length > 0 && (
        <section className="mt-8 space-y-3">
          <h2 className="text-xl font-semibold">{sections.services}</h2>
          {page.services.map((service) => (
            <article key={service.id} className="rounded-lg border p-4">
              <h3 className="font-semibold">{service.name}</h3>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm">{service.description}</p>
            </article>
          ))}
        </section>
      )}
      {page.faqs.length > 0 && (
        <section className="mt-8 space-y-3">
          <h2 className="text-xl font-semibold">{sections.faq}</h2>
          {page.faqs.map((faq) => (
            <details key={faq.id} className="rounded-lg border p-4">
              <summary className="cursor-pointer font-semibold">{faq.question}</summary>
              <p className="mt-3 whitespace-pre-wrap break-words text-sm">{faq.answer}</p>
            </details>
          ))}
        </section>
      )}
      {page.availableLocales.length > 0 && (
        <nav aria-label={sections.languages} className="mt-8 flex flex-wrap gap-3">
          {page.availableLocales.map((item) => (
            <Link key={item} href={localizedCatalogPath(page.originalPath, item)} lang={item}
              aria-current={item === locale ? 'page' : undefined} className="text-sm underline">
              {LOCALE_LABELS[item]}
            </Link>
          ))}
        </nav>
      )}
      <p className="mt-6 text-sm text-slate-600">{resource === 'blog' && !page.articleBody ? copy.articlePreview : copy.preview}</p>
      <Link href={page.originalPath} className="mt-5 inline-flex rounded-lg border px-4 py-3 text-sm font-semibold">
        {copy.original}
      </Link>
    </main>
  );
}
