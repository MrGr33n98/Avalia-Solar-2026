import type { Metadata } from 'next';

import { SITE } from '@/lib/site';

import PrivacyPageClient from './PrivacyPageClient';

export const metadata: Metadata = {
  title: 'Privacidade | Avalia Solar',
  description:
    'Entenda como a Avalia Solar coleta, usa e protege dados pessoais e quais são os canais oficiais para solicitações de privacidade.',
  alternates: {
    canonical: '/privacy',
  },
  openGraph: {
    title: 'Privacidade | Avalia Solar',
    description:
      'Entenda como a Avalia Solar coleta, usa e protege dados pessoais e quais são os canais oficiais para solicitações de privacidade.',
    url: '/privacy',
    images: [SITE.ogImagePath],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Privacidade | Avalia Solar',
    description:
      'Entenda como a Avalia Solar coleta, usa e protege dados pessoais e quais são os canais oficiais para solicitações de privacidade.',
    images: [SITE.ogImagePath],
  },
};


export default function PrivacyPage() {
  return <PrivacyPageClient />;
}
