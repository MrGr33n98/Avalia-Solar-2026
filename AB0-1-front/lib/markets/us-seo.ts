import { parseUsOrigin } from './domain-registry';
import type { Metadata } from 'next';
import { usBrand } from './us-brand';

// Different market catalogs are not translations of one another. Never emit
// hreflang until a real, reciprocal, equivalent published page exists.
export function usPreviewMetadata(origin: string | undefined, onUsDomain: boolean, pwa: boolean): Metadata {
  const base = onUsDomain ? parseUsOrigin(origin) : null;
  const brand = usBrand();
  const title = 'United States Solar Directory | ' + brand.name;
  const description = 'Discover published solar businesses with a documented presence in the United States.';
  return {
    title, description, applicationName: brand.name, keywords: ['solar energy', 'United States', 'solar companies'],
    robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
    manifest: base && pwa ? '/us-market-manifest.webmanifest' : null,
    alternates: base ? { canonical: base + '/' } : {},
    openGraph: { type: 'website', locale: 'en_US', siteName: brand.name, title, description,
      ...(base ? { url: base + '/' } : {}) },
    twitter: { card: 'summary', title, description },
    ...(base ? { metadataBase: new URL(base) } : {}),
  };
}
