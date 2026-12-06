import type { Metadata } from 'next';
import { absoluteUrl, SITE } from '@/lib/site';

import ContactPageClient from './ContactPageClient';

export const metadata: Metadata = {
  title: 'Fale Conosco — Suporte, Parcerias e Imprensa',
  description:
    'Entre em contato com nossa equipe pelos canais oficiais para suporte técnico, parcerias comerciais, imprensa e dúvidas operacionais.',
  alternates: {
    canonical: absoluteUrl('/contact'),
  },
  openGraph: {
    title: 'Fale Conosco — Suporte, Parcerias e Imprensa',
    description:
      'Entre em contato com nossa equipe pelos canais oficiais para suporte, parcerias comerciais e imprensa.',
    url: absoluteUrl('/contact'),
    images: [SITE.ogImagePath],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Fale Conosco — Suporte, Parcerias e Imprensa',
    description:
      'Entre em contato com nossa equipe pelos canais oficiais para suporte, parcerias comerciais e imprensa.',
    images: [SITE.ogImagePath],
  },
};


export default function ContactPage() {
  return <ContactPageClient />;
}
