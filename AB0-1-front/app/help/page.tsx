import type { Metadata } from 'next';
import { absoluteUrl, SITE } from '@/lib/site';

import HelpPageClient from './HelpPageClient';

export const metadata: Metadata = {
  title: 'Central de ajuda | Avalia Solar',
  description:
    'Encontre respostas sobre cadastro, verificação, avaliação de empresas e como falar com a equipe da Avalia Solar.',
  alternates: {
    canonical: absoluteUrl('/help'),
  },
  openGraph: {
    title: 'Central de ajuda | Avalia Solar',
    description:
      'Encontre respostas sobre cadastro, verificação, avaliação de empresas e contato com a equipe.',
    url: absoluteUrl('/help'),
    images: [SITE.ogImagePath],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Central de ajuda | Avalia Solar',
    description:
      'Encontre respostas sobre cadastro, verificação, avaliação de empresas e contato com a equipe.',
    images: [SITE.ogImagePath],
  },
};


export default function HelpPage() {
  return <HelpPageClient />;
}
