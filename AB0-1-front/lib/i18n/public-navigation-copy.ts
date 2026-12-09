import type { Locale } from './navigation';

const TARGETS: Locale[] = ['en', 'es', 'pt-PT', 'zh-CN'];
const COPY: Record<string, readonly string[]> = {
  "Produtos": [
    "Products",
    "Productos",
    "Produtos",
    "产品"
  ],
  "Equipamentos solares": [
    "Solar equipment",
    "Equipos solares",
    "Equipamentos solares",
    "太阳能设备"
  ],
  "Compare especificações e fornecedores": [
    "Compare specs and suppliers",
    "Compara especificaciones y proveedores",
    "Compare especificações e fornecedores",
    "比较规格与供应商"
  ],
  "Não foi possível carregar as categorias agora.": [
    "We couldn't load the categories right now.",
    "No fue posible cargar las categorías ahora.",
    "Não foi possível carregar as categorias agora.",
    "暂时无法加载分类。"
  ],
  "O catálogo completo continua disponível.": [
    "The full catalog is still available.",
    "El catálogo completo sigue disponible.",
    "O catálogo completo continua disponível.",
    "完整目录仍可访问。"
  ],
  "Carregando categorias de produtos": [
    "Loading product categories",
    "Cargando categorías de productos",
    "A carregar categorias de produtos",
    "正在加载产品分类"
  ],
  "Nenhuma categoria de produto publicada ainda.": [
    "No product categories published yet.",
    "Aún no hay categorías de productos publicadas.",
    "Ainda não há categorias de produtos publicadas.",
    "尚未发布产品分类。"
  ],
  "1 produto": [
    "1 product",
    "1 producto",
    "1 produto",
    "1 个产品"
  ],
  "{count} produtos": [
    "{count} products",
    "{count} productos",
    "{count} produtos",
    "{count} 个产品"
  ],
  "Marcas": [
    "Brands",
    "Marcas",
    "Marcas",
    "品牌"
  ],
  "Parceiro fundador": [
    "Founding partner",
    "Socio fundador",
    "Parceiro fundador",
    "创始合作伙伴"
  ],
  "Categorias e marcas vêm do catálogo publicado": [
    "Categories and brands come from the published catalog",
    "Las categorías y marcas provienen del catálogo publicado",
    "Categorias e marcas provêm do catálogo publicado",
    "分类和品牌来自已发布的目录"
  ],
  "Ver todos os produtos": [
    "View all products",
    "Ver todos los productos",
    "Ver todos os produtos",
    "查看全部产品"
  ],
  "Integração MCP para IA": [
    "MCP integration for AI",
    "Integración MCP para IA",
    "Integração MCP para IA",
    "AI MCP 集成"
  ],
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
  ],

  // Mobile / PWA Side Drawer (MobileCategoriesDrawer)
  "Entre para salvar empresas, comparar propostas e acompanhar avaliações.": [
    "Sign in to save companies, compare quotes, and track reviews.",
    "Inicia sesión para guardar empresas, comparar presupuestos y seguir reseñas.",
    "Inicie sessão para guardar empresas, comparar propostas e acompanhar avaliações.",
    "登录以收藏企业、对比报价并跟踪您的评价。"
  ],
  "Entrar na conta": [
    "Sign in",
    "Iniciar sesión",
    "Iniciar sessão",
    "登录账户"
  ],
  "Criar conta": [
    "Create account",
    "Crear cuenta",
    "Criar conta",
    "创建账户"
  ],
  "Marketplace": [
    "Marketplace",
    "Marketplace",
    "Marketplace",
    "平台导航"
  ],
  "Navegação do marketplace": [
    "Marketplace navigation",
    "Navegación del marketplace",
    "Navegação do marketplace",
    "平台主导航"
  ],
  "Início": [
    "Home",
    "Inicio",
    "Início",
    "首页"
  ],
  "Empresas": [
    "Companies",
    "Empresas",
    "Empresas",
    "企业"
  ],
  "Comparar empresas": [
    "Compare companies",
    "Comparar empresas",
    "Comparar empresas",
    "对比企业"
  ],
  "Minha conta": [
    "My account",
    "Mi cuenta",
    "A minha conta",
    "我的账户"
  ],
  "Meu painel": [
    "My dashboard",
    "Mi panel",
    "O meu painel",
    "我的面板"
  ],
  "Empresas salvas": [
    "Saved companies",
    "Empresas guardadas",
    "Empresas guardadas",
    "收藏的企业"
  ],
  "Minhas avaliações": [
    "My reviews",
    "Mis reseñas",
    "As minhas avaliações",
    "我的评价"
  ],
  "Minhas propostas": [
    "My quotes",
    "Mis presupuestos",
    "As minhas propostas",
    "我的报价"
  ],
  "Configurações": [
    "Settings",
    "Configuración",
    "Definições",
    "设置"
  ],
  "Descoberta": [
    "Discover",
    "Descubrir",
    "Descobrir",
    "探索发现"
  ],
  "Como funciona": [
    "How it works",
    "Cómo funciona",
    "Como funciona",
    "使用指南"
  ],
  "Conteúdo": [
    "Content",
    "Contenido",
    "Conteúdo",
    "内容资讯"
  ],
  "Para empresas": [
    "For businesses",
    "Para empresas",
    "Para empresas",
    "企业合作"
  ],
  "Anunciar no Avalia Solar": [
    "List on Avalia Solar",
    "Anunciarse en Avalia Solar",
    "Anunciar no Avalia Solar",
    "入驻 Avalia Solar"
  ],
  "Planos e benefícios": [
    "Plans & benefits",
    "Planes y beneficios",
    "Planos e benefícios",
    "方案与权益"
  ],
  "Institucional": [
    "Company",
    "Institucional",
    "Institucional",
    "关于与支持"
  ],
  "Ajuda e suporte": [
    "Help & support",
    "Ayuda y soporte",
    "Ajuda e suporte",
    "帮助与支持"
  ],
  "Sobre o Avalia Solar": [
    "About Avalia Solar",
    "Acerca de Avalia Solar",
    "Sobre o Avalia Solar",
    "关于 Avalia Solar"
  ],
  "Sair": [
    "Sign out",
    "Cerrar sesión",
    "Terminar sessão",
    "退出登录"
  ],
  "Voltar para categorias": [
    "Back to categories",
    "Volver a categorías",
    "Voltar às categorias",
    "返回分类列表"
  ],
  "Voltar ao menu principal": [
    "Back to main menu",
    "Volver al menú principal",
    "Voltar ao menu principal",
    "返回主菜单"
  ],
  "Fechar menu principal": [
    "Close main menu",
    "Cerrar menú principal",
    "Fechar menu principal",
    "关闭主菜单"
  ],
  "Buscar categorias": [
    "Search categories",
    "Buscar categorías",
    "Pesquisar categorias",
    "搜索分类"
  ],
  "Buscar em {category}": [
    "Search in {category}",
    "Buscar en {category}",
    "Pesquisar em {category}",
    "在 {category} 中搜索"
  ],
  "Ver todas as categorias": [
    "View all categories",
    "Ver todas las categorías",
    "Ver todas as categorias",
    "查看全部分类"
  ],
  "Entrar para ver categorias": [
    "Explore all categories",
    "Explorar todas las categorías",
    "Explorar todas as categorias",
    "浏览全部分类"
  ],
  "Ver tudo em {category}": [
    "View all in {category}",
    "Ver todo en {category}",
    "Ver tudo em {category}",
    "查看 {category} 全部内容"
  ],
  "Menu em manutenção": [
    "Menu under maintenance",
    "Menú en mantenimiento",
    "Menu em manutenção",
    "菜单维护中"
  ],
  "Estamos ajustando as categorias. Tente recarregar ou explore todas as opções.": [
    "We're updating our categories. Try reloading or browse all available options.",
    "Estamos actualizando las categorías. Intenta recargar o explora todas las opciones.",
    "Estamos a atualizar as categorias. Tente recarregar ou explore todas as opções.",
    "我们正在优化分类目录，请尝试刷新或浏览全部选项。"
  ],
  "Recarregar menu": [
    "Reload menu",
    "Recargar menú",
    "Recarregar menu",
    "重新加载菜单"
  ],

  // Categories Mega Menu & Search
  "Explorar categorias e nichos de energia solar": [
    "Explore solar energy categories and specialties",
    "Explorar categorías y especialidades de energía solar",
    "Explorar categorias e especialidades de energia solar",
    "探索太阳能分类与细分领域"
  ],
  "Explorar categorias": [
    "Explore categories",
    "Explorar categorías",
    "Explorar categorias",
    "探索分类"
  ],
  "Encontre rapidamente a solução ideal.": [
    "Quickly find the right solution.",
    "Encuentra rápidamente la solución ideal.",
    "Encontre rapidamente a solução ideal.",
    "快速找到适合您的方案。"
  ],
  "Encontre empresas especializadas no que você precisa.": [
    "Find specialized companies for what you need.",
    "Encuentra empresas especializadas en lo que necesitas.",
    "Encontre empresas especializadas no que precisa.",
    "寻找满足您需求的专业服务商。"
  ],
  "Precisa de ajuda?": [
    "Need help?",
    "¿Necesitas ayuda?",
    "Precisa de ajuda?",
    "需要协助？"
  ],
  "Peça orientações e compare propostas verificadas.": [
    "Get guidance and compare verified quotes.",
    "Solicita orientación y compara presupuestos verificados.",
    "Peça orientações e compare propostas verificadas.",
    "获取专业建议并对比经核验的报价。"
  ],
  "Comparar gratuitamente": [
    "Compare for free",
    "Comparar gratis",
    "Comparar gratuitamente",
    "免费对比"
  ],
  "Populares agora:": [
    "Trending now:",
    "Populares ahora:",
    "Populares agora:",
    "当前热门："
  ],
  "Mais de {count} categorias": [
    "Over {count} categories",
    "Más de {count} categorías",
    "Mais de {count} categorias",
    "超过 {count} 个分类"
  ],
  "Ver todas ({count})": [
    "View all ({count})",
    "Ver todas ({count})",
    "Ver todas ({count})",
    "查看全部 ({count})"
  ],
  "Estamos otimizando a árvore de categorias para você. Enquanto isso, explore nossa listagem completa.": [
    "We're optimizing our category directory for you. In the meantime, browse our full listing.",
    "Estamos optimizando el directorio de categorías para ti. Mientras tanto, explora nuestro listado completo.",
    "Estamos a otimizar a árvore de categorias para si. Entretanto, explore a nossa listagem completa.",
    "我们正在优化分类目录，在此期间您可以浏览完整分类列表。"
  ],
  "Acessar todas as categorias": [
    "Browse all categories",
    "Acceder a todas las categorías",
    "Aceder a todas as categorias",
    "访问全部分类"
  ],
  "Buscar categorias de energia solar": [
    "Search solar energy categories",
    "Buscar categorías de energía solar",
    "Pesquisar categorias de energia solar",
    "搜索太阳能分类"
  ],
  "Buscar categoria...": [
    "Search category...",
    "Buscar categoría...",
    "Pesquisar categoria...",
    "搜索分类..."
  ],
  "Filtrando categorias...": [
    "Filtering categories...",
    "Filtrando categorías...",
    "A filtrar categorias...",
    "正在筛选分类..."
  ],
  "Limpar busca": [
    "Clear search",
    "Limpiar búsqueda",
    "Limpar pesquisa",
    "清除搜索"
  ],

  // UserAvatarDropdown & Reviewer Navigation
  "Abrir menu da conta": [
    "Open account menu",
    "Abrir menú de la cuenta",
    "Abrir menu da conta",
    "打开账户菜单"
  ],
  "Membro desde {date}": [
    "Member since {date}",
    "Miembro desde {date}",
    "Membro desde {date}",
    "注册于 {date}"
  ],
  "Conta Avalia Solar": [
    "Avalia Solar Account",
    "Cuenta de Avalia Solar",
    "Conta Avalia Solar",
    "Avalia Solar 账户"
  ],
  "Meu Painel": [
    "My Dashboard",
    "Mi Panel",
    "O Meu Painel",
    "我的面板"
  ],
  "Creator Studio": [
    "Creator Studio",
    "Creator Studio",
    "Creator Studio",
    "创作者工作室"
  ],
  "Meu Perfil Público": [
    "My Public Profile",
    "Mi Perfil Público",
    "O Meu Perfil Público",
    "我的公开主页"
  ],
  "Sair da Conta": [
    "Sign Out",
    "Cerrar sesión",
    "Terminar sessão",
    "退出账户"
  ],
  "Visão geral": [
    "Overview",
    "Resumen",
    "Visão geral",
    "概览"
  ],
  "Meu perfil": [
    "My profile",
    "Mi perfil",
    "O meu perfil",
    "我的资料"
  ],
  "Detalhes do perfil": [
    "Profile details",
    "Detalles del perfil",
    "Detalhes do perfil",
    "个人资料详情"
  ],
  "Avaliações": [
    "Reviews",
    "Reseñas",
    "Avaliações",
    "评价"
  ],
  "Chat": [
    "Chat",
    "Chat",
    "Chat",
    "消息"
  ],
  "Soluções que uso": [
    "Solutions I use",
    "Soluciones que uso",
    "Soluções que utilizo",
    "我使用的方案"
  ],
  "Produtos que uso": [
    "Products I use",
    "Productos que uso",
    "Produtos que utilizo",
    "我使用的产品"
  ],
  "Conquistas": [
    "Achievements",
    "Logros",
    "Conquistas",
    "成就"
  ],
  "Recompensas": [
    "Rewards",
    "Recompensas",
    "Recompensas",
    "奖励"
  ],
  "Notificações": [
    "Notifications",
    "Notificaciones",
    "Notificações",
    "通知"
  ],

  // LocationSearch
  "Localização": [
    "Location",
    "Ubicación",
    "Localização",
    "地区"
  ],
  "Todo Brasil": [
    "All of Brazil",
    "Todo Brasil",
    "Todo o Brasil",
    "全巴西"
  ],
  "Todo {state}": [
    "All of {state}",
    "Todo {state}",
    "Todo o estado ({state})",
    "{state} 全境"
  ],
  "{label}: selecionar localização": [
    "{label}: select location",
    "{label}: seleccionar ubicación",
    "{label}: selecionar localização",
    "{label}：选择地区"
  ],
  "Buscar estado...": [
    "Search state...",
    "Buscar estado...",
    "Pesquisar estado...",
    "搜索州..."
  ],
  "Buscar cidade...": [
    "Search city...",
    "Buscar ciudad...",
    "Pesquisar cidade...",
    "搜索城市..."
  ],
  "Buscar estado": [
    "Search state",
    "Buscar estado",
    "Pesquisar estado",
    "搜索州"
  ],
  "Buscar cidade": [
    "Search city",
    "Buscar ciudad",
    "Pesquisar cidade",
    "搜索城市"
  ],
  "Carregando estados...": [
    "Loading states...",
    "Cargando estados...",
    "A carregar estados...",
    "正在加载州列表..."
  ],
  "Carregando cidades...": [
    "Loading cities...",
    "Cargando ciudades...",
    "A carregar cidades...",
    "正在加载城市列表..."
  ],
  "Nenhum resultado encontrado.": [
    "No results found.",
    "No se encontraron resultados.",
    "Nenhum resultado encontrado.",
    "未找到结果。"
  ],
  "Estados": [
    "States",
    "Estados",
    "Estados",
    "州"
  ],
  "Cidades de {state}": [
    "Cities in {state}",
    "Ciudades de {state}",
    "Cidades de {state}",
    "{state} 的城市"
  ],
  "← Voltar para Estados": [
    "← Back to States",
    "← Volver a Estados",
    "← Voltar aos Estados",
    "← 返回州列表"
  ],
  "Tentar novamente": [
    "Try again",
    "Intentar de nuevo",
    "Tentar novamente",
    "重试"
  ],
  "Todas em {state}": [
    "All cities in {state}",
    "Todas en {state}",
    "Todas em {state}",
    "{state} 全部城市"
  ],
  "Exibindo {shown} de {total} cidades. Refine a busca para encontrar outras.": [
    "Showing {shown} of {total} cities. Refine your search to see more.",
    "Mostrando {shown} de {total} ciudades. Refina la búsqueda para ver más.",
    "A mostrar {shown} de {total} cidades. Refine a pesquisa para encontrar outras.",
    "显示 {shown} / {total} 个城市，请细化搜索以查看更多。"
  ],
  "Lista de cidades salva localmente; pode estar desatualizada.": [
    "City list cached locally; it may be outdated.",
    "Lista de ciudades guardada localmente; puede estar desactualizada.",
    "Lista de cidades guardada localmente; pode estar desatualizada.",
    "城市列表为本地缓存，可能并非最新。"
  ]
};

export function publicNavigationText(
  locale: Locale,
  source: string,
  vars?: Record<string, string | number>,
): string {
  let resolved = source;
  const index = TARGETS.indexOf(locale);
  if (index >= 0) {
    if (Object.prototype.hasOwnProperty.call(COPY, source)) {
      resolved = COPY[source][index] || source;
    } else {
      const cityPrefix = 'Energia solar em ';
      if (source.startsWith(cityPrefix)) {
        resolved = COPY['Energia solar em {city}'][index].replace('{city}', () => source.slice(cityPrefix.length));
      }
    }
  }
  if (!vars) return resolved;
  return Object.entries(vars).reduce(
    (acc, [key, value]) => acc.replaceAll(`{${key}}`, String(value)),
    resolved,
  );
}
