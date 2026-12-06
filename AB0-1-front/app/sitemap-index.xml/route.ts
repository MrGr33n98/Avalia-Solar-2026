import {
  serializeSitemapIndex,
} from '@/lib/seo/sitemap-builders';

export const revalidate = 3600;

export async function GET() {
  try {
    return new Response(await serializeSitemapIndex(), {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      },
    });
  } catch (error) {
    console.error('[SitemapIndexRoute] Failed to build sitemap index:', error);
    return new Response('Service Unavailable', {
      status: 503,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'Retry-After': '300',
      },
    });
  }
}
