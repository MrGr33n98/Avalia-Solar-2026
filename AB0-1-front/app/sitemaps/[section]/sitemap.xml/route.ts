import {
  getSitemapEntriesForRoute,
  serializeSitemapUrlset,
} from '@/lib/seo/sitemap-builders';

export const revalidate = 3600;

export async function GET(
  _request: Request,
  { params }: { params: { section: string } }
) {
  try {
    const entries = await getSitemapEntriesForRoute(params.section);
    if (!entries) {
      return new Response('Not found', { status: 404 });
    }

    return new Response(serializeSitemapUrlset(entries), {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      },
    });
  } catch (error) {
    console.error(`[SitemapRoute] Failed to build section=${params.section}:`, error);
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
