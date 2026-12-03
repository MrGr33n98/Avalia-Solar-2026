import type { Metadata } from 'next';
import { absoluteUrl, SITE } from '@/lib/site';

import ContactPageClient from './ContactPageClient';

export const metadata: Metadata = {
  title: 'Contato | Avalia Solar',
  description:
    'Fale com Felipe, com a equipe da Avalia Solar ou use nossos canais oficiais para suporte, parcerias, imprensa e dúvidas operacionais.',
  alternates: {
    canonical: absoluteUrl('/contact'),
  },
  openGraph: {
    title: 'Contato | Avalia Solar',
    description:
      'Fale com Felipe, com a equipe da Avalia Solar ou use nossos canais oficiais para suporte, parcerias e imprensa.',
    url: absoluteUrl('/contact'),
    images: [SITE.ogImagePath],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Contato | Avalia Solar',
    description:
      'Fale com Felipe, com a equipe da Avalia Solar ou use nossos canais oficiais para suporte, parcerias e imprensa.',
    images: [SITE.ogImagePath],
  },
};


export default function ContactPage() {
  return <ContactPageClient />;
}
