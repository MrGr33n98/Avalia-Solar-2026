import type { InternationalLocale } from './routes';

const en = {
  title: 'Compare solar energy solutions in Brazil',
  intro: 'Discover companies, solar equipment and energy storage solutions. Compare information and reviews before choosing a provider.',
  companies: 'Explore companies', products: 'Explore products', categories: 'Explore categories', blog: 'Read articles',
  preview: 'International preview. Some sections and links are currently available in Brazilian Portuguese only.',
  original: 'View the original page in Portuguese', home: 'International home', summary: 'Reviewed translation',
  articlePreview: 'Article summary only. Read the full article on the original page.',
};
export const INTERNATIONAL_COPY: Record<InternationalLocale, typeof en> = {
  en,
  es: {
    title: 'Compara soluciones de energía solar en Brasil',
    intro: 'Descubre empresas, equipos solares y soluciones de almacenamiento de energía. Compara información y reseñas antes de elegir un proveedor.',
    companies: 'Explorar empresas', products: 'Explorar productos', categories: 'Explorar categorías', blog: 'Leer artículos',
    preview: 'Vista previa internacional. Algunas secciones y enlaces solo están disponibles en portugués de Brasil.',
    original: 'Ver la página original en portugués', home: 'Inicio internacional', summary: 'Traducción revisada',
    articlePreview: 'Solo resumen del artículo. Lee el artículo completo en la página original.',
  },
  'pt-PT': {
    title: 'Compare soluções de energia solar no Brasil',
    intro: 'Descubra empresas, equipamentos solares e soluções de armazenamento de energia. Compare informações e avaliações antes de escolher um fornecedor.',
    companies: 'Explorar empresas', products: 'Explorar produtos', categories: 'Explorar categorias', blog: 'Ler artigos',
    preview: 'Pré-visualização internacional. Algumas secções e ligações estão disponíveis apenas em português do Brasil.',
    original: 'Ver a página original em português', home: 'Página inicial internacional', summary: 'Tradução revista',
    articlePreview: 'Apenas o resumo do artigo. Leia o artigo completo na página original.',
  },
  'zh-CN': {
    title: '比较巴西的太阳能解决方案',
    intro: '了解太阳能企业、设备和储能解决方案。在选择供应商前比较信息和评价。',
    companies: '浏览企业', products: '浏览产品', categories: '浏览分类', blog: '阅读文章',
    preview: '国际版预览。部分内容和链接目前仅提供巴西葡萄牙语版本。',
    original: '查看葡萄牙语原文', home: '国际版首页', summary: '已审核的翻译',
    articlePreview: '仅提供文章摘要。请在原始页面阅读完整文章。',
  },
};
