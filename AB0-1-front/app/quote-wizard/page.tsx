import type { Metadata } from 'next';
import { SITE, absoluteUrl } from '@/lib/site';

import QuoteWizardPageClient from './QuoteWizardPageClient';

export const metadata: Metadata = {
  title: 'Diagnóstico Solar | Avalia Solar',
  description:
    'Fluxo utilitario para iniciar um diagnostico solar no Avalia Solar. Esta pagina existe para preservar links antigos e nao deve ser indexada.',
  alternates: { canonical: absoluteUrl('/quote-wizard') },
  robots: {
    index: false,
    follow: true,
    googleBot: {
      index: false,
      follow: true,
    },
  },
  openGraph: {
    title: 'Diagnóstico Solar | Avalia Solar',
    description: SITE.description,
    url: absoluteUrl('/quote-wizard'),
    images: [SITE.ogImagePath],
  },
};


export default function QuoteWizardPage() {
  return <QuoteWizardPageClient />;
}
