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
import { PROFILE_COPY } from '@/lib/i18n/international-company-profile';
import { REVIEW_COPY } from '@/lib/i18n/international-reviews';
import { TECHNICAL_COPY, technicalLabel, technicalValue, technicalSectionTitle } from '@/lib/i18n/international-technical-catalog';
import { buildProductPath } from '@/lib/slug';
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
  const profile = page.companyProfile;
  const profileCopy = PROFILE_COPY[locale];
  const reviewCopy = REVIEW_COPY[locale];
  const technicalCopy = TECHNICAL_COPY[locale];
  const number = new Intl.NumberFormat(locale);
  const rating = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  return (
    <main lang={locale} className="mx-auto max-w-4xl px-4 py-10 md:px-8">
      <RegisterPageLocales locales={page.availableLocales} />
      <Link href={internationalHome(locale)} className="text-sm underline">{copy.home}</Link>
      <Link href={`${internationalHome(locale)}/${resource}`} className="ml-4 text-sm underline">{sections.directory}</Link>
      <h1 className="mt-5 text-3xl font-semibold tracking-tight">{page.title}</h1>
      {profile && (
        <section aria-labelledby="international-company-reputation" className="mt-4 rounded-xl border border-slate-200 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="international-company-reputation" className="font-semibold">{profileCopy.reputation}</h2>
            {profile.verified && <span className="rounded-full border border-emerald-200 px-2 py-1 text-xs font-semibold text-emerald-800">{profileCopy.verified}</span>}
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-slate-600">{profileCopy.rating}</dt>
              <dd className="font-semibold tabular-nums">{profile.rating !== null ? `${rating.format(profile.rating)}/5` : profileCopy.unavailable}</dd>
            </div>
            {profile.ratingCount !== null && (
              <div>
                <dt className="text-xs text-slate-600">{profileCopy.reviews}</dt>
                <dd className="font-semibold tabular-nums">{number.format(profile.ratingCount)}</dd>
              </div>
            )}
            {(profile.city || profile.state) && (
              <div className="min-w-0">
                <dt className="text-xs text-slate-600">{profileCopy.location}</dt>
                <dd className="break-words font-semibold">{[profile.city, profile.state].filter(Boolean).join(', ')}</dd>
              </div>
            )}
          </dl>
        </section>
      )}
      <p className="mt-3 text-sm font-medium text-slate-600">{copy.summary}</p>
      <p className="mt-4 whitespace-pre-wrap break-words leading-relaxed">{page.description}</p>
      {resource === 'blog' && page.articleBody && (
        <ArticleHtmlRenderer content={page.articleBody} articleSlug={params.slug} className="mt-8" />
      )}
      {page.specifications.length > 0 && (
        <section aria-labelledby="international-specifications-title" className="mt-8 space-y-3">
          <h2 id="international-specifications-title" className="text-xl font-semibold">{technicalSectionTitle(locale)}</h2>
          <p className="text-sm text-slate-600">{technicalCopy.specsNote}</p>
          <dl className="divide-y rounded-xl border">
            {page.specifications.map((spec) => (
              <div key={spec.key} className="grid grid-cols-2 gap-3 px-4 py-3 text-sm">
                <dt className="min-w-0 break-words text-slate-600">{technicalLabel(locale, spec.label)}</dt>
                <dd className="min-w-0 break-words font-semibold tabular-nums">{technicalValue(locale, spec)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {page.catalogProducts.length > 0 && (
        <section aria-labelledby="international-company-catalog-title" className="mt-8 space-y-3">
          <h2 id="international-company-catalog-title" className="text-xl font-semibold">{technicalCopy.catalog}</h2>
          <p className="text-sm text-slate-600">{technicalCopy.note}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {page.catalogProducts.map((product) => (
              <article key={product.id} className="min-w-0 rounded-lg border p-4">
                <h3 className="break-words font-semibold">
                  <Link className="underline underline-offset-4" href={localizedCatalogPath(buildProductPath(product.id, product.name), locale)}>{product.name}</Link>
                </h3>
                <p className="mt-2 line-clamp-4 whitespace-pre-wrap break-words text-sm">{product.description}</p>
              </article>
            ))}
          </div>
        </section>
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
      {page.reviews.length > 0 && (
        <section aria-labelledby="international-reviews-title" className="mt-8 space-y-3">
          <h2 id="international-reviews-title" className="text-xl font-semibold">{reviewCopy.title}</h2>
          <p className="text-sm text-slate-600">{reviewCopy.note}</p>
          {page.reviews.map((review) => (
            <article key={review.id} className="space-y-3 rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600">{reviewCopy.translated}</span>
                <span className="text-sm font-semibold tabular-nums">{reviewCopy.rating}: {number.format(review.rating)}/5</span>
              </div>
              <p className="whitespace-pre-wrap break-words text-sm">{review.translated}</p>
              <details>
                <summary className="cursor-pointer text-sm font-semibold underline underline-offset-4">{reviewCopy.original}</summary>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm" lang="">{review.original}</p>
              </details>
            </article>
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
