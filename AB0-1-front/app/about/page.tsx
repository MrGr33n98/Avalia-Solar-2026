import type { Metadata } from 'next';
import { absoluteUrl, SITE } from '@/lib/site';

import AboutPageClient from './AboutPageClient';

export const metadata: Metadata = {
  title: 'Sobre a Avalia Solar',
  description:
    'Somos uma camada de confiança para energia solar: verificamos empresas, organizamos a demanda e conectamos clientes à operação certa.',
  alternates: {
    canonical: absoluteUrl('/about'),
  },
  openGraph: {
    title: 'Sobre a Avalia Solar',
    description:
      'A Avalia Solar é a trust layer da energia solar: verificamos empresas, filtramos ruído e conectamos clientes à operação certa.',
    url: absoluteUrl('/about'),
    images: [SITE.ogImagePath],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Sobre a Avalia Solar',
    description:
      'A Avalia Solar é a trust layer da energia solar: verificamos empresas, filtramos ruído e conectamos clientes à operação certa.',
    images: [SITE.ogImagePath],
  },
};


export default function AboutPage() {
  return <AboutPageClient />;
}
