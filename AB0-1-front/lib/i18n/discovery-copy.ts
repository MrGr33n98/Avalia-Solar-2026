import type { Locale } from './navigation';

// Static UI copy is independent from database translation availability.
export const DISCOVERY_COPY = {
  "pt-BR": {
    "eyebrow": "Catálogo técnico",
    "title": "Descubra equipamentos solares",
    "description": "Compare especificações, eficiência, potência e datasheets de fabricantes.",
    "placeholder": "Marca, modelo ou potência",
    "searchLabel": "Buscar equipamentos solares",
    "clear": "Limpar busca",
    "search": "Buscar",
    "availableOne": "{count} equipamento disponível",
    "availableMany": "{count} equipamentos disponíveis",
    "selectedCategory": "Categoria selecionada",
    "technologies": "Tecnologias",
    "technologyFilters": "Filtros rápidos de tecnologia",
    "bifacial": "Bifacial",
    "countUnknown": "Contagem indisponível",
    "sponsored": "Patrocinado",
    "advertising": "Publicidade",
    "institutional": "Institucional",
    "campaignAction": "Ver campanha",
    "partialContent": "Alguns conteúdos podem estar no idioma original."
  },
  "en": {
    "eyebrow": "Technical catalog",
    "title": "Discover solar equipment",
    "description": "Compare specifications, efficiency, power and manufacturer datasheets.",
    "placeholder": "Brand, model or power",
    "searchLabel": "Search solar equipment",
    "clear": "Clear search",
    "search": "Search",
    "availableOne": "{count} available item",
    "availableMany": "{count} available items",
    "selectedCategory": "Selected category",
    "technologies": "Technologies",
    "technologyFilters": "Quick technology filters",
    "bifacial": "Bifacial",
    "countUnknown": "Count unavailable",
    "sponsored": "Sponsored",
    "advertising": "Advertising",
    "institutional": "Institutional",
    "campaignAction": "View campaign",
    "partialContent": "Some content may be in its original language."
  },
  "es": {
    "eyebrow": "Catálogo técnico",
    "title": "Descubre equipos solares",
    "description": "Compara especificaciones, eficiencia, potencia y fichas técnicas de fabricantes.",
    "placeholder": "Marca, modelo o potencia",
    "searchLabel": "Buscar equipos solares",
    "clear": "Limpiar búsqueda",
    "search": "Buscar",
    "availableOne": "{count} equipo disponible",
    "availableMany": "{count} equipos disponibles",
    "selectedCategory": "Categoría seleccionada",
    "technologies": "Tecnologías",
    "technologyFilters": "Filtros rápidos de tecnología",
    "bifacial": "Bifacial",
    "countUnknown": "Recuento no disponible",
    "sponsored": "Patrocinado",
    "advertising": "Publicidad",
    "institutional": "Institucional",
    "campaignAction": "Ver campaña",
    "partialContent": "Algunos contenidos pueden estar en el idioma original."
  },
  "pt-PT": {
    "eyebrow": "Catálogo técnico",
    "title": "Descubra equipamentos solares",
    "description": "Compare especificações, eficiência, potência e fichas técnicas de fabricantes.",
    "placeholder": "Marca, modelo ou potência",
    "searchLabel": "Pesquisar equipamentos solares",
    "clear": "Limpar pesquisa",
    "search": "Pesquisar",
    "availableOne": "{count} equipamento disponível",
    "availableMany": "{count} equipamentos disponíveis",
    "selectedCategory": "Categoria selecionada",
    "technologies": "Tecnologias",
    "technologyFilters": "Filtros rápidos de tecnologia",
    "bifacial": "Bifacial",
    "countUnknown": "Contagem indisponível",
    "sponsored": "Patrocinado",
    "advertising": "Publicidade",
    "institutional": "Institucional",
    "campaignAction": "Ver campanha",
    "partialContent": "Alguns conteúdos podem estar no idioma original."
  },
  "zh-CN": {
    "eyebrow": "技术目录",
    "title": "探索太阳能设备",
    "description": "比较技术规格、效率、功率和制造商数据表。",
    "placeholder": "品牌、型号或功率",
    "searchLabel": "搜索太阳能设备",
    "clear": "清除搜索",
    "search": "搜索",
    "availableOne": "{count} 件可用设备",
    "availableMany": "{count} 件可用设备",
    "selectedCategory": "所选分类",
    "technologies": "技术",
    "technologyFilters": "技术快捷筛选",
    "bifacial": "双面",
    "countUnknown": "数量暂无",
    "sponsored": "赞助",
    "advertising": "广告",
    "institutional": "品牌宣传",
    "campaignAction": "查看推广",
    "partialContent": "部分内容可能保留原文。"
  }
} satisfies Record<Locale, Record<"eyebrow" | "title" | "description" | "placeholder" | "searchLabel" | "clear" | "search" | "availableOne" | "availableMany" | "selectedCategory" | "technologies" | "technologyFilters" | "bifacial" | "countUnknown" | "sponsored" | "advertising" | "institutional" | "campaignAction" | "partialContent", string>>;

export function discoveryCopy(locale: Locale) { return DISCOVERY_COPY[locale] ?? DISCOVERY_COPY['pt-BR']; }

export function discoveryCount(locale: Locale, count: number) {
  const copy = discoveryCopy(locale);
  return (count === 1 ? copy.availableOne : copy.availableMany).replace('{count}', new Intl.NumberFormat(locale).format(count));
}
