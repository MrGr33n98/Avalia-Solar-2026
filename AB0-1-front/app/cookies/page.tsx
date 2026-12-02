import type { Metadata } from 'next';

import { SITE } from '@/lib/site';

import CookiesPageClient from './CookiesPageClient';

export const metadata: Metadata = {
  title: 'Cookies | Avalia Solar',
  description:
    'Saiba como a Avalia Solar usa cookies e tecnologias semelhantes para analytics, segurança e melhoria da experiência.',
  alternates: {
    canonical: '/cookies',
  },
  openGraph: {
    title: 'Cookies | Avalia Solar',
    description:
      'Saiba como a Avalia Solar usa cookies e tecnologias semelhantes para analytics, segurança e melhoria da experiência.',
    url: '/cookies',
    images: [SITE.ogImagePath],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Cookies | Avalia Solar',
    description:
      'Saiba como a Avalia Solar usa cookies e tecnologias semelhantes para analytics, segurança e melhoria da experiência.',
    images: [SITE.ogImagePath],
  },
};


export default function CookiesPage() {
  return <CookiesPageClient />;
}
