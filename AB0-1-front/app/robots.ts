import type { MetadataRoute } from 'next';

import { SITE } from '@/lib/site';

// Keep a single robots source. Wildcard rules cover search crawlers without
// introducing agent-specific overrides of private paths. Training policy is
// unchanged; robots is not authorization for the remote MCP transport.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/seo-image'],
      disallow: [
        '/admin/',
        '/api/',
        '/dashboard/',
        '/company-dashboard/',
        '/review-dashboard/',
        '/favorites',
        '/profile',
        '/login',
        '/logout',
        '/register',
        '/signup',
        '/register-user',
        '/forgot-password',
        '/reset-password/',
        '/confirm-email/',
        '/search',
        '/compare',
        '/quote-wizard',
        '/select-company',
        '/chat',
        '/companies/*/review',
        '/companies/*/claim',
        '/companies/*/quote',
        '/categories/*/solutions',
        '/categories/*/compare',
        '/categories/*/matching',
        '/*?*category_ids=*',
        '/*?*project_types=*',
        '/*?*page=*',
        '/*?*sort=*',
        '/*?*min_rating=*',
        '/*?*verified=*',
        '/*?*featured=*',
        '/*?*q=*',
        '/*?*plan=*',
      ],
    },
    sitemap: [`${SITE.url}/sitemap-index.xml`],
  };
}
