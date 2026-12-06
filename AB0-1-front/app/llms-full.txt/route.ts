import { buildLlmsFullTxt, fetchAeoSummary } from '@/lib/seo/llms-builder';

export const revalidate = 86400;

export async function GET() {
  const summary = await fetchAeoSummary();
  return new Response(buildLlmsFullTxt(summary), {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400',
    },
  });
}
