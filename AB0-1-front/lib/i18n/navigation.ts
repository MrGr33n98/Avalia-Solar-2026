export const LOCALES = ['pt-BR', 'en', 'es', 'pt-PT', 'zh-CN'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'pt-BR';
export const LOCALE_STORAGE_KEY = 'avalia.locale';

export const LOCALE_LABELS: Record<Locale, string> = {
  'pt-BR': 'Português (Brasil)',
  en: 'English',
  es: 'Español',
  'pt-PT': 'Português (Portugal)',
  'zh-CN': '简体中文',
};

export const LOCALE_SHORT_LABELS: Record<Locale, string> = {
  'pt-BR': 'BR', en: 'EN', es: 'ES', 'pt-PT': 'PT', 'zh-CN': '中文',
};

export function resolveLocale(value: unknown): Locale {
  return LOCALES.find((locale) => locale === value) ?? DEFAULT_LOCALE;
}

// Accept browser language variants only for the initial preference, not API inputs.
export function browserLocale(languages: readonly string[]): Locale {
  for (const language of languages) {
    const value = language.toLowerCase();
    if (value === 'pt-pt') return 'pt-PT';
    if (value === 'pt' || value.startsWith('pt-')) return 'pt-BR';
    if (value === 'en' || value.startsWith('en-')) return 'en';
    if (value === 'es' || value.startsWith('es-')) return 'es';
    if (['zh', 'zh-cn', 'zh-sg', 'zh-hans', 'zh-hans-cn', 'zh-hans-sg'].includes(value)) return 'zh-CN';
  }
  return DEFAULT_LOCALE;
}

const ptBR = {
  language: 'Idioma',
  home: 'Início',
  homeLabel: 'Ir para a página inicial',
  companies: 'Empresas',
  companiesLabel: 'Explorar empresas de energia solar',
  products: 'Produtos',
  productsLabel: 'Explorar produtos de energia solar',
  explore: 'Explorar',
  exploreLabel: 'Explorar empresas, produtos e avaliações',
  categories: 'Categorias',
  howItWorks: 'Como funciona',
  content: 'Conteúdo',
  search: 'Buscar',
  searchPlaceholder: 'Buscar empresas, produtos...',
  mobileSearch: 'Buscar empresas, soluções...',
  searchLabel: 'Buscar empresas, produtos e categorias',
  signIn: 'Entrar',
  signInLabel: 'Fazer login ou acessar conta',
  forCompanies: 'Para empresas',
  mainNavigation: 'Navegação principal',
  messages: 'Mensagens',
  notifications: 'Notificações',
  openMenu: 'Abrir menu principal',
  closeMenu: 'Fechar menu principal',
  compare: 'Comparar',
  selected: '{count} empresas selecionadas',
  unread: '{count} mensagens não lidas',
  openMessages: 'Abrir mensagens e atendimento',
};

type NavigationMessages = typeof ptBR;
export const NAVIGATION_MESSAGES: Record<Locale, NavigationMessages> = {
  'pt-BR': ptBR,
  en: {
    language: 'Language',
    home: 'Home', homeLabel: 'Go to the home page',
    companies: 'Companies', companiesLabel: 'Explore solar energy companies',
    products: 'Products', productsLabel: 'Explore solar energy products',
    explore: 'Explore', exploreLabel: 'Explore companies, products and reviews',
    categories: 'Categories', howItWorks: 'How it works', content: 'Content',
    search: 'Search', searchPlaceholder: 'Search companies, products...',
    mobileSearch: 'Search companies, solutions...',
    searchLabel: 'Search companies, products and categories',
    signIn: 'Sign in', signInLabel: 'Sign in or access your account',
    forCompanies: 'For businesses', mainNavigation: 'Main navigation',
    messages: 'Messages', notifications: 'Notifications',
    openMenu: 'Open main menu', closeMenu: 'Close main menu',
    compare: 'Compare', selected: '{count} selected companies',
    unread: '{count} unread messages', openMessages: 'Open messages and support',
  },
  es: {
    language: 'Idioma',
    home: 'Inicio', homeLabel: 'Ir a la página de inicio',
    companies: 'Empresas', companiesLabel: 'Explorar empresas de energía solar',
    products: 'Productos', productsLabel: 'Explorar productos de energía solar',
    explore: 'Explorar', exploreLabel: 'Explorar empresas, productos y reseñas',
    categories: 'Categorías', howItWorks: 'Cómo funciona', content: 'Contenido',
    search: 'Buscar', searchPlaceholder: 'Buscar empresas, productos...',
    mobileSearch: 'Buscar empresas, soluciones...',
    searchLabel: 'Buscar empresas, productos y categorías',
    signIn: 'Entrar', signInLabel: 'Iniciar sesión o acceder a tu cuenta',
    forCompanies: 'Para empresas', mainNavigation: 'Navegación principal',
    messages: 'Mensajes', notifications: 'Notificaciones',
    openMenu: 'Abrir menú principal', closeMenu: 'Cerrar menú principal',
    compare: 'Comparar', selected: '{count} empresas seleccionadas',
    unread: '{count} mensajes sin leer', openMessages: 'Abrir mensajes y asistencia',
  },
  'pt-PT': {
    language: 'Idioma',
    home: 'Início', homeLabel: 'Ir para a página inicial',
    companies: 'Empresas', companiesLabel: 'Explorar empresas de energia solar',
    products: 'Produtos', productsLabel: 'Explorar produtos de energia solar',
    explore: 'Explorar', exploreLabel: 'Explorar empresas, produtos e avaliações',
    categories: 'Categorias', howItWorks: 'Como funciona', content: 'Conteúdo',
    search: 'Pesquisar', searchPlaceholder: 'Pesquisar empresas, produtos...',
    mobileSearch: 'Pesquisar empresas, soluções...',
    searchLabel: 'Pesquisar empresas, produtos e categorias',
    signIn: 'Entrar', signInLabel: 'Iniciar sessão ou aceder à conta',
    forCompanies: 'Para empresas', mainNavigation: 'Navegação principal',
    messages: 'Mensagens', notifications: 'Notificações',
    openMenu: 'Abrir menu principal', closeMenu: 'Fechar menu principal',
    compare: 'Comparar', selected: '{count} empresas selecionadas',
    unread: '{count} mensagens por ler', openMessages: 'Abrir mensagens e apoio',
  },
  'zh-CN': {
    language: '语言',
    home: '首页', homeLabel: '前往首页',
    companies: '企业', companiesLabel: '浏览太阳能企业',
    products: '产品', productsLabel: '浏览太阳能产品',
    explore: '探索', exploreLabel: '浏览企业、产品和评价',
    categories: '分类', howItWorks: '使用指南', content: '资讯',
    search: '搜索', searchPlaceholder: '搜索企业、产品...',
    mobileSearch: '搜索企业、解决方案...',
    searchLabel: '搜索企业、产品和分类',
    signIn: '登录', signInLabel: '登录或访问账户',
    forCompanies: '企业入口', mainNavigation: '主导航',
    messages: '消息', notifications: '通知',
    openMenu: '打开主菜单', closeMenu: '关闭主菜单',
    compare: '比较', selected: '已选择 {count} 家企业',
    unread: '{count} 条未读消息', openMessages: '打开消息和客服',
  },
};

export function formatNavigationCount(message: string, count: number, locale: Locale): string {
  return message.replace('{count}', new Intl.NumberFormat(locale).format(count));
}
