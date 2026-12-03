import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Home from '@/app/page';
import { internationalPreviewMetadata } from '@/lib/i18n/preview-metadata';
import { INTERNATIONAL_COPY } from '@/lib/i18n/international-copy';
import { parseInternationalPrefix } from '@/lib/i18n/routes';

export const dynamic = 'force-dynamic';
type Props = { params: { locale: string } };

function resolveLocale(params: Props['params']) {
  const locale = parseInternationalPrefix(params.locale);
  if (!locale || process.env.I18N_PUBLIC_ROUTES_PREVIEW_ENABLED !== 'true') notFound();
  return locale;
}

export function generateMetadata({ params }: Props): Metadata {
  const locale = resolveLocale(params);
  const copy = INTERNATIONAL_COPY[locale];
  return internationalPreviewMetadata(copy.title, copy.intro, '/');
}

export default function InternationalHomePage({ params }: Props) {
  const locale = resolveLocale(params);
  return <div lang={locale}><Home /></div>;
}
