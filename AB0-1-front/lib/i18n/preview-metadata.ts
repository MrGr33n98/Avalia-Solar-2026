import type { Metadata } from 'next';
import { absoluteUrl } from '@/lib/site-core';

export function internationalPreviewMetadata(title: string, description: string, originalPath: string): Metadata {
  // Intentionally never emit hreflang for incomplete pages.
  return {
    title: `${title} | Avalia Solar`,
    description: description.slice(0, 160),
    robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
    alternates: { canonical: absoluteUrl(originalPath) },
  };
}
