import type { Locale } from './navigation';

const TARGETS: Locale[] = ['en', 'es', 'pt-PT', 'zh-CN'];
const COPY: Record<string, readonly string[]> = {
  "Categorias principais": [
    "Main categories",
    "Categorías principales",
    "Categorias principais",
    "主要分类"
  ],
  "Rolar categorias para esquerda": [
    "Scroll categories left",
    "Desplazar categorías a la izquierda",
    "Deslocar categorias para a esquerda",
    "向左滚动分类"
  ],
  "Rolar categorias para direita": [
    "Scroll categories right",
    "Desplazar categorías a la derecha",
    "Deslocar categorias para a direita",
    "向右滚动分类"
  ],
  "Trilho de categorias e atalhos": [
    "Category and shortcut rail",
    "Barra de categorías y accesos directos",
    "Barra de categorias e atalhos",
    "分类与快捷入口"
  ],
  "Abrir menu completo de categorias": [
    "Open full category menu",
    "Abrir menú completo de categorías",
    "Abrir menu completo de categorias",
    "打开完整分类菜单"
  ],
  "Ícone de Categorias": [
    "Categories icon",
    "Icono de categorías",
    "Ícone de Categorias",
    "分类图标"
  ],
  "Categorias": [
    "Categories",
    "Categorías",
    "Categorias",
    "分类"
  ],
  "Favoritos": [
    "Favorites",
    "Favoritos",
    "Favoritos",
    "收藏"
  ],
  "Energia Solar": [
    "Solar energy",
    "Energía solar",
    "Energia solar",
    "太阳能"
  ],
  "Mobilidade Elétrica": [
    "Electric mobility",
    "Movilidad eléctrica",
    "Mobilidade elétrica",
    "电动出行"
  ],
  "Painéis & Inversores": [
    "Panels & inverters",
    "Paneles e inversores",
    "Painéis e inversores",
    "组件与逆变器"
  ],
  "Painéis e Inversores": [
    "Panels and inverters",
    "Paneles e inversores",
    "Painéis e inversores",
    "组件与逆变器"
  ],
  "Wallbox & Recarga": [
    "Wallbox & charging",
    "Wallbox y recarga",
    "Wallbox e carregamento",
    "壁挂式充电桩与充电"
  ],
  "Wallbox e Recarga": [
    "Wallbox and charging",
    "Wallbox y recarga",
    "Wallbox e carregamento",
    "壁挂式充电桩与充电"
  ],
  "Baterias & Armazenamento": [
    "Batteries & storage",
    "Baterías y almacenamiento",
    "Baterias e armazenamento",
    "电池与储能"
  ],
  "Baterias e Armazenamento": [
    "Batteries and storage",
    "Baterías y almacenamiento",
    "Baterias e armazenamento",
    "电池与储能"
  ],
  "Mercado Livre de Energia": [
    "Free energy market",
    "Mercado libre de energía",
    "Mercado livre de energia",
    "电力自由市场"
  ],
  "Frotas Elétricas": [
    "Electric fleets",
    "Flotas eléctricas",
    "Frotas elétricas",
    "电动车队"
  ],
  "Casa Sustentável & Off-Grid": [
    "Sustainable homes & off-grid",
    "Hogar sostenible y aislado",
    "Casa sustentável e off-grid",
    "可持续住宅与离网系统"
  ],
  "Casa Sustentável e Off-Grid": [
    "Sustainable homes and off-grid",
    "Hogar sostenible y aislado",
    "Casa sustentável e off-grid",
    "可持续住宅与离网系统"
  ],
  "Estruturas & Fixação": [
    "Mounting structures",
    "Estructuras y fijación",
    "Estruturas e fixação",
    "支架与固定"
  ],
  "Estruturas e Fixação": [
    "Mounting structures",
    "Estructuras y fijación",
    "Estruturas e fixação",
    "支架与固定"
  ],
  "Monitoramento & O&M": [
    "Monitoring & O&M",
    "Monitorización y O&M",
    "Monitorização e O&M",
    "监测与运维"
  ],
  "Monitoramento e O&M": [
    "Monitoring and O&M",
    "Monitorización y O&M",
    "Monitorização e O&M",
    "监测与运维"
  ],
  "Apps & Softwares": [
    "Apps & software",
    "Aplicaciones y software",
    "Aplicações e software",
    "应用与软件"
  ],
  "Apps e Softwares": [
    "Apps and software",
    "Aplicaciones y software",
    "Aplicações e software",
    "应用与软件"
  ],
  "Rodapé": [
    "Footer",
    "Pie de página",
    "Rodapé",
    "页脚"
  ],
  "Energia solar por cidade": [
    "Solar energy by city",
    "Energía solar por ciudad",
    "Energia solar por cidade",
    "按城市浏览太阳能"
  ],
  "Ver cobertura por cidade": [
    "View coverage by city",
    "Ver cobertura por ciudad",
    "Ver cobertura por cidade",
    "查看城市覆盖情况"
  ],
  "Empresas e serviços": [
    "Companies and services",
    "Empresas y servicios",
    "Empresas e serviços",
    "企业与服务"
  ],
  "Produtos e soluções": [
    "Products and solutions",
    "Productos y soluciones",
    "Produtos e soluções",
    "产品与解决方案"
  ],
  "Conteúdo e confiança": [
    "Content and trust",
    "Contenido y confianza",
    "Conteúdo e confiança",
    "内容与信任"
  ],
  "Suporte e legal": [
    "Support and legal",
    "Soporte y asuntos legales",
    "Apoio e informações legais",
    "支持与法律信息"
  ],
  "© 2026 Avalia Solar. Todos os direitos reservados.": [
    "© 2026 Avalia Solar. All rights reserved.",
    "© 2026 Avalia Solar. Todos los derechos reservados.",
    "© 2026 Avalia Solar. Todos os direitos reservados.",
    "© 2026 Avalia Solar。保留所有权利。"
  ],
  "Sobre a Avalia Solar": [
    "About Avalia Solar",
    "Acerca de Avalia Solar",
    "Sobre a Avalia Solar",
    "关于 Avalia Solar"
  ],
  "Metodologia": [
    "Methodology",
    "Metodología",
    "Metodologia",
    "方法说明"
  ],
  "Contato": [
    "Contact",
    "Contacto",
    "Contacto",
    "联系"
  ],
  "Feito para escolhas mais seguras em energia no Brasil.": [
    "Designed for safer energy choices in Brazil.",
    "Diseñado para elegir energía con mayor seguridad en Brasil.",
    "Criado para escolhas de energia mais seguras no Brasil.",
    "助力在巴西做出更安全的能源选择。"
  ],
  "Página inicial da Avalia Solar": [
    "Avalia Solar home page",
    "Página de inicio de Avalia Solar",
    "Página inicial da Avalia Solar",
    "Avalia Solar 首页"
  ],
  "Compare empresas, produtos e avaliações reais para escolher soluções de energia com mais confiança.": [
    "Compare companies, products and real reviews to choose energy solutions with greater confidence.",
    "Compara empresas, productos y reseñas reales para elegir soluciones energéticas con más confianza.",
    "Compare empresas, produtos e avaliações reais para escolher soluções de energia com mais confiança.",
    "比较企业、产品与真实评价，更有信心地选择能源方案。"
  ],
  "Compromissos Avalia Solar": [
    "Avalia Solar commitments",
    "Compromisos de Avalia Solar",
    "Compromissos Avalia Solar",
    "Avalia Solar 承诺"
  ],
  "Empresas verificadas": [
    "Verified companies",
    "Empresas verificadas",
    "Empresas verificadas",
    "已验证企业"
  ],
  "Avaliações transparentes": [
    "Transparent reviews",
    "Reseñas transparentes",
    "Avaliações transparentes",
    "透明评价"
  ],
  "Critérios claros": [
    "Clear criteria",
    "Criterios claros",
    "Critérios claros",
    "明确标准"
  ],
  "Cadastre sua empresa": [
    "Register your company",
    "Registra tu empresa",
    "Registe a sua empresa",
    "注册您的企业"
  ],
  "Avaliações reais": [
    "Real reviews",
    "Reseñas reales",
    "Avaliações reais",
    "真实评价"
  ],
  "Segunda a sexta, 9h às 18h": [
    "Monday to Friday, 9am–6pm",
    "De lunes a viernes, de 9 a 18 h",
    "Segunda a sexta, das 9h às 18h",
    "周一至周五，9:00–18:00"
  ],
  "Todas as empresas": [
    "All companies",
    "Todas las empresas",
    "Todas as empresas",
    "所有企业"
  ],
  "Empresas de energia solar": [
    "Solar energy companies",
    "Empresas de energía solar",
    "Empresas de energia solar",
    "太阳能企业"
  ],
  "Instaladores de energia solar": [
    "Solar installers",
    "Instaladores de energía solar",
    "Instaladores de energia solar",
    "太阳能安装商"
  ],
  "Energia comercial e industrial": [
    "Commercial and industrial energy",
    "Energía comercial e industrial",
    "Energia comercial e industrial",
    "工商业能源"
  ],
  "Ver todas as especialidades": [
    "View all specialties",
    "Ver todas las especialidades",
    "Ver todas as especialidades",
    "查看所有专业领域"
  ],
  "Todos os produtos": [
    "All products",
    "Todos los productos",
    "Todos os produtos",
    "所有产品"
  ],
  "Painéis solares": [
    "Solar panels",
    "Paneles solares",
    "Painéis solares",
    "太阳能组件"
  ],
  "Baterias e armazenamento": [
    "Batteries and storage",
    "Baterías y almacenamiento",
    "Baterias e armazenamento",
    "电池与储能"
  ],
  "Carregadores residenciais": [
    "Home chargers",
    "Cargadores residenciales",
    "Carregadores residenciais",
    "家用充电桩"
  ],
  "Mobilidade elétrica": [
    "Electric mobility",
    "Movilidad eléctrica",
    "Mobilidade elétrica",
    "电动出行"
  ],
  "Comparar produtos": [
    "Compare products",
    "Comparar productos",
    "Comparar produtos",
    "比较产品"
  ],
  "Guias e notícias": [
    "Guides and news",
    "Guías y noticias",
    "Guias e notícias",
    "指南与新闻"
  ],
  "Melhores empresas": [
    "Top companies",
    "Mejores empresas",
    "Melhores empresas",
    "领先企业"
  ],
  "Como funciona o ranking": [
    "How rankings work",
    "Cómo funciona la clasificación",
    "Como funciona a classificação",
    "排名机制"
  ],
  "Critérios de avaliação": [
    "Review criteria",
    "Criterios de evaluación",
    "Critérios de avaliação",
    "评价标准"
  ],
  "Dados do setor": [
    "Industry data",
    "Datos del sector",
    "Dados do setor",
    "行业数据"
  ],
  "Central de ajuda": [
    "Help center",
    "Centro de ayuda",
    "Centro de ajuda",
    "帮助中心"
  ],
  "Fale conosco": [
    "Contact us",
    "Contáctanos",
    "Contacte-nos",
    "联系我们"
  ],
  "Termos de uso": [
    "Terms of use",
    "Términos de uso",
    "Termos de utilização",
    "使用条款"
  ],
  "Privacidade": [
    "Privacy",
    "Privacidad",
    "Privacidade",
    "隐私"
  ],
  "Cookies": [
    "Cookies",
    "Cookies",
    "Cookies",
    "Cookie"
  ],
  "DMCA": [
    "DMCA",
    "DMCA",
    "DMCA",
    "DMCA"
  ],
  "Energia solar em {city}": [
    "Solar energy in {city}",
    "Energía solar en {city}",
    "Energia solar em {city}",
    "{city} 的太阳能"
  ]
};

export function publicNavigationText(locale: Locale, source: string): string {
  const index = TARGETS.indexOf(locale);
  if (index < 0) return source;
  if (Object.prototype.hasOwnProperty.call(COPY, source)) return COPY[source][index] || source;
  const cityPrefix = 'Energia solar em ';
  if (source.startsWith(cityPrefix)) return COPY['Energia solar em {city}'][index].replace('{city}', source.slice(cityPrefix.length));
  return source;
}
