import type { InternationalLocale, InternationalResource } from './routes';

export const HOME_RESOURCES = ['categories', 'companies', 'products', 'blog'] as const satisfies readonly InternationalResource[];
export const HOME_SECTION_LIMIT = 4;

export const HOME_COPY: Record<InternationalLocale, { discovery: string; unavailable: string; all: string }> = {
  en: { discovery: 'Discover reviewed content', unavailable: 'This section is temporarily unavailable. Try the directory again later.', all: 'Browse all available translations' },
  es: { discovery: 'Descubre contenido revisado', unavailable: 'Esta sección no está disponible temporalmente. Vuelve a consultar el directorio más tarde.', all: 'Ver todas las traducciones disponibles' },
  'pt-PT': { discovery: 'Descubra conteúdos revistos', unavailable: 'Esta secção está temporariamente indisponível. Volte a consultar o diretório mais tarde.', all: 'Ver todas as traduções disponíveis' },
  'zh-CN': { discovery: '探索已审核的内容', unavailable: '此栏目暂时不可用。请稍后再次访问目录。', all: '浏览所有可用翻译' },
};

type HomeItem = { id: number; slug: string; title: string; description: string };
type Section = { resource: InternationalResource; status: 'ready' | 'empty' | 'unavailable'; items: HomeItem[] };
type Loader = (locale: InternationalLocale, resource: InternationalResource, afterId: string) => Promise<{ items: HomeItem[] } | null>;

// The directory validates public, current, reviewed records. Never substitute original
// or unreviewed content here, and isolate transient failures by resource.
export async function loadHomeSections(locale: InternationalLocale, load: Loader): Promise<Section[]> {
  return Promise.all(HOME_RESOURCES.map(async (resource): Promise<Section> => {
    try {
      const page = await load(locale, resource, '0');
      if (!page) return { resource, status: 'unavailable', items: [] };
      const items = page.items.slice(0, HOME_SECTION_LIMIT);
      return { resource, status: items.length ? 'ready' : 'empty', items };
    } catch {
      return { resource, status: 'unavailable', items: [] };
    }
  }));
}
