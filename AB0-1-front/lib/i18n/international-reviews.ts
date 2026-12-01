import type { InternationalLocale } from './routes';

export const REVIEW_COPY: Record<InternationalLocale, { title: string; translated: string; original: string; rating: string; note: string }> = {
  en: { title: 'Reviewed customer comments', translated: 'Reviewed translation', original: 'Show original comment', rating: 'Rating', note: 'Only selected comments with current reviewed translations are shown.' },
  es: { title: 'Comentarios de clientes revisados', translated: 'Traducción revisada', original: 'Mostrar comentario original', rating: 'Puntuación', note: 'Solo se muestran comentarios seleccionados con traducciones revisadas vigentes.' },
  'pt-PT': { title: 'Comentários de clientes revistos', translated: 'Tradução revista', original: 'Mostrar comentário original', rating: 'Classificação', note: 'São apresentados apenas comentários selecionados com traduções revistas atuais.' },
  'zh-CN': { title: '已审核的客户评论', translated: '已审核译文', original: '查看原始评论', rating: '评分', note: '仅显示具有有效已审核译文的部分评论。' },
};

type ReviewPreview = { id: number; rating: number; original: string; translated: string };
function plain(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 4000 && !/[<>]/.test(value);
}

export function readReviewPreviews(value: unknown): ReviewPreview[] {
  if (!Array.isArray(value)) return [];
  const rows: ReviewPreview[] = [];
  const seen = new Set<number>();
  for (const item of value.slice(0, 10)) {
    if (!item || typeof item !== 'object') continue;
    const { id, rating, original, translated } = item;
    if (!Number.isSafeInteger(id) || id <= 0 || seen.has(id) ||
        !Number.isInteger(rating) || rating < 1 || rating > 5 ||
        !plain(original) || !plain(translated)) continue;
    seen.add(id);
    rows.push({ id, rating, original, translated });
  }
  return rows;
}
