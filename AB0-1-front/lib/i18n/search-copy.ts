import type { Locale } from './navigation';

const LOCALES: Locale[] = ['en', 'es', 'pt-PT', 'zh-CN'];
const COPY: Record<string, readonly string[]> = {
  "Produto": ["Product","Producto","Produto","产品"],
  "Marca não informada": ["Brand not provided","Marca no indicada","Marca não indicada","未提供品牌"],
  "Empresa verificada pelo Avalia Solar": ["Company verified by Avalia Solar","Empresa verificada por Avalia Solar","Empresa verificada pela Avalia Solar","企业已获 Avalia Solar 验证"],
  "Empresa verificada": ["Verified company","Empresa verificada","Empresa verificada","已验证企业"],
  "Verificado": ["Verified","Verificado","Verificado","已验证"],
  "avaliação da empresa": ["company review","reseña de la empresa","avaliação da empresa","企业评价"],
  "avaliações da empresa": ["company reviews","reseñas de la empresa","avaliações da empresa","企业评价"],
  "Sem avaliações da empresa": ["No company reviews","Sin reseñas de la empresa","Sem avaliações da empresa","暂无企业评价"],
  "A partir de": ["From","Desde","A partir de","起价"],
  "Preço sob consulta": ["Price on request","Precio a consultar","Preço sob consulta","价格面议"],
  "Ver detalhes": ["View details","Ver detalles","Ver detalhes","查看详情"],
  "avaliação": ["review","reseña","avaliação","条评价"],
  "avaliações": ["reviews","reseñas","avaliações","条评价"],
  "Sem avaliações": ["No reviews","Sin reseñas","Sem avaliações","暂无评价"],
  "Sem nota": ["Not rated","Sin valoración","Sem classificação","暂无评分"],
  "Descrição ainda não informada pela empresa.": ["The company has not provided a description yet.","La empresa aún no ha proporcionado una descripción.","A empresa ainda não forneceu uma descrição.","企业尚未提供简介。"],
  "Não informado": ["Not provided","No indicado","Não indicado","未提供"],
  "Fundada em {year}": ["Founded in {year}","Fundada en {year}","Fundada em {year}","成立于 {year} 年"],
  "Fundação não informada": ["Founding year not provided","Año de fundación no indicado","Ano de fundação não indicado","未提供成立年份"],
  "Fundação": ["Founded","Fundación","Fundação","成立年份"],
  "Sede": ["Headquarters","Sede","Sede","总部"],
  "Site oficial": ["Official website","Sitio web oficial","Site oficial","官方网站"],
  "Localização não informada": ["Location not provided","Ubicación no indicada","Localização não indicada","未提供地址"],
  "Localização não informada.": ["Location not provided.","Ubicación no indicada.","Localização não indicada.","未提供地址。"],
  "Unidade Principal / Sede": ["Main office / headquarters","Oficina principal / sede","Unidade principal / sede","主要办公地点／总部"],
  "Sede informada: {location}": ["Reported headquarters: {location}","Sede declarada: {location}","Sede indicada: {location}","申报总部：{location}"],
  "Consulte o perfil para conhecer os canais de contato disponíveis.": ["See the profile for available contact channels.","Consulta el perfil para conocer los canales de contacto disponibles.","Consulte o perfil para conhecer os canais de contacto disponíveis.","查看企业主页了解可用联系方式。"],
  "Cobertura: {value}": ["Coverage: {value}","Cobertura: {value}","Cobertura: {value}","覆盖范围：{value}"],
  "Respostas: {value}": ["Responses: {value}","Respuestas: {value}","Respostas: {value}","响应：{value}"],
  "Avaliar": ["Review","Evaluar","Avaliar","评价"],
  "Solicitar orçamento": ["Request a quote","Solicitar presupuesto","Pedir orçamento","请求报价"],
  "Orçamento": ["Quote","Presupuesto","Orçamento","报价"],
  "Ver avaliações {count}": ["View {count} reviews","Ver {count} reseñas","Ver avaliações {count}","查看 {count} 条评价"],
  "Ver {count}": ["View {count}","Ver {count}","Ver {count}","查看 {count}"],
  "Ver perfil": ["View profile","Ver perfil","Ver perfil","查看主页"],
  "Adicionado aos favoritos": ["Added to favorites","Añadido a favoritos","Adicionado aos favoritos","已添加到收藏"],
  "Removido dos favoritos": ["Removed from favorites","Eliminado de favoritos","Removido dos favoritos","已从收藏中移除"],
  "Não foi possível atualizar favoritos": ["Could not update favorites","No se pudieron actualizar los favoritos","Não foi possível atualizar os favoritos","无法更新收藏"],
  "Remover dos favoritos": ["Remove from favorites","Eliminar de favoritos","Remover dos favoritos","移除收藏"],
  "Adicionar aos favoritos": ["Add to favorites","Añadir a favoritos","Adicionar aos favoritos","添加收藏"],
  "{count} empresa encontrada": ["{count} company found","{count} empresa encontrada","{count} empresa encontrada","找到 {count} 家企业"],
  "{count} empresas encontradas": ["{count} companies found","{count} empresas encontradas","{count} empresas encontradas","找到 {count} 家企业"],
  "{count} produto encontrado": ["{count} product found","{count} producto encontrado","{count} produto encontrado","找到 {count} 件产品"],
  "{count} produtos encontrados": ["{count} products found","{count} productos encontrados","{count} produtos encontrados","找到 {count} 件产品"],
  "{count} avaliação": ["{count} review","{count} reseña","{count} avaliação","{count} 条评价"],
  "{count} avaliações": ["{count} reviews","{count} reseñas","{count} avaliações","{count} 条评价"],
  "Buscar empresas, produtos, categorias...": ["Search companies, products, categories...","Buscar empresas, productos, categorías...","Pesquisar empresas, produtos, categorias...","搜索企业、产品、分类…"],
  "Limpar busca": ["Clear search","Borrar búsqueda","Limpar pesquisa","清除搜索"],
  "Tente: painéis solares": ["Try: solar panels","Prueba: paneles solares","Experimente: painéis solares","试试：太阳能组件"],
  "Buscando resultados...": ["Searching...","Buscando resultados...","A pesquisar...","正在搜索…"],
  "Erro ao buscar resultados": ["Search failed","Error de búsqueda","Erro na pesquisa","搜索失败"],
  "Tente novamente em alguns instantes": ["Try again in a moment","Inténtalo de nuevo en unos instantes","Tente novamente dentro de instantes","请稍后重试"],
  "Não encontramos resultados para {query}": ["No results for {query}","No encontramos resultados para {query}","Não encontrámos resultados para {query}","未找到 {query} 的结果"],
  "Tente usar termos diferentes ou verifique a ortografia": ["Try different terms or check spelling","Prueba otros términos o revisa la ortografía","Experimente outros termos ou verifique a ortografia","尝试其他关键词或检查拼写"],
  "Categorias": ["Categories","Categorías","Categorias","分类"],
  "Artigos": ["Articles","Artículos","Artigos","文章"],
  "Artigo": ["Article","Artículo","Artigo","文章"],
  "Artigo informativo": ["Informational article","Artículo informativo","Artigo informativo","资讯文章"],
  "Ver todos os resultados": ["View all results","Ver todos los resultados","Ver todos os resultados","查看所有结果"],
  "Ver mais {count} {type}": ["View {count} more {type}","Ver {count} más de {type}","Ver mais {count} {type}","查看更多 {type}（{count}）"],
  "empresas": ["companies","empresas","empresas","企业"],
  "produtos": ["products","productos","produtos","产品"],
  "categorias": ["categories","categorías","categorias","分类"],
  "artigos": ["articles","artículos","artigos","文章"],
  "Busca no Avalia Solar": [
    "Search Avalia Solar",
    "Buscar en Avalia Solar",
    "Pesquisar na Avalia Solar",
    "搜索 Avalia Solar"
  ],
  "Encontre a empresa certa para seu projeto": [
    "Find the right company for your project",
    "Encuentra la empresa adecuada para tu proyecto",
    "Encontre a empresa certa para o seu projeto",
    "为您的项目寻找合适的企业"
  ],
  "Compare empresas, produtos e avaliações de energia solar e mobilidade elétrica.": [
    "Compare solar energy and electric mobility companies, products and reviews.",
    "Compara empresas, productos y reseñas de energía solar y movilidad eléctrica.",
    "Compare empresas, produtos e avaliações de energia solar e mobilidade elétrica.",
    "比较太阳能和电动出行企业、产品及评价。"
  ],
  "Buscar empresa, produto ou serviço": [
    "Search for a company, product or service",
    "Buscar empresa, producto o servicio",
    "Pesquisar empresa, produto ou serviço",
    "搜索企业、产品或服务"
  ],
  "Buscar empresa, produto ou serviço...": [
    "Search companies, products or services...",
    "Buscar empresas, productos o servicios...",
    "Pesquisar empresas, produtos ou serviços...",
    "搜索企业、产品或服务…"
  ],
  "Limpar termo da busca": [
    "Clear search term",
    "Borrar término de búsqueda",
    "Limpar termo de pesquisa",
    "清除搜索词"
  ],
  "CEP ou cidade": [
    "Postal code or city",
    "Código postal o ciudad",
    "Código postal ou cidade",
    "邮编或城市"
  ],
  "CEP ou cidade...": [
    "Postal code or city...",
    "Código postal o ciudad...",
    "Código postal ou cidade...",
    "邮编或城市…"
  ],
  "Buscar": [
    "Search",
    "Buscar",
    "Pesquisar",
    "搜索"
  ],
  "Energia Solar Residencial": [
    "Residential solar energy",
    "Energía solar residencial",
    "Energia solar residencial",
    "户用太阳能"
  ],
  "Energia Solar Comercial": [
    "Commercial solar energy",
    "Energía solar comercial",
    "Energia solar comercial",
    "商用太阳能"
  ],
  "Baterias e Armazenamento": [
    "Batteries and storage",
    "Baterías y almacenamiento",
    "Baterias e armazenamento",
    "电池与储能"
  ],
  "Inversores Solares": [
    "Solar inverters",
    "Inversores solares",
    "Inversores solares",
    "光伏逆变器"
  ],
  "Carregadores Veiculares": [
    "EV chargers",
    "Cargadores para vehículos",
    "Carregadores de veículos",
    "电动汽车充电桩"
  ],
  "Manutenção e Suporte": [
    "Maintenance and support",
    "Mantenimiento y soporte",
    "Manutenção e apoio",
    "维护与支持"
  ],
  "Todos": [
    "All",
    "Todos",
    "Todos",
    "全部"
  ],
  "Empresas": [
    "Companies",
    "Empresas",
    "Empresas",
    "企业"
  ],
  "Produtos": [
    "Products",
    "Productos",
    "Produtos",
    "产品"
  ],
  "Avaliações": [
    "Reviews",
    "Reseñas",
    "Avaliações",
    "评价"
  ],
  "Tipos de resultado": [
    "Result types",
    "Tipos de resultado",
    "Tipos de resultado",
    "结果类型"
  ],
  "Breadcrumb": [
    "Breadcrumb",
    "Ruta de navegación",
    "Percurso de navegação",
    "面包屑导航"
  ],
  "Início": [
    "Home",
    "Inicio",
    "Início",
    "首页"
  ],
  "Busca": [
    "Search",
    "Búsqueda",
    "Pesquisa",
    "搜索"
  ],
  "Resultados para “{query}”": [
    "Results for “{query}”",
    "Resultados para «{query}»",
    "Resultados para «{query}»",
    "“{query}”的搜索结果"
  ],
  "Todos os resultados": [
    "All results",
    "Todos los resultados",
    "Todos os resultados",
    "所有结果"
  ],
  "Ordenar por:": [
    "Sort by:",
    "Ordenar por:",
    "Ordenar por:",
    "排序："
  ],
  "Ordenar resultados": [
    "Sort results",
    "Ordenar resultados",
    "Ordenar resultados",
    "排序结果"
  ],
  "Relevância": [
    "Relevance",
    "Relevancia",
    "Relevância",
    "相关性"
  ],
  "Melhor avaliação": [
    "Highest rating",
    "Mejor valoración",
    "Melhor avaliação",
    "评分最高"
  ],
  "Menor preço": [
    "Lowest price",
    "Menor precio",
    "Preço mais baixo",
    "价格最低"
  ],
  "Maior preço": [
    "Highest price",
    "Mayor precio",
    "Preço mais alto",
    "价格最高"
  ],
  "Nenhum resultado encontrado": [
    "No results found",
    "No se encontraron resultados",
    "Não foram encontrados resultados",
    "未找到结果"
  ],
  "Tente ajustar os filtros ou buscar por outro termo.": [
    "Try adjusting filters or searching for another term.",
    "Intenta ajustar los filtros o buscar otro término.",
    "Experimente ajustar os filtros ou pesquisar outro termo.",
    "尝试调整筛选条件或搜索其他关键词。"
  ],
  "Limpar filtros": [
    "Clear filters",
    "Borrar filtros",
    "Limpar filtros",
    "清除筛选"
  ],
  "Explorar empresas": [
    "Explore companies",
    "Explorar empresas",
    "Explorar empresas",
    "浏览企业"
  ],
  "Filtros": [
    "Filters",
    "Filtros",
    "Filtros",
    "筛选"
  ],
  "Tipo de resultado": [
    "Result type",
    "Tipo de resultado",
    "Tipo de resultado",
    "结果类型"
  ],
  "Categoria": [
    "Category",
    "Categoría",
    "Categoria",
    "分类"
  ],
  "Todas": [
    "All",
    "Todas",
    "Todas",
    "全部"
  ],
  "Marca": [
    "Brand",
    "Marca",
    "Marca",
    "品牌"
  ],
  "Todas as marcas": [
    "All brands",
    "Todas las marcas",
    "Todas as marcas",
    "所有品牌"
  ],
  "Cidade / UF": [
    "City / state",
    "Ciudad / estado",
    "Cidade / estado",
    "城市／州"
  ],
  "Digite uma cidade ou UF": [
    "Enter a city or state",
    "Introduce una ciudad o estado",
    "Introduza uma cidade ou estado",
    "输入城市或州"
  ],
  "Faixa de preço": [
    "Price range",
    "Rango de precios",
    "Intervalo de preços",
    "价格区间"
  ],
  "Todas as faixas": [
    "All ranges",
    "Todos los rangos",
    "Todos os intervalos",
    "所有区间"
  ],
  "Até R$ 1.000": [
    "Up to R$ 1,000",
    "Hasta R$ 1.000",
    "Até R$ 1.000",
    "不超过 R$ 1,000"
  ],
  "R$ 1.000 a R$ 3.000": [
    "R$ 1,000 to R$ 3,000",
    "R$ 1.000 a R$ 3.000",
    "R$ 1.000 a R$ 3.000",
    "R$ 1,000 至 R$ 3,000"
  ],
  "R$ 3.000 a R$ 5.000": [
    "R$ 3,000 to R$ 5,000",
    "R$ 3.000 a R$ 5.000",
    "R$ 3.000 a R$ 5.000",
    "R$ 3,000 至 R$ 5,000"
  ],
  "Acima de R$ 5.000": [
    "Above R$ 5,000",
    "Más de R$ 5.000",
    "Acima de R$ 5.000",
    "超过 R$ 5,000"
  ],
  "Apenas verificados": [
    "Verified only",
    "Solo verificados",
    "Apenas verificados",
    "仅已验证"
  ],
  "Aplicar filtros": [
    "Apply filters",
    "Aplicar filtros",
    "Aplicar filtros",
    "应用筛选"
  ],
  "Paginação de empresas": [
    "Company pagination",
    "Paginación de empresas",
    "Paginação de empresas",
    "企业分页"
  ],
  "Nenhuma empresa encontrada": [
    "No companies found",
    "No se encontraron empresas",
    "Não foram encontradas empresas",
    "未找到企业"
  ],
  "Páginas de empresas": [
    "Company pages",
    "Páginas de empresas",
    "Páginas de empresas",
    "企业页面"
  ],
  "Página anterior": [
    "Previous page",
    "Página anterior",
    "Página anterior",
    "上一页"
  ],
  "Anterior": [
    "Previous",
    "Anterior",
    "Anterior",
    "上一页"
  ],
  "Próxima página": [
    "Next page",
    "Página siguiente",
    "Página seguinte",
    "下一页"
  ],
  "Próxima": [
    "Next",
    "Siguiente",
    "Seguinte",
    "下一页"
  ],
  "Página {page}": [
    "Page {page}",
    "Página {page}",
    "Página {page}",
    "第 {page} 页"
  ],
  "{page} de {total}": [
    "{page} of {total}",
    "{page} de {total}",
    "{page} de {total}",
    "第 {page} 页，共 {total} 页"
  ],
  "Resultados por página": [
    "Results per page",
    "Resultados por página",
    "Resultados por página",
    "每页结果数"
  ],
  "Mostrando {start}–{end} de {total} empresas": [
    "Showing {start}–{end} of {total} companies",
    "Mostrando {start}–{end} de {total} empresas",
    "A mostrar {start}–{end} de {total} empresas",
    "显示 {start}–{end}，共 {total} 家企业"
  ],
  "Atualizando resultados…": [
    "Updating results…",
    "Actualizando resultados…",
    "A atualizar resultados…",
    "正在更新结果…"
  ],
  "Tentar novamente": [
    "Try again",
    "Intentar de nuevo",
    "Tentar novamente",
    "重试"
  ],
  "Refine sua busca": [
    "Refine your search",
    "Refina tu búsqueda",
    "Refine a sua pesquisa",
    "优化搜索"
  ],
  "Filtrar resultados": [
    "Filter results",
    "Filtrar resultados",
    "Filtrar resultados",
    "筛选结果"
  ],
  "Ver todas as empresas": [
    "View all companies",
    "Ver todas las empresas",
    "Ver todas as empresas",
    "查看所有企业"
  ],
  "Ver todos os produtos": [
    "View all products",
    "Ver todos los productos",
    "Ver todos os produtos",
    "查看所有产品"
  ],
  "Ver todas as avaliações": [
    "View all reviews",
    "Ver todas las reseñas",
    "Ver todas as avaliações",
    "查看所有评价"
  ],
  "Marcas disponíveis": [
    "Available brands",
    "Marcas disponibles",
    "Marcas disponíveis",
    "可用品牌"
  ],
  "Categorias disponíveis": [
    "Available categories",
    "Categorías disponibles",
    "Categorias disponíveis",
    "可用分类"
  ],
  "Categorias e conteúdos relacionados": [
    "Related categories and content",
    "Categorías y contenidos relacionados",
    "Categorias e conteúdos relacionados",
    "相关分类与内容"
  ],
  "Não encontrou o que procura?": [
    "Can't find what you need?",
    "¿No encuentras lo que buscas?",
    "Não encontrou o que procura?",
    "没有找到所需内容？"
  ],
  "Explore empresas verificadas ou solicite uma indicação para sua necessidade.": [
    "Explore verified companies or request a recommendation for your needs.",
    "Explora empresas verificadas o solicita una recomendación para tus necesidades.",
    "Explore empresas verificadas ou solicite uma recomendação para as suas necessidades.",
    "浏览已验证企业或请求符合您需求的推荐。"
  ],
  "Solicitar indicação": [
    "Request a recommendation",
    "Solicitar recomendación",
    "Solicitar recomendação",
    "请求推荐"
  ],
  "Não foi possível realizar a busca.": [
    "Could not complete the search.",
    "No se pudo realizar la búsqueda.",
    "Não foi possível efetuar a pesquisa.",
    "无法完成搜索。"
  ],
  "Alguns resultados ou páginas de destino podem estar em português do Brasil.": [
    "Some results or destination pages may be in Brazilian Portuguese.",
    "Algunos resultados o páginas de destino pueden estar en portugués de Brasil.",
    "Alguns resultados ou páginas de destino podem estar em português do Brasil.",
    "部分结果或目标页面可能仅提供巴西葡萄牙语。"
  ]
};

export function searchText(locale: Locale, source: string, values: Record<string, string> = {}): string {
  const index = LOCALES.indexOf(locale);
  const text = index >= 0 && Object.prototype.hasOwnProperty.call(COPY, source) ? COPY[source][index] : source;
  return text.replace(/\{(\w+)\}/g, (match, key: string) => Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match);
}
