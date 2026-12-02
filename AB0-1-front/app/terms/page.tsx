import type { Metadata } from 'next';

import { SITE } from '@/lib/site';

import TermsPageClient from './TermsPageClient';

export const metadata: Metadata = {
  title: 'Termos de uso | Avalia Solar',
  description:
    'Leia os termos de uso da Avalia Solar para entender responsabilidades, limitações e regras de uso da plataforma.',
  alternates: {
    canonical: '/terms',
  },
  openGraph: {
    title: 'Termos de uso | Avalia Solar',
    description:
      'Leia os termos de uso da Avalia Solar para entender responsabilidades, limitações e regras de uso da plataforma.',
    url: '/terms',
    images: [SITE.ogImagePath],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Termos de uso | Avalia Solar',
    description:
      'Leia os termos de uso da Avalia Solar para entender responsabilidades, limitações e regras de uso da plataforma.',
    images: [SITE.ogImagePath],
  },
};


export default function TermsPage() {
  return <TermsPageClient />;
}
