import type { Metadata } from 'next';
import { SITE } from '@/lib/site';

import PressPageClient from './PressPageClient';

export const metadata: Metadata = {
  title: 'Sala de imprensa | Avalia Solar',
  description:
    'Acesse informações institucionais, pontos de contato editorial e o posicionamento da Avalia Solar para imprensa e parceiros.',
  alternates: {
    canonical: '/press',
  },
  openGraph: {
    title: 'Sala de imprensa | Avalia Solar',
    description:
      'Acesse informações institucionais, pontos de contato editorial e o posicionamento da Avalia Solar para imprensa e parceiros.',
    url: '/press',
    images: [SITE.ogImagePath],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Sala de imprensa | Avalia Solar',
    description:
      'Acesse informações institucionais, pontos de contato editorial e o posicionamento da Avalia Solar para imprensa e parceiros.',
    images: [SITE.ogImagePath],
  },
};


export default function PressPage() {
  return <PressPageClient />;
}
