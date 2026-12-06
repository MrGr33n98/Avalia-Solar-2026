import type { Metadata } from 'next';
import { SITE } from '@/lib/site';

import CareersPageClient from './CareersPageClient';

export const metadata: Metadata = {
  title: 'Carreiras | Avalia Solar',
  description:
    'Conheça a cultura da Avalia Solar e envie sua apresentação para oportunidades, parcerias e colaboração com o time.',
  alternates: {
    canonical: '/careers',
  },
  openGraph: {
    title: 'Carreiras | Avalia Solar',
    description:
      'Conheça a cultura da Avalia Solar e envie sua apresentação para oportunidades, parcerias e colaboração com o time.',
    url: '/careers',
    images: [SITE.ogImagePath],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Carreiras | Avalia Solar',
    description:
      'Conheça a cultura da Avalia Solar e envie sua apresentação para oportunidades, parcerias e colaboração com o time.',
    images: [SITE.ogImagePath],
  },
};


export default function CareersPage() {
  return <CareersPageClient />;
}
