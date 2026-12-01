import React, { createContext, useContext } from 'react';
export const LOCALES = ['pt-BR', 'en', 'es', 'pt-PT', 'zh-CN'] as const;
export type Locale = (typeof LOCALES)[number];
export function explicitLocale(value: unknown): Locale | undefined {
  return LOCALES.find((locale) => locale === value);
}
const COPY: Record<string, readonly string[]> = {
  "Vitrine do integrador": [
    "Integrator storefront",
    "Vitrina del integrador",
    "Montra do integrador",
    "集成商展厅"
  ],
  "Vitrine Solar": [
    "Solar storefront",
    "Vitrina solar",
    "Montra solar",
    "太阳能展厅"
  ],
  "Carregando catálogo e projetos...": [
    "Loading catalog and projects...",
    "Cargando catálogo y proyectos...",
    "A carregar catálogo e projetos...",
    "正在加载目录与项目…"
  ],
  "Catálogo de equipamentos, projetos executados e simulação": [
    "Equipment catalog, completed projects and simulation",
    "Catálogo de equipos, proyectos realizados y simulación",
    "Catálogo de equipamentos, projetos realizados e simulação",
    "设备目录、已完成项目和模拟"
  ],
  "Sede:": [
    "Headquarters:",
    "Sede:",
    "Sede:",
    "总部："
  ],
  "Brasil": [
    "Brazil",
    "Brasil",
    "Brasil",
    "巴西"
  ],
  "Catálogo": [
    "Catalog",
    "Catálogo",
    "Catálogo",
    "目录"
  ],
  "Projetos": [
    "Projects",
    "Proyectos",
    "Projetos",
    "项目"
  ],
  "Simulador": [
    "Calculator",
    "Simulador",
    "Simulador",
    "计算器"
  ],
  "Catálogo em atualização": [
    "Catalog being updated",
    "Catálogo en actualización",
    "Catálogo em atualização",
    "目录更新中"
  ],
  "Nenhum produto cadastrado no momento.": [
    "No products listed at the moment.",
    "No hay productos registrados por el momento.",
    "Sem produtos registados de momento.",
    "暂无产品。"
  ],
  "Marca:": [
    "Brand:",
    "Marca:",
    "Marca:",
    "品牌："
  ],
  "anos garantia": [
    "years warranty",
    "años de garantía",
    "anos de garantia",
    "年质保"
  ],
  "Portfólio em atualização": [
    "Portfolio being updated",
    "Portafolio en actualización",
    "Portefólio em atualização",
    "项目集更新中"
  ],
  "Nenhum projeto fotovoltaico registrado.": [
    "No photovoltaic projects listed.",
    "No hay proyectos fotovoltaicos registrados.",
    "Sem projetos fotovoltaicos registados.",
    "暂无光伏项目。"
  ],
  "Conclusão:": [
    "Completion:",
    "Finalización:",
    "Conclusão:",
    "完成："
  ],
  "Valor médio da sua conta de luz mensal:": [
    "Average monthly electricity bill:",
    "Factura eléctrica mensual media:",
    "Valor médio da fatura mensal de eletricidade:",
    "平均每月电费："
  ],
  "Potência Estimada": [
    "Estimated capacity",
    "Potencia estimada",
    "Potência estimada",
    "预计功率"
  ],
  "Economia Estimada / Mês": [
    "Estimated monthly savings",
    "Ahorro mensual estimado",
    "Poupança mensal estimada",
    "预计每月节省"
  ],
  "Busca de integradores solares": [
    "Solar integrator search",
    "Búsqueda de integradores solares",
    "Pesquisa de integradores solares",
    "太阳能集成商搜索"
  ],
  "Integradores Solares": [
    "Solar integrators",
    "Integradores solares",
    "Integradores solares",
    "太阳能集成商"
  ],
  "Consultando…": [
    "Searching…",
    "Consultando…",
    "A pesquisar…",
    "正在查询…"
  ],
  "Você está offline.": [
    "You are offline.",
    "Estás sin conexión.",
    "Está offline.",
    "您已离线。"
  ],
  "Atualizando resultados…": [
    "Updating results…",
    "Actualizando resultados…",
    "A atualizar resultados…",
    "正在更新结果…"
  ],
  "empresa exibida": [
    "company displayed",
    "empresa mostrada",
    "empresa apresentada",
    "家企业"
  ],
  "empresas exibidas": [
    "companies displayed",
    "empresas mostradas",
    "empresas apresentadas",
    "家企业"
  ],
  "ordenação transparente": [
    "transparent sorting",
    "ordenación transparente",
    "ordenação transparente",
    "透明排序"
  ],
  "empresas carregadas.": [
    "companies loaded.",
    "empresas cargadas.",
    "empresas carregadas.",
    "家企业已加载。"
  ],
  "← Categorias": [
    "← Categories",
    "← Categorías",
    "← Categorias",
    "← 分类"
  ],
  "Nome da empresa": [
    "Company name",
    "Nombre de la empresa",
    "Nome da empresa",
    "企业名称"
  ],
  "Ex.: Aurora Solar": [
    "E.g. Aurora Solar",
    "Ej.: Aurora Solar",
    "Ex.: Aurora Solar",
    "例如 Aurora Solar"
  ],
  "UF da sede": [
    "Headquarters state",
    "Estado de la sede",
    "Estado da sede",
    "总部所在州"
  ],
  "Todas as UFs": [
    "All states",
    "Todos los estados",
    "Todos os estados",
    "所有州"
  ],
  "Ordenar por": [
    "Sort by",
    "Ordenar por",
    "Ordenar por",
    "排序方式"
  ],
  "Relevância (A–Z)": [
    "Relevance (A–Z)",
    "Relevancia (A–Z)",
    "Relevância (A–Z)",
    "相关度 (A–Z)"
  ],
  "Mais avaliadas": [
    "Most reviewed",
    "Más reseñadas",
    "Mais avaliadas",
    "评价最多"
  ],
  "Maior nota média": [
    "Highest average rating",
    "Mayor valoración media",
    "Melhor avaliação média",
    "平均评分最高"
  ],
  "Apenas verificadas na plataforma": [
    "Platform-verified only",
    "Solo verificadas en la plataforma",
    "Apenas verificadas na plataforma",
    "仅平台已验证"
  ],
  "Filtrar": [
    "Filter",
    "Filtrar",
    "Filtrar",
    "筛选"
  ],
  "Nenhum integrador encontrado": [
    "No integrators found",
    "No se encontraron integradores",
    "Nenhum integrador encontrado",
    "未找到集成商"
  ],
  "Nenhuma empresa ativa corresponde aos filtros.": [
    "No active companies match the filters.",
    "Ninguna empresa activa coincide con los filtros.",
    "Nenhuma empresa ativa corresponde aos filtros.",
    "没有符合筛选条件的活跃企业。"
  ],
  "Limpar filtros": [
    "Clear filters",
    "Limpiar filtros",
    "Limpar filtros",
    "清除筛选"
  ],
  "Mostrar mais resultados": [
    "Show more results",
    "Mostrar más resultados",
    "Mostrar mais resultados",
    "显示更多结果"
  ],
  "Selecionadas para comparar:": [
    "Selected for comparison:",
    "Seleccionadas para comparar:",
    "Selecionadas para comparar:",
    "已选比较："
  ],
  "Comparar": [
    "Compare",
    "Comparar",
    "Comparar",
    "比较"
  ],
  "Categorias de energia solar": [
    "Solar energy categories",
    "Categorías de energía solar",
    "Categorias de energia solar",
    "太阳能分类"
  ],
  "Categorias Solares": [
    "Solar categories",
    "Categorías solares",
    "Categorias solares",
    "太阳能分类"
  ],
  "Carregando taxonomia ativa...": [
    "Loading active taxonomy...",
    "Cargando taxonomía activa...",
    "A carregar taxonomia ativa...",
    "正在加载分类…"
  ],
  "Nenhuma categoria ativa": [
    "No active categories",
    "Ninguna categoría activa",
    "Nenhuma categoria ativa",
    "暂无启用分类"
  ],
  "Não existem categorias ativas publicadas no catálogo no momento.": [
    "No active categories are currently published in the catalog.",
    "No hay categorías activas publicadas en el catálogo.",
    "Não existem categorias ativas publicadas no catálogo de momento.",
    "目录目前没有已发布的启用分类。"
  ],
  "Selecione uma categoria ativa para listar integradores reais": [
    "Choose an active category to list integrators",
    "Selecciona una categoría activa para listar integradores",
    "Selecione uma categoria ativa para listar integradores",
    "选择启用分类以列出集成商"
  ],
  "Explorar empresas": [
    "Explore companies",
    "Explorar empresas",
    "Explorar empresas",
    "探索企业"
  ],
  "Perfil do integrador": [
    "Integrator profile",
    "Perfil del integrador",
    "Perfil do integrador",
    "集成商资料"
  ],
  "Perfil do Integrador": [
    "Integrator profile",
    "Perfil del integrador",
    "Perfil do integrador",
    "集成商资料"
  ],
  "Carregando informações públicas...": [
    "Loading public information...",
    "Cargando información pública...",
    "A carregar informações públicas...",
    "正在加载公开信息…"
  ],
  "Empresa não encontrada": [
    "Company not found",
    "Empresa no encontrada",
    "Empresa não encontrada",
    "未找到企业"
  ],
  "Nenhuma empresa ativa foi localizada para exibir o perfil.": [
    "No active company was found to display the profile.",
    "No se encontró una empresa activa para mostrar su perfil.",
    "Não foi encontrada uma empresa ativa para apresentar o perfil.",
    "未找到可显示资料的活跃企业。"
  ],
  "Não informada": [
    "Not provided",
    "No indicada",
    "Não indicada",
    "未提供"
  ],
  "Perfil Público": [
    "Public profile",
    "Perfil público",
    "Perfil público",
    "公开资料"
  ],
  "Dados cadastrais públicos no Avalia Solar": [
    "Public registration information on Avalia Solar",
    "Datos registrales públicos en Avalia Solar",
    "Dados de registo públicos no Avalia Solar",
    "Avalia Solar 公开登记信息"
  ],
  "← Voltar": [
    "← Back",
    "← Atrás",
    "← Voltar",
    "← 返回"
  ],
  "Cobertura geográfica:": [
    "Geographic coverage:",
    "Cobertura geográfica:",
    "Cobertura geográfica:",
    "地理覆盖范围："
  ],
  "Transparência de verificação:": [
    "Verification transparency:",
    "Transparencia de verificación:",
    "Transparência da verificação:",
    "验证透明度："
  ],
  "Cadastro validado pela plataforma; não substitui vistoria técnica ou garantia contratual.": [
    "Registration validated by the platform; not a substitute for technical inspection or contractual warranty.",
    "Registro validado por la plataforma; no sustituye una inspección técnica ni una garantía contractual.",
    "Registo validado pela plataforma; não substitui inspeção técnica ou garantia contratual.",
    "平台已验证登记信息；不能替代技术检查或合同保证。"
  ],
  "Empresa ativa sem verificação cadastral completa concluída.": [
    "Active company without completed registration verification.",
    "Empresa activa sin verificación registral completa.",
    "Empresa ativa sem verificação de registo concluída.",
    "活跃企业尚未完成登记验证。"
  ],
  "Sobre": [
    "About",
    "Acerca de",
    "Sobre",
    "关于"
  ],
  "Recolher descrição": [
    "Collapse description",
    "Contraer descripción",
    "Recolher descrição",
    "收起描述"
  ],
  "Ler descrição completa": [
    "Read full description",
    "Leer descripción completa",
    "Ler descrição completa",
    "阅读完整描述"
  ],
  "Categorias": [
    "Categories",
    "Categorías",
    "Categorias",
    "分类"
  ],
  "Serviços declarados": [
    "Declared services",
    "Servicios declarados",
    "Serviços declarados",
    "声明服务"
  ],
  "Ver reputação detalhada": [
    "View detailed reputation",
    "Ver reputación detallada",
    "Ver reputação detalhada",
    "查看详细信誉"
  ],
  "Abrir perfil oficial": [
    "Open official profile",
    "Abrir perfil oficial",
    "Abrir perfil oficial",
    "打开官方资料"
  ],
  "Comparador de integradores": [
    "Integrator comparison",
    "Comparador de integradores",
    "Comparador de integradores",
    "集成商比较"
  ],
  "Comparador de Integradores": [
    "Integrator comparison",
    "Comparador de integradores",
    "Comparador de integradores",
    "集成商比较"
  ],
  "Montando matriz comparativa...": [
    "Building comparison matrix...",
    "Preparando matriz comparativa...",
    "A preparar matriz comparativa...",
    "正在构建比较矩阵…"
  ],
  "Nenhuma comparação carregada": [
    "No comparison loaded",
    "No hay comparación cargada",
    "Nenhuma comparação carregada",
    "暂无比较"
  ],
  "Selecione de 2 a 3 empresas ativas para comparar lado a lado.": [
    "Select 2 to 3 active companies to compare side by side.",
    "Selecciona de 2 a 3 empresas activas para comparar.",
    "Selecione 2 a 3 empresas ativas para comparar.",
    "选择 2 至 3 家活跃企业进行比较。"
  ],
  "Critérios objetivos públicos — sem vencedor absoluto ou influência patrocinada": [
    "Public objective criteria — no absolute winner or sponsored influence",
    "Criterios objetivos públicos — sin ganador absoluto ni influencia patrocinada",
    "Critérios objetivos públicos — sem vencedor absoluto ou influência patrocinada",
    "公开客观标准——无绝对赢家或赞助影响"
  ],
  "Tela cheia": [
    "Fullscreen",
    "Pantalla completa",
    "Ecrã inteiro",
    "全屏"
  ],
  "Reputação pública": [
    "Public reputation",
    "Reputación pública",
    "Reputação pública",
    "公开信誉"
  ],
  "Reputação Pública": [
    "Public reputation",
    "Reputación pública",
    "Reputação pública",
    "公开信誉"
  ],
  "Carregando avaliações aprovadas...": [
    "Loading approved reviews...",
    "Cargando reseñas aprobadas...",
    "A carregar avaliações aprovadas...",
    "正在加载已批准评价…"
  ],
  "Reputação indisponível": [
    "Reputation unavailable",
    "Reputación no disponible",
    "Reputação indisponível",
    "信誉不可用"
  ],
  "Nenhuma empresa selecionada para exibir reputação pública.": [
    "No company selected to display public reputation.",
    "Ninguna empresa seleccionada para mostrar reputación pública.",
    "Nenhuma empresa selecionada para apresentar reputação pública.",
    "未选择企业以显示公开信誉。"
  ],
  "Somente avaliações aprovadas pela moderação Avalia Solar": [
    "Only reviews approved by Avalia Solar moderation",
    "Solo reseñas aprobadas por moderación de Avalia Solar",
    "Apenas avaliações aprovadas pela moderação Avalia Solar",
    "仅 Avalia Solar 审核通过的评价"
  ],
  "Amostra:": [
    "Sample:",
    "Muestra:",
    "Amostra:",
    "样本："
  ],
  "Avaliações verificadas": [
    "Verified reviews",
    "Reseñas verificadas",
    "Avaliações verificadas",
    "已验证评价"
  ],
  "Respondidas pela empresa": [
    "Replied to by company",
    "Respondidas por la empresa",
    "Respondidas pela empresa",
    "企业已回复"
  ],
  "Verificação cadastral pela plataforma; não constitui garantia ou certificação técnica.": [
    "Platform registration verification; not a warranty or technical certification.",
    "Verificación registral de la plataforma; no es garantía ni certificación técnica.",
    "Verificação de registo pela plataforma; não constitui garantia ou certificação técnica.",
    "平台登记验证；不构成保证或技术认证。"
  ],
  "Empresa ativa sem selo de verificação cadastral concluído.": [
    "Active company without completed registration verification badge.",
    "Empresa activa sin sello de verificación registral completo.",
    "Empresa ativa sem selo de verificação de registo concluído.",
    "活跃企业尚无已完成的登记验证徽章。"
  ],
  "Verificada na plataforma": [
    "Platform verified",
    "Verificada en la plataforma",
    "Verificada na plataforma",
    "平台已验证"
  ],
  "Não verificada": [
    "Not verified",
    "No verificada",
    "Não verificada",
    "未验证"
  ],
  "Selo indica verificação cadastral pela plataforma, não garantia de qualidade.": [
    "Badge indicates platform registration verification, not a quality guarantee.",
    "El sello indica verificación registral, no garantía de calidad.",
    "O selo indica verificação de registo, não garantia de qualidade.",
    "徽章表示平台登记验证，而非质量保证。"
  ],
  "Sem avaliações aprovadas": [
    "No approved reviews",
    "Sin reseñas aprobadas",
    "Sem avaliações aprovadas",
    "暂无已批准评价"
  ],
  "Sem avaliações (0)": [
    "No reviews (0)",
    "Sin reseñas (0)",
    "Sem avaliações (0)",
    "暂无评价 (0)"
  ],
  "1 avaliação": [
    "1 review",
    "1 reseña",
    "1 avaliação",
    "1 条评价"
  ],
  "avaliações": [
    "reviews",
    "reseñas",
    "avaliações",
    "条评价"
  ],
  "Carregando resultados": [
    "Loading results",
    "Cargando resultados",
    "A carregar resultados",
    "正在加载结果"
  ],
  "Falha ao carregar dados públicos": [
    "Failed to load public data",
    "Error al cargar datos públicos",
    "Falha ao carregar dados públicos",
    "公开数据加载失败"
  ],
  "Tentar novamente": [
    "Try again",
    "Intentar de nuevo",
    "Tentar novamente",
    "重试"
  ],
  "Sede não informada": [
    "Headquarters not provided",
    "Sede no indicada",
    "Sede não indicada",
    "未提供总部"
  ],
  "Cobertura não informada": [
    "Coverage not provided",
    "Cobertura no indicada",
    "Cobertura não indicada",
    "未提供覆盖范围"
  ],
  "UFs:": [
    "States:",
    "Estados:",
    "Estados:",
    "州："
  ],
  "Cidades:": [
    "Cities:",
    "Ciudades:",
    "Cidades:",
    "城市："
  ],
  "Declarada:": [
    "Declared:",
    "Declarada:",
    "Declarada:",
    "声明："
  ],
  "Reputação": [
    "Reputation",
    "Reputación",
    "Reputação",
    "信誉"
  ],
  "Ver perfil": [
    "View profile",
    "Ver perfil",
    "Ver perfil",
    "查看资料"
  ],
  "Origem:": [
    "Source:",
    "Origen:",
    "Origem:",
    "来源："
  ],
  "Atualizado em:": [
    "Updated at:",
    "Actualizado el:",
    "Atualizado em:",
    "更新时间："
  ],
  "Dados públicos declarados pelas empresas": [
    "Public data declared by companies",
    "Datos públicos declarados por las empresas",
    "Dados públicos declarados pelas empresas",
    "企业声明的公开数据"
  ],
  "Verificação cadastral da plataforma": [
    "Platform registration verification",
    "Verificación registral de la plataforma",
    "Verificação de registo da plataforma",
    "平台登记验证"
  ],
  "Agregado de avaliações aprovadas": [
    "Approved review aggregate",
    "Agregado de reseñas aprobadas",
    "Agregado de avaliações aprovadas",
    "已批准评价汇总"
  ],
  "Catálogo público Avalia Solar": [
    "Avalia Solar public catalog",
    "Catálogo público Avalia Solar",
    "Catálogo público Avalia Solar",
    "Avalia Solar 公开目录"
  ],
  "Fonte pública não especificada": [
    "Unspecified public source",
    "Fuente pública no especificada",
    "Fonte pública não especificada",
    "未指定公开来源"
  ],
  "Conteúdo no idioma original": [
    "Content in original language",
    "Contenido en idioma original",
    "Conteúdo no idioma original",
    "原始语言内容"
  ],
  "A ferramenta retornou um erro ao carregar os dados.": [
    "The tool returned an error while loading data.",
    "La herramienta devolvió un error al cargar datos.",
    "A ferramenta devolveu um erro ao carregar os dados.",
    "工具加载数据时返回错误。"
  ],
  "Consulta cancelada pelo usuário ou host.": [
    "Request cancelled by user or host.",
    "Consulta cancelada por el usuario o anfitrión.",
    "Consulta cancelada pelo utilizador ou anfitrião.",
    "用户或宿主取消查询。"
  ]
};
export function localize(locale: Locale, source: string): string {
  const index = LOCALES.indexOf(locale) - 1;
  if (index < 0 || !Object.prototype.hasOwnProperty.call(COPY, source)) return source;
  return COPY[source][index] || source;
}
export const LocaleContext = createContext<Locale>('pt-BR');
export function useWidgetCopy() {
  const locale = useContext(LocaleContext);
  return { locale, t: (source: string) => localize(locale, source) };
}
