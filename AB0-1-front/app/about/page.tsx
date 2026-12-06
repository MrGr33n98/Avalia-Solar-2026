import type { Metadata } from 'next';
import { absoluteUrl, SITE } from '@/lib/site';

import AboutPageClient from './AboutPageClient';

export const metadata: Metadata = {
  title: 'Quem Somos — Plataforma Independente de Energia Solar',
  description:
    'Conheça nossa missão, metodologia de verificação de empresas e como conectamos consumidores a integradores de energia solar em todo o Brasil.',
  alternates: {
    canonical: absoluteUrl('/about'),
  },
  openGraph: {
    title: 'Quem Somos — Plataforma Independente de Energia Solar',
    description:
      'Conheça nossa missão, metodologia de verificação de empresas e como conectamos consumidores a integradores de energia solar.',
    url: absoluteUrl('/about'),
    images: [SITE.ogImagePath],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Quem Somos — Plataforma Independente de Energia Solar',
    description:
      'Conheça nossa missão, metodologia de verificação de empresas e como conectamos consumidores a integradores de energia solar.',
    images: [SITE.ogImagePath],
  },
};


export default function AboutPage() {
  return <AboutPageClient />;
}
