import type { Locale } from './navigation';

export type CategoryNavigationId = 'companies' | 'about' | 'faq' | 'solutions' | 'compare' | 'project';

type Copy = { navigation: string; labels: Record<CategoryNavigationId, readonly [string, string]> };

// [compact visible label, full accessible/desktop label]
export const CATEGORY_NAVIGATION_COPY: Record<Locale, Copy> = {
  'pt-BR': {
    navigation: 'Navegação da categoria',
    labels: {
      companies: ['Empresas', 'Empresas'],
      about: ['Sobre', 'Sobre a categoria'],
      faq: ['FAQ', 'Dúvidas frequentes'],
      solutions: ['Soluções', 'Tipos de soluções'],
      compare: ['Comparar', 'Comparar soluções'],
      project: ['Projeto', 'Empresas para seu projeto'],
    },
  },
  en: {
    navigation: 'Category navigation',
    labels: {
      companies: ['Companies', 'Companies'],
      about: ['About', 'About the category'],
      faq: ['FAQ', 'Frequently asked questions'],
      solutions: ['Solutions', 'Types of solutions'],
      compare: ['Compare', 'Compare solutions'],
      project: ['Project', 'Companies for your project'],
    },
  },
  es: {
    navigation: 'Navegación de la categoría',
    labels: {
      companies: ['Empresas', 'Empresas'],
      about: ['Acerca de', 'Acerca de la categoría'],
      faq: ['FAQ', 'Preguntas frecuentes'],
      solutions: ['Soluciones', 'Tipos de soluciones'],
      compare: ['Comparar', 'Comparar soluciones'],
      project: ['Proyecto', 'Empresas para tu proyecto'],
    },
  },
  'pt-PT': {
    navigation: 'Navegação da categoria',
    labels: {
      companies: ['Empresas', 'Empresas'],
      about: ['Sobre', 'Sobre a categoria'],
      faq: ['FAQ', 'Perguntas frequentes'],
      solutions: ['Soluções', 'Tipos de soluções'],
      compare: ['Comparar', 'Comparar soluções'],
      project: ['Projeto', 'Empresas para o seu projeto'],
    },
  },
  'zh-CN': {
    navigation: '类别导航',
    labels: {
      companies: ['企业', '企业'],
      about: ['关于', '关于此类别'],
      faq: ['常见问题', '常见问题'],
      solutions: ['方案', '解决方案类型'],
      compare: ['比较', '比较解决方案'],
      project: ['项目', '适合您项目的企业'],
    },
  },
};
