import {
  getSitemapEntriesBySection,
  serializeSitemapUrlset,
  SITEMAP_SECTIONS,
  type SitemapSection,
} from '@/lib/seo/sitemap-builders';

export const revalidate = 3600;

// Última versão válida de cada seção neste processo. Se a API falhar ou demorar, servimos
// essa cópia (marcada como stale) em vez de 503, para o robô não receber erro.
const lastGoodXml = new Map<SitemapSection, string>();

const isSitemapSection = (section: string): section is SitemapSection =>
  SITEMAP_SECTIONS.includes(section as SitemapSection);

export async function GET(
  _request: Request,
  { params }: { params: { section: string } }
) {
  if (!isSitemapSection(params.section)) {
    return new Response('Not found', { status: 404 });
  }

  try {
    const entries = await getSitemapEntriesBySection(params.section);
    const xml = serializeSitemapUrlset(entries);
    lastGoodXml.set(params.section, xml);

    return new Response(xml, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      },
    });
  } catch (error) {
    console.error(`[SitemapRoute] Failed to build section=${params.section}:`, error);
    const stale = lastGoodXml.get(params.section);
    if (stale) {
      return new Response(stale, {
        status: 200,
        headers: {
          'Content-Type': 'application/xml; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
          'X-Sitemap-Stale': '1',
        },
      });
    }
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
