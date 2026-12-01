import type { Locale } from './navigation';

export const PREVIEW_FIELDS = {
  products: ['short_description', 'description'],
  companies: ['description'],
  categories: ['name', 'short_description', 'description'],
  articles: ['title', 'excerpt'],
} as const;

export type PreviewResource = keyof typeof PREVIEW_FIELDS;

export function readPreviewFields(
  payload: unknown, resource: PreviewResource, id: number, locale: Locale
): Record<string, string> {
  if (!payload || typeof payload !== 'object') return {};
  const value = payload as Record<string, unknown>;
  if (value.resource !== resource || value.id !== id || value.locale !== locale ||
      value.source_locale !== 'pt-BR' || !value.fields || typeof value.fields !== 'object') return {};
  const fields = value.fields as Record<string, unknown>;
  const safe: Record<string, string> = {};
  for (const field of PREVIEW_FIELDS[resource]) {
    const text = fields[field];
    if (typeof text === 'string' && text.trim() && text.length <= 4000 && !/[<>]/.test(text)) {
      safe[field] = text;
    }
  }
  return safe;
}

export const PREVIEW_MESSAGES = {
  'pt-BR': { title: 'Tradução revisada', missing: 'Tradução indisponível. Consulte o conteúdo original.', loading: 'Carregando tradução…', partial: 'Prévia de conteúdo traduzido. O restante da página permanece no original.', description: 'Descrição', short_description: 'Resumo', name: 'Categoria', excerpt: 'Resumo', articleTitle: 'Título' },
  en: { title: 'Reviewed translation', missing: 'Translation unavailable. See the original content.', loading: 'Loading translation…', partial: 'Translated content preview. The rest of this page remains in the original language.', description: 'Description', short_description: 'Summary', name: 'Category', excerpt: 'Summary', articleTitle: 'Title' },
  es: { title: 'Traducción revisada', missing: 'Traducción no disponible. Consulta el contenido original.', loading: 'Cargando traducción…', partial: 'Vista previa del contenido traducido. El resto de la página permanece en el idioma original.', description: 'Descripción', short_description: 'Resumen', name: 'Categoría', excerpt: 'Resumen', articleTitle: 'Título' },
  'pt-PT': { title: 'Tradução revista', missing: 'Tradução indisponível. Consulte o conteúdo original.', loading: 'A carregar tradução…', partial: 'Pré-visualização do conteúdo traduzido. O resto da página permanece no idioma original.', description: 'Descrição', short_description: 'Resumo', name: 'Categoria', excerpt: 'Resumo', articleTitle: 'Título' },
  'zh-CN': { title: '已审核的翻译', missing: '暂无翻译，请参阅原文。', loading: '正在加载翻译…', partial: '翻译内容预览。页面其余部分保留原文。', description: '描述', short_description: '摘要', name: '分类', excerpt: '摘要', articleTitle: '标题' },
} satisfies Record<Locale, Record<string, string>>;
