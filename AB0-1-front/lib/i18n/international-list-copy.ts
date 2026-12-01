import type { InternationalLocale } from './routes';

export const LIST_COPY: Record<InternationalLocale, { intro: string; empty: string; next: string; first: string; details: string }> = {
  en: { intro: 'Browse the available reviewed translations. This is not the complete catalog.', empty: 'No current reviewed translations on this page.', next: 'Next page', first: 'First page', details: 'View details' },
  es: { intro: 'Explora las traducciones revisadas disponibles. Este no es el catálogo completo.', empty: 'No hay traducciones revisadas vigentes en esta página.', next: 'Página siguiente', first: 'Primera página', details: 'Ver detalles' },
  'pt-PT': { intro: 'Explore as traduções revistas disponíveis. Este não é o catálogo completo.', empty: 'Não existem traduções revistas atuais nesta página.', next: 'Página seguinte', first: 'Primeira página', details: 'Ver detalhes' },
  'zh-CN': { intro: '浏览可用的已审核翻译。此处并非完整目录。', empty: '此页暂无有效的已审核翻译。', next: '下一页', first: '第一页', details: '查看详情' },
};
