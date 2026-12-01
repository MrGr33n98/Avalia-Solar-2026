import 'server-only';
import { buildApiUrl, getApiRequestHeaders } from '@/lib/api-config';
import { buildProductPath } from '@/lib/slug';
import { validInternationalSlug, type InternationalLocale, type InternationalResource } from '@/lib/i18n/routes';

type ListItem = { id: number; title: string; description: string; slug: string };
export async function getInternationalList(locale: InternationalLocale, resource: InternationalResource, afterId: string) {
  const url = new URL(buildApiUrl(`localized_pages/${locale}/${resource}`));
  url.searchParams.set('after_id', afterId);
  const response = await fetch(url, { headers: getApiRequestHeaders(), cache: 'no-store', signal: AbortSignal.timeout(6000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('International directory unavailable');
  const body = await response.json();
  if (body.locale !== locale || body.resource !== resource || !Array.isArray(body.items) || body.items.length > 25) {
    throw new Error('Invalid international directory response');
  }
  const items: ListItem[] = [];
  for (const record of body.items) {
    if (!record || !Number.isSafeInteger(record.id) || record.id <= 0 ||
        typeof record.original_name !== 'string' || typeof record.title !== 'string' ||
        typeof record.description !== 'string' || !record.title.trim() || !record.description.trim() ||
        record.title.length > 4000 || record.description.length > 4000) continue;
    const slug = resource === 'products' ? buildProductPath(record.id, record.original_name).split('/').pop() : record.slug;
    if (typeof slug !== 'string' || !validInternationalSlug(slug)) continue;
    items.push({ id: record.id, title: record.title, description: record.description, slug });
  }
  const cursor = body.next_after_id;
  const nextAfterId = Number.isSafeInteger(cursor) && cursor > Number(afterId) ? String(cursor) : null;
  return { items, nextAfterId };
}
