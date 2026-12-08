import type { Metadata } from 'next';

import { SITE } from '@/lib/site';

import FoundingPartnerTermsClient from './FoundingPartnerTermsClient';

export const metadata: Metadata = {
  title: 'Founding Brand Partner Terms of Service | Avalia Solar',
  description:
    'Commercial terms, scope, non-refund policy, brand license, data ownership, and governing law for the Avalia Solar Founding Brand Partner program.',
  alternates: {
    canonical: '/terms/founding-partner',
  },
  openGraph: {
    title: 'Founding Brand Partner Terms of Service | Avalia Solar',
    description:
      'Commercial terms, scope, non-refund policy, brand license, data ownership, and governing law for the Avalia Solar Founding Brand Partner program.',
    url: '/terms/founding-partner',
    images: [SITE.ogImagePath],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Founding Brand Partner Terms of Service | Avalia Solar',
    description:
      'Commercial terms, scope, non-refund policy, brand license, data ownership, and governing law for the Avalia Solar Founding Brand Partner program.',
    images: [SITE.ogImagePath],
  },
};

export default function FoundingPartnerTermsPage() {
  return <FoundingPartnerTermsClient />;
}

