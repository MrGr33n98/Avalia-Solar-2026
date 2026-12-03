import type { Locale } from './navigation';

const TARGETS: readonly Locale[] = ['en', 'es', 'pt-PT', 'zh-CN'];

const COPY: Record<string, readonly [string, string, string, string]> = {
  // HomeCompaniesRail (pagination, filters, cards)
  'Anterior': ['Previous', 'Anterior', 'Anterior', '上一页'],
  'Próxima': ['Next', 'Siguiente', 'Seguinte', '下一页'],
  'Página anterior': ['Previous page', 'Página anterior', 'Página anterior', '上一页'],
  'Próxima página': ['Next page', 'Página siguiente', 'Página seguinte', '下一页'],
  'Navegação entre páginas de empresas em destaque': [
    'Featured companies pagination',
    'Navegación de páginas de empresas destacadas',
    'Navegação de páginas de empresas em destaque',
    '精选企业分页导航',
  ],
  'Página': ['Page', 'Página', 'Página', '第'],
  'de': ['of', 'de', 'de', '页，共'],
  'empresa': ['company', 'empresa', 'empresa', '家企业'],
  'empresas': ['companies', 'empresas', 'empresas', '家企业'],
  'Ver todas': ['View all', 'Ver todas', 'Ver todas', '查看全部'],
  'Filtros geográficos': ['Location filters', 'Filtros de ubicación', 'Filtros geográficos', '地区筛选'],
  'Filtrar empresas': ['Filter companies', 'Filtrar empresas', 'Filtrar empresas', '筛选企业'],
  'Limpar cidade': ['Clear city', 'Limpiar ciudad', 'Limpar cidade', '清除城市'],
  'Carregando empresas…': ['Loading companies…', 'Cargando empresas…', 'A carregar empresas…', '正在加载企业…'],
  'Ver perfil de {name}': ['View {name} profile', 'Ver perfil de {name}', 'Ver perfil de {name}', '查看 {name} 主页'],
  'Logotipo {name}': ['{name} logo', 'Logotipo de {name}', 'Logótipo {name}', '{name} 标志'],
  'Logotipo não informado': ['Logo not provided', 'Logotipo no disponible', 'Logótipo não indicado', '未提供标志'],
  'Empresas em destaque': ['Featured companies', 'Empresas destacadas', 'Empresas em destaque', '精选企业'],
  'Atuação nacional': ['Nationwide coverage', 'Cobertura nacional', 'Atuação nacional', '覆盖全国'],
  'Atende {state}': ['Serves {state}', 'Atiende {state}', 'Atende {state}', '服务 {state}'],
  'Sede em {location} • Atende {state}': [
    'HQ in {location} • Serves {state}',
    'Sede en {location} • Atiende {state}',
    'Sede em {location} • Atende {state}',
    '总部位于 {location} • 服务 {state}',
  ],
  'Patrocinado': ['Sponsored', 'Patrocinado', 'Patrocinado', '赞助'],
  'Selecionar estado': ['Select state', 'Seleccionar estado', 'Selecionar estado', '选择州'],
  'Selecionar cidade': ['Select city', 'Seleccionar ciudad', 'Selecionar cidade', '选择城市'],
  'UF': ['State', 'Estado', 'Estado', '州'],
  'Estado': ['State', 'Estado', 'Estado', '州'],
  'Cidade': ['City', 'Ciudad', 'Cidade', '城市'],
  'Alternar modo de visualização': [
    'Switch view mode',
    'Cambiar modo de visualización',
    'Alternar modo de visualização',
    '切换视图模式',
  ],
  'Escolha o estado e a cidade da sede cadastrada.': [
    'Choose the state and city of the company headquarters.',
    'Elige el estado y la ciudad de la sede registrada.',
    'Escolha o estado e a cidade da sede registada.',
    '选择企业注册总部所在的州与城市。',
  ],
  'Carregando…': ['Loading…', 'Cargando…', 'A carregar…', '加载中…'],
  'Todas as cidades': ['All cities', 'Todas las ciudades', 'Todas as cidades', '全部城市'],
  'Não foi possível carregar as cidades.': [
    'Could not load cities.',
    'No se pudieron cargar las ciudades.',
    'Não foi possível carregar as cidades.',
    '无法加载城市列表。',
  ],
  'Tentar carregar cidades novamente': [
    'Retry loading cities',
    'Reintentar cargar ciudades',
    'Tentar carregar cidades novamente',
    '重新加载城市',
  ],
  'Nenhuma cidade cadastrada para este estado.': [
    'No cities listed for this state.',
    'No hay ciudades registradas para este estado.',
    'Nenhuma cidade registada para este estado.',
    '该州暂无已登记城市。',
  ],
  'Resultados pela sede cadastrada da empresa.': [
    'Results filtered by registered company headquarters.',
    'Resultados según la sede registrada de la empresa.',
    'Resultados filtrados pela sede registada da empresa.',
    '按企业注册总部所在地筛选结果。',
  ],
  'Aplicar filtros': ['Apply filters', 'Aplicar filtros', 'Aplicar filtros', '应用筛选'],
  'Nenhuma empresa encontrada nesta localização. Altere os filtros.': [
    'No companies found in this location. Try adjusting your filters.',
    'No se encontraron empresas en esta ubicación. Ajusta los filtros.',
    'Nenhuma empresa encontrada nesta localização. Altere os filtros.',
    '该地区暂未找到匹配企业，请调整筛选条件。',
  ],
  'Ainda não há empresas com sede cadastrada em {region}. Exibindo empresas em destaque com atuação nacional.': [
    'No companies headquartered in {region} yet. Showing featured companies with nationwide coverage.',
    'Aún no hay empresas con sede registrada en {region}. Mostrando empresas destacadas con cobertura nacional.',
    'Ainda não existem empresas com sede registada em {region}. A mostrar empresas em destaque com atuação nacional.',
    '{region} 暂无本地总部入驻企业，正在展示全国覆盖的精选企业。',
  ],
  'Não foi possível carregar empresas para {location}.': [
    'Could not load companies for {location}.',
    'No se pudieron cargar las empresas para {location}.',
    'Não foi possível carregar empresas para {location}.',
    '无法加载 {location} 的企业列表。',
  ],

  // DecisionTransparency (Hero + 6 Benefits Carousel)
  'Decisão com transparência': [
    'Transparent decision-making',
    'Decisiones con transparencia',
    'Decisão com transparência',
    '透明决策',
  ],
  'Encontre as melhores empresas para energia solar e mobilidade elétrica': [
    'Find the best solar energy and EV charging companies',
    'Encuentra las mejores empresas de energía solar y movilidad eléctrica',
    'Encontre as melhores empresas de energia solar e mobilidade elétrica',
    '精选优质太阳能与电动出行服务商',
  ],
  'Compare empresas, veja avaliações reais e escolha com segurança a solução ideal para o seu projeto ou veículo.': [
    'Compare providers, read verified customer reviews, and confidently choose the right solution for your property or electric vehicle.',
    'Compara empresas, consulta reseñas reales y elige con confianza la solución ideal para tu proyecto o vehículo eléctrico.',
    'Compare empresas, consulte avaliações reais e escolha com segurança a solução ideal para o seu projeto ou veículo.',
    '对比服务商资质与真实用户评价，安心选择最适合您项目或电动车的清洁能源方案。',
  ],
  'Encontre as melhores empresas de energia solar e mobilidade elétrica no Brasil': [
    'Find top solar energy and electric mobility companies',
    'Encuentra las mejores empresas de energía solar y movilidad eléctrica',
    'Encontre as melhores empresas de energia solar e mobilidade elétrica',
    '发现优质太阳能与电动出行企业',
  ],
  'Animação expositor flutuante': [
    'Floating showcase animation',
    'Animación de expositor flotante',
    'Animação de expositor flutuante',
    '悬浮展示动画',
  ],
  'carrossel': ['carousel', 'carrusel', 'carrossel', '轮播'],
  'Benefícios da plataforma': [
    'Platform benefits',
    'Beneficios de la plataforma',
    'Benefícios da plataforma',
    '平台核心优势',
  ],
  'Benefício {index} de {total}': [
    'Benefit {index} of {total}',
    'Beneficio {index} de {total}',
    'Benefício {index} de {total}',
    '优势 {index} / {total}',
  ],

  // Categories Section & LandingCategoryCard
  'Encontre o especialista certo': [
    'Find the right specialist',
    'Encuentra al especialista ideal',
    'Encontre o especialista certo',
    '匹配专业服务商',
  ],
  'Soluções por categoria': [
    'Solutions by category',
    'Soluciones por categoría',
    'Soluções por categoria',
    '按品类探索方案',
  ],
  'Escolha uma necessidade para ver empresas especializadas, avaliações e áreas de atendimento.': [
    'Pick a category to explore specialized providers, verified reviews, and service areas.',
    'Elige una necesidad para ver empresas especializadas, reseñas y zonas de cobertura.',
    'Escolha uma necessidade para ver empresas especializadas, avaliações e áreas de cobertura.',
    '选择您的应用场景，查看专业服务商、真实评价及覆盖区域。',
  ],
  'Nenhuma categoria encontrada.': [
    'No categories found.',
    'No se encontraron categorías.',
    'Nenhuma categoria encontrada.',
    '未找到相关分类。',
  ],
  'Categorias de contingência exibidas devido à indisponibilidade temporária da API.': [
    'Showing fallback categories while the API is temporarily unavailable.',
    'Mostrando categorías de respaldo por indisponibilidad temporal de la API.',
    'Categorias de contingência apresentadas devido a indisponibilidade temporária da API.',
    'API 暂时不可用，当前显示备用分类。',
  ],
  'Compare empresas especializadas e encontre a solução adequada ao seu projeto.': [
    'Compare specialized companies and find the right solution for your project.',
    'Compara empresas especializadas y encuentra la solución adecuada para tu proyecto.',
    'Compare empresas especializadas e encontre a solução adequada ao seu projeto.',
    '对比专业服务商，为您的项目找到理想方案。',
  ],
  'Ver empresas': ['View companies', 'Ver empresas', 'Ver empresas', '查看企业'],
  'Explorar': ['Explore', 'Explorar', 'Explorar', '探索'],

  // HomeSolutionsRail
  'Tipos de solução': ['Solution types', 'Tipos de solución', 'Tipos de solução', '方案类型'],
  'Ver soluções anteriores': ['Previous solutions', 'Ver soluciones anteriores', 'Ver soluções anteriores', '查看上一组方案'],
  'Ver próximas soluções': ['Next solutions', 'Ver siguientes soluciones', 'Ver soluções seguintes', '查看下一组方案'],

  // RecommendedCompaniesSection & RecommendedCompanyCard
  'Seleção Contextual': ['Contextual Picks', 'Selección Contextual', 'Seleção Contextual', '智能推荐'],
  'Dados reais da plataforma': ['Verified platform data', 'Datos reales de la plataforma', 'Dados reais da plataforma', '平台真实数据'],
  'Empresas recomendadas para você': [
    'Recommended companies for you',
    'Empresas recomendadas para ti',
    'Empresas recomendadas para si',
    '为您推荐的优质企业',
  ],
  'Perfis em destaque com sinais de reputação e cobertura para': [
    'Featured profiles with reputation signals and coverage for',
    'Perfiles destacados con señales de reputación y cobertura para',
    'Perfis em destaque com sinais de reputação e cobertura para',
    '具备口碑指标与服务覆盖的精选企业：',
  ],
  'Perfis em destaque com sinais de reputação, verificação, localização e atendimento.': [
    'Featured profiles with reputation, verification, location, and service signals.',
    'Perfiles destacados con señales de reputación, verificación, ubicación y atención.',
    'Perfis em destaque com sinais de reputação, verificação, localização e atendimento.',
    '汇聚口碑评分、资质认证、地域与响应能力的精选企业。',
  ],
  'sua região': ['your region', 'tu región', 'a sua região', '您所在地区'],
  'Visualização em grade': ['Grid view', 'Vista en cuadrícula', 'Vista em grelha', '网格视图'],
  'Visualização em lista': ['List view', 'Vista en lista', 'Vista em lista', '列表视图'],
  'Ver todas as empresas': ['View all companies', 'Ver todas las empresas', 'Ver todas as empresas', '查看全部企业'],
  'Filtro por segmento': ['Filter by segment', 'Filtrar por segmento', 'Filtrar por segmento', '按领域筛选'],
  'Todas': ['All', 'Todas', 'Todas', '全部'],
  'Instaladores': ['Installers', 'Instaladores', 'Instaladores', '安装商'],
  'Equipamentos': ['Equipment', 'Equipos', 'Equipamentos', '设备供应'],
  'Financiamento': ['Financing', 'Financiación', 'Financiamento', '金融分期'],
  'Mobilidade': ['EV Mobility', 'Movilidad', 'Mobilidade', '电动出行'],
  'Não foi possível carregar as recomendações': [
    'Unable to load recommendations',
    'No se pudieron cargar las recomendaciones',
    'Não foi possível carregar as recomendações',
    '无法加载推荐企业',
  ],
  'Ocorreu uma falha ao conectar com o serviço contextual.': [
    'Failed to reach the recommendation service.',
    'Ocurrió un error al conectar con el servicio contextual.',
    'Ocorreu uma falha ao ligar ao serviço contextual.',
    '连接智能推荐服务失败。',
  ],
  'Tentar novamente': ['Try again', 'Intentar de nuevo', 'Tentar novamente', '重试'],
  'Nenhuma empresa encontrada neste segmento': [
    'No companies found in this segment',
    'No se encontraron empresas en este segmento',
    'Nenhuma empresa encontrada neste segmento',
    '该领域暂无匹配企业',
  ],
  'Nenhuma empresa em destaque encontrada.': [
    'No featured companies found.',
    'No se encontraron empresas destacadas.',
    'Nenhuma empresa em destaque encontrada.',
    '暂无精选企业。',
  ],
  'Tente alternar a aba de filtro para visualizar outras categorias disponíveis.': [
    'Try switching the filter tab to explore other available categories.',
    'Prueba cambiar la pestaña de filtro para ver otras categorías disponibles.',
    'Experimente alternar o separador de filtro para ver outras categorias disponíveis.',
    '请尝试切换筛选标签以查看其他品类。',
  ],
  'Sem avaliações': ['No reviews yet', 'Sin reseñas', 'Sem avaliações', '暂无评价'],
  'Avaliação': ['Rating', 'Calificación', 'Avaliação', '评分'],
  'Avaliação ({count})': ['Rating ({count})', 'Calificación ({count})', 'Avaliação ({count})', '评分 ({count})'],
  'Tempo de resposta não informado': ['Response time N/A', 'Tiempo de respuesta no informado', 'Tempo de resposta não indicado', '暂未公布响应时间'],
  'Resposta média': ['Avg. response', 'Respuesta media', 'Resposta média', '平均响应'],
  'Não informado': ['Not listed', 'No informado', 'Não indicado', '未公布'],
  'Projetos': ['Projects', 'Proyectos', 'Projetos', '项目数'],
  'Solicitar orçamento': ['Request quote', 'Solicitar presupuesto', 'Pedir orçamento', '获取报价'],
  'Ver perfil': ['View profile', 'Ver perfil', 'Ver perfil', '查看主页'],

  // HomeComparisonPreview
  'Comparação transparente': ['Transparent comparison', 'Comparación transparente', 'Comparação transparente', '透明对比'],
  'Compare empresas lado a lado': [
    'Compare companies side by side',
    'Compara empresas lado a lado',
    'Compare empresas lado a lado',
    '多维度并排对比企业',
  ],
  'Reputação, resposta e cobertura usando os mesmos critérios para todas.': [
    'Reputation, response time, and service coverage evaluated with the same criteria for every provider.',
    'Reputación, respuesta y cobertura evaluadas con los mismos criterios para todas.',
    'Reputação, resposta e cobertura avaliadas segundo os mesmos critérios para todas.',
    '采用统一标准对比各服务商的口碑、响应速度与服务覆盖。',
  ],
  'Comparação de empresas com rolagem horizontal no celular': [
    'Side-by-side company comparison with horizontal scroll on mobile',
    'Comparación de empresas con desplazamiento horizontal en móvil',
    'Comparação de empresas com deslocamento horizontal em telemóvel',
    '支持移动端横向滑动的企业对比表',
  ],
  'Critério': ['Criteria', 'Criterio', 'Critério', '对比维度'],
  'Reputação': ['Reputation', 'Reputación', 'Reputação', '口碑评分'],
  'Média de avaliações de clientes': ['Average customer review score', 'Promedio de reseñas de clientes', 'Média de avaliações de clientes', '客户评价均分'],
  'Verificação': ['Verification', 'Verificación', 'Verificação', '资质认证'],
  'Documentos e dados conferidos': ['Checked documents & business data', 'Documentos y datos verificados', 'Documentos e dados verificados', '已核验企业资料'],
  'Resposta': ['Response', 'Respuesta', 'Resposta', '响应'],
  'Tempo de resposta': ['Response time', 'Tiempo de respuesta', 'Tempo de resposta', '响应时间'],
  'Média para primeiro contato': ['Average time to first reply', 'Promedio para el primer contacto', 'Média para o primeiro contacto', '首次回复平均耗时'],
  'Média para 1º contato': ['Avg. first reply', 'Media para 1.er contacto', 'Média para 1.º contacto', '首次回复均时'],
  'Cobertura': ['Coverage', 'Cobertura', 'Cobertura', '覆盖区域'],
  'Onde a empresa atua': ['Where the company operates', 'Dónde opera la empresa', 'Onde a empresa atua', '企业服务区域'],
  'Projetos concluídos': ['Completed projects', 'Proyectos completados', 'Projetos concluídos', '已完成项目'],
  'Garantia': ['Warranty', 'Garantía', 'Garantia', '质保'],
  'Tempo de garantia médio': ['Average warranty period', 'Tiempo medio de garantía', 'Período médio de garantia', '平均质保年限'],
  'Garantia média': ['Avg. warranty', 'Garantía media', 'Garantia média', '平均质保'],
  'Melhor avaliada': ['Top rated', 'Mejor valorada', 'Melhor avaliada', '最高评分'],
  'Em análise': ['Under review', 'En revisión', 'Em análise', '审核中'],
  'Análise': ['Review', 'Revisión', 'Análise', '审核中'],
  'Sem nota': ['Unrated', 'Sin nota', 'Sem nota', '暂无评分'],
  '({count} avaliações)': ['({count} reviews)', '({count} reseñas)', '({count} avaliações)', '（{count} 条评价）'],
  'Baseada em {count} avaliações': ['Based on {count} reviews', 'Basada en {count} reseñas', 'Baseada em {count} avaliações', '基于 {count} 条评价'],
  'Ainda sem avaliações': ['No reviews yet', 'Aún sin reseñas', 'Ainda sem avaliações', '暂无评价'],
  'Documentos verificados': ['Verified documents', 'Documentos verificados', 'Documentos verificados', '资料已认证'],
  'Documentos em verificação': ['Verification in progress', 'Documentos en verificación', 'Documentos em verificação', '资料核验中'],
  'Consultar': ['On request', 'Consultar', 'Sob consulta', '请咨询'],
  'Rápido': ['Fast', 'Rápido', 'Rápido', '快速'],
  'Médio': ['Average', 'Medio', 'Médio', '中等'],
  '{warranty} anos': ['{warranty} yrs', '{warranty} años', '{warranty} anos', '{warranty} 年'],
  'Ver': ['View', 'Ver', 'Ver', '查看'],
  'Ver perfil da empresa': ['View company profile', 'Ver perfil de la empresa', 'Ver perfil da empresa', '查看企业主页'],
  'Dica Avalia Solar:': ['Avalia Solar tip:', 'Consejo de Avalia Solar:', 'Dica Avalia Solar:', 'Avalia Solar 提示：'],
  'Compare todos os critérios e escolha a empresa que melhor atende às suas necessidades.': [
    'Compare every criterion side by side and choose the provider that best fits your needs.',
    'Compara todos los criterios y elige la empresa que mejor se adapte a tus necesidades.',
    'Compare todos os critérios e escolha a empresa que melhor responde às suas necessidades.',
    '综合对比各项指标，选择最贴合您实际需求的服务商。',
  ],
  'Não encontrou o que procura?': [
    "Didn't find what you're looking for?",
    '¿No encontraste lo que buscas?',
    'Não encontrou o que procura?',
    '未找到合适方案？',
  ],
  'Orçamento': ['Get a quote', 'Presupuesto', 'Orçamento', '获取报价'],

  // Bottom Conversion Banner & FAQ
  'Perguntas Frequentes': ['Frequently Asked Questions', 'Preguntas frecuentes', 'Perguntas Frequentes', '常见问题'],
  'Respostas objetivas para comparar empresas e entender seu projeto antes de contratar.': [
    'Clear answers to help you compare providers and plan your solar project before signing.',
    'Respuestas claras para comparar empresas y entender tu proyecto antes de contratar.',
    'Respostas objetivas para comparar empresas e planear o seu projeto antes de contratar.',
    '简明解答常见问题，助您在签约前充分了解方案并对比服务商。',
  ],
  'Próximo passo seguro': ['Safe next step', 'Próximo paso seguro', 'Próximo passo seguro', '安心迈出下一步'],
  'Faça a escolha certa para o seu': [
    'Make the right choice for your',
    'Toma la mejor decisión para tu',
    'Faça a escolha certa para o seu',
    '为您的项目做出明智选择：',
  ],
  'projeto solar': ['solar project', 'proyecto solar', 'projeto solar', '太阳能方案'],
  'Empresas verificadas': ['Verified companies', 'Empresas verificadas', 'Empresas verificadas', '认证企业'],
  'Comparação sem compromisso': ['No-obligation comparison', 'Comparación sin compromiso', 'Comparação sem compromisso', '免费对比，无任何捆绑'],

  // ComparisonToggleButton tooltips
  'Remover {name} da comparação': [
    'Remove {name} from comparison',
    'Quitar {name} de la comparación',
    'Remover {name} da comparação',
    '从对比中移除 {name}',
  ],
  'Limite máximo de empresas atingido ({count}/{max})': [
    'Maximum companies reached ({count}/{max})',
    'Límite máximo de empresas alcanzado ({count}/{max})',
    'Limite máximo de empresas atingido ({count}/{max})',
    '已达最大对比数量（{count}/{max}）',
  ],
  'Adicionar {name} à comparação': [
    'Add {name} to comparison',
    'Añadir {name} a la comparación',
    'Adicionar {name} à comparação',
    '将 {name} 加入对比',
  ],
};

export type HomeFeature = {
  title: string;
  description: string;
  image: string;
};

export const HOME_FEATURES_BY_LOCALE: Record<Locale, readonly HomeFeature[]> = {
  'pt-BR': [
    {
      title: 'Energia limpa e inteligente',
      description: 'Conectamos você às melhores empresas de energia solar e mobilidade elétrica.',
      image: '/assets/energia-limpa-inteligente.png',
    },
    {
      title: 'Empresas verificadas',
      description: 'Compare fornecedores com dados, reputação e área de atendimento validados.',
      image: '/assets/empresas-verificadas.png',
    },
    {
      title: 'Mobilidade elétrica na prática',
      description: 'Encontre empresas para wallbox, carregadores, frotas e infraestrutura de recarga.',
      image: '/assets/mobilidade-eletrica-na-pratica.png',
    },
    {
      title: 'Energia solar para sua casa',
      description: 'Veja instaladores, avaliações e soluções solares para reduzir sua conta de luz.',
      image: '/assets/energia-solar-para-sua-casa.png',
    },
    {
      title: 'Soluções para empresas',
      description: 'Compare projetos comerciais, industriais, baterias, manutenção e atendimento especializado.',
      image: '/assets/solucoes-para-empresas.png',
    },
    {
      title: 'Decisão com mais segurança',
      description: 'Use avaliações reais, critérios claros e comparações para escolher melhor antes de contratar.',
      image: '/assets/decisao-com-mais-seguranca.png',
    },
  ],
  en: [
    {
      title: 'Clean, smart energy',
      description: 'We connect you with top-rated solar energy and EV charging companies.',
      image: '/assets/energia-limpa-inteligente.png',
    },
    {
      title: 'Verified companies',
      description: 'Compare providers with validated business records, reputation, and service coverage.',
      image: '/assets/empresas-verificadas.png',
    },
    {
      title: 'Practical EV mobility',
      description: 'Find specialists for home wallboxes, commercial chargers, fleets, and charging networks.',
      image: '/assets/mobilidade-eletrica-na-pratica.png',
    },
    {
      title: 'Solar power for your home',
      description: 'Explore vetted installers, customer reviews, and residential solar systems to cut your power bill.',
      image: '/assets/energia-solar-para-sua-casa.png',
    },
    {
      title: 'Commercial & industrial solutions',
      description: 'Compare C&I EPCs, energy storage batteries, maintenance, and dedicated engineering support.',
      image: '/assets/solucoes-para-empresas.png',
    },
    {
      title: 'Choose with confidence',
      description: 'Rely on real customer reviews, clear criteria, and side-by-side comparisons before signing.',
      image: '/assets/decisao-com-mais-seguranca.png',
    },
  ],
  es: [
    {
      title: 'Energía limpia e inteligente',
      description: 'Te conectamos con las mejores empresas de energía solar y movilidad eléctrica.',
      image: '/assets/energia-limpa-inteligente.png',
    },
    {
      title: 'Empresas verificadas',
      description: 'Compara proveedores con datos, reputación y cobertura de servicio validados.',
      image: '/assets/empresas-verificadas.png',
    },
    {
      title: 'Movilidad eléctrica en la práctica',
      description: 'Encuentra empresas de wallbox, cargadores, flotas e infraestructura de recarga.',
      image: '/assets/mobilidade-eletrica-na-pratica.png',
    },
    {
      title: 'Energía solar para tu hogar',
      description: 'Explora instaladores, reseñas y soluciones solares para reducir tu factura eléctrica.',
      image: '/assets/energia-solar-para-sua-casa.png',
    },
    {
      title: 'Soluciones para empresas',
      description: 'Compara proyectos comerciales, industriales, baterías, mantenimiento y soporte especializado.',
      image: '/assets/solucoes-para-empresas.png',
    },
    {
      title: 'Decide con mayor seguridad',
      description: 'Usa reseñas reales, criterios claros y comparaciones para elegir mejor antes de contratar.',
      image: '/assets/decisao-com-mais-seguranca.png',
    },
  ],
  'pt-PT': [
    {
      title: 'Energia limpa e inteligente',
      description: 'Ligamo-lo às melhores empresas de energia solar e mobilidade elétrica.',
      image: '/assets/energia-limpa-inteligente.png',
    },
    {
      title: 'Empresas verificadas',
      description: 'Compare fornecedores com dados, reputação e área de cobertura validados.',
      image: '/assets/empresas-verificadas.png',
    },
    {
      title: 'Mobilidade elétrica na prática',
      description: 'Encontre empresas para wallbox, carregadores, frotas e infraestrutura de carregamento.',
      image: '/assets/mobilidade-eletrica-na-pratica.png',
    },
    {
      title: 'Energia solar para a sua casa',
      description: 'Consulte instaladores, avaliações e soluções solares para reduzir a sua fatura de eletricidade.',
      image: '/assets/energia-solar-para-sua-casa.png',
    },
    {
      title: 'Soluções para empresas',
      description: 'Compare projetos comerciais, industriais, baterias, manutenção e acompanhamento especializado.',
      image: '/assets/solucoes-para-empresas.png',
    },
    {
      title: 'Decisão com mais segurança',
      description: 'Utilize avaliações reais, critérios claros e comparações para escolher melhor antes de contratar.',
      image: '/assets/decisao-com-mais-seguranca.png',
    },
  ],
  'zh-CN': [
    {
      title: '智慧清洁能源',
      description: '为您精准对接优质太阳能光伏与电动车充电服务商。',
      image: '/assets/energia-limpa-inteligente.png',
    },
    {
      title: '严选认证企业',
      description: '基于经核验的企业资质、用户口碑与覆盖区域，透明对比每家服务商。',
      image: '/assets/empresas-verificadas.png',
    },
    {
      title: '一站式电动出行充电',
      description: '涵盖家用壁挂桩、商业园区充电站、车队及快充网络建设服务商。',
      image: '/assets/mobilidade-eletrica-na-pratica.png',
    },
    {
      title: '家庭屋顶光伏方案',
      description: '浏览户用安装商、真实业主评价及降电费光伏系统方案。',
      image: '/assets/energia-solar-para-sua-casa.png',
    },
    {
      title: '工商业综合能源方案',
      description: '对比工商业 EPC 工程、储能电池系统、运维及专属技术服务。',
      image: '/assets/solucoes-para-empresas.png',
    },
    {
      title: '签约前更安心决策',
      description: '借助真实评价、统一维度与并排对比，让每一次合作更有把握。',
      image: '/assets/decisao-com-mais-seguranca.png',
    },
  ],
};

export type HomeFaqItem = { question: string; answer: string };

export const HOME_FAQS_BY_LOCALE: Record<Locale, readonly HomeFaqItem[]> = {
  'pt-BR': [
    {
      question: 'Como funciona o Avalia Solar?',
      answer:
        'O Avalia Solar reúne empresas, avaliações públicas e informações de reputação para ajudar você a comparar opções e solicitar propostas. A plataforma não executa instalações e não substitui a análise técnica do imóvel.',
    },
    {
      question: 'Quanto custa instalar energia solar residencial no Brasil em 2026?',
      answer:
        'O valor depende do consumo, da tarifa local, do telhado e dos equipamentos escolhidos. O diagnóstico da página apresenta apenas uma faixa educativa; a proposta técnica de cada empresa confirma o investimento real.',
    },
    {
      question: 'Como uma empresa é verificada?',
      answer:
        'A verificação considera dados cadastrais e informações públicas disponíveis. Avaliações, cobertura e outros sinais permanecem visíveis separadamente para que você faça sua própria análise.',
    },
    {
      question: 'Posso comparar mais de uma empresa?',
      answer:
        'Sim. Você pode selecionar até três empresas e comparar reputação, avaliações, cobertura e outras informações antes de pedir propostas.',
    },
    {
      question: 'O Avalia Solar vende equipamentos ou faz a instalação?',
      answer:
        'Não. O Avalia Solar é uma plataforma independente de descoberta, reputação e comparação. A contratação e a execução do projeto são realizadas diretamente com a empresa escolhida.',
    },
  ],
  en: [
    {
      question: 'How does Avalia Solar work?',
      answer:
        'Avalia Solar brings together companies, public reviews, and reputation signals to help you compare providers and request quotes. The platform does not perform installations or replace an on-site technical assessment.',
    },
    {
      question: 'How much does residential solar installation cost in 2026?',
      answer:
        'Total cost depends on your energy usage, local utility rates, roof structure, and selected equipment. Online estimates are educational ranges only; each company confirms the final investment in its technical proposal.',
    },
    {
      question: 'How is a company verified?',
      answer:
        'Verification reviews business registration data and publicly available records. Reviews, coverage areas, and other signals remain displayed separately so you can evaluate each provider independently.',
    },
    {
      question: 'Can I compare multiple companies?',
      answer:
        'Yes. You can select up to three companies to compare ratings, reviews, service coverage, and response times side by side before requesting quotes.',
    },
    {
      question: 'Does Avalia Solar sell equipment or perform installations?',
      answer:
        'No. Avalia Solar is an independent discovery, reputation, and comparison platform. Contracting and installation are handled directly with the provider you choose.',
    },
  ],
  es: [
    {
      question: '¿Cómo funciona Avalia Solar?',
      answer:
        'Avalia Solar reúne empresas, reseñas públicas e indicadores de reputación para ayudarte a comparar opciones y solicitar presupuestos. La plataforma no realiza instalaciones ni sustituye el análisis técnico del inmueble.',
    },
    {
      question: '¿Cuánto cuesta instalar energía solar residencial en 2026?',
      answer:
        'El coste depende del consumo, la tarifa local, el tejado y los equipos elegidos. Las estimaciones son orientativas; la propuesta técnica de cada empresa confirma la inversión real.',
    },
    {
      question: '¿Cómo se verifica una empresa?',
      answer:
        'La verificación analiza datos registrales e información pública disponible. Las reseñas, cobertura y demás señales se muestran por separado para que realices tu propio análisis.',
    },
    {
      question: '¿Puedo comparar más de una empresa?',
      answer:
        'Sí. Puedes seleccionar hasta tres empresas y comparar reputación, reseñas, cobertura y tiempos de respuesta antes de solicitar propuestas.',
    },
    {
      question: '¿Avalia Solar vende equipos o realiza instalaciones?',
      answer:
        'No. Avalia Solar es una plataforma independiente de descubrimiento, reputación y comparación. La contratación y ejecución se realizan directamente con la empresa elegida.',
    },
  ],
  'pt-PT': [
    {
      question: 'Como funciona o Avalia Solar?',
      answer:
        'O Avalia Solar reúne empresas, avaliações públicas e sinais de reputação para o ajudar a comparar opções e pedir orçamentos. A plataforma não realiza instalações nem substitui a avaliação técnica do imóvel.',
    },
    {
      question: 'Quanto custa instalar energia solar residencial em 2026?',
      answer:
        'O valor depende do consumo, da tarifa local, da cobertura e dos equipamentos escolhidos. As estimativas são apenas indicativas; a proposta técnica de cada empresa confirma o investimento real.',
    },
    {
      question: 'Como é verificada uma empresa?',
      answer:
        'A verificação considera dados cadastrais e informação pública disponível. Avaliações, cobertura e outros indicadores permanecem visíveis separadamente para a sua análise.',
    },
    {
      question: 'Posso comparar mais do que uma empresa?',
      answer:
        'Sim. Pode selecionar até três empresas e comparar reputação, avaliações, cobertura e tempo de resposta antes de pedir orçamentos.',
    },
    {
      question: 'O Avalia Solar vende equipamentos ou faz instalações?',
      answer:
        'Não. O Avalia Solar é uma plataforma independente de descoberta, reputação e comparação. A contratação e execução do projeto são feitas diretamente com a empresa escolhida.',
    },
  ],
  'zh-CN': [
    {
      question: 'Avalia Solar 如何运作？',
      answer:
        'Avalia Solar 汇聚经过核验的企业资料、公开评价与口碑数据，助您透明对比服务商并获取报价。平台本身不直接施工，也不替代现场勘测评估。',
    },
    {
      question: '2026 年安装户用太阳能大约需要多少费用？',
      answer:
        '最终费用取决于用电量、当地电价、屋顶条件及设备选型。页面估算仅供参考，实际投资金额以服务商出具的技术方案报价为准。',
    },
    {
      question: '平台如何对企业进行认证？',
      answer:
        '认证审核会核查企业工商登记资料与公开信息；同时将用户评价、服务区域等指标独立展示，方便您自主判断。',
    },
    {
      question: '可以同时对比多家企业吗？',
      answer:
        '可以。您最多可勾选三家企业，在提交报价需求前并排对比评分、评价数量、覆盖范围与响应速度。',
    },
    {
      question: 'Avalia Solar 是否直接销售设备或负责安装？',
      answer:
        '不。Avalia Solar 是独立的发现、口碑与对比平台，签约及项目施工均由您选定的服务商直接负责。',
    },
  ],
};

type LocalizedCategoryEntry = { name: string; description: string };

const CATEGORY_CATALOG: Record<string, Record<Exclude<Locale, 'pt-BR'>, LocalizedCategoryEntry>> = {
  'baterias-e-armazenamento-de-energia': {
    en: {
      name: 'Batteries & Energy Storage',
      description: 'LFP lithium battery manufacturers, hybrid inverters, and backup storage integrators.',
    },
    es: {
      name: 'Baterías y Almacenamiento de Energía',
      description: 'Fabricantes e integradores de baterías de litio LFP, inversores híbridos y respaldo energético.',
    },
    'pt-PT': {
      name: 'Baterias e Armazenamento de Energia',
      description: 'Fabricantes e integradores de baterias de lítio LFP, inversores híbridos e sistemas de armazenamento.',
    },
    'zh-CN': {
      name: '储能电池与储能系统',
      description: '磷酸铁锂储能电池厂商、混合逆变器及备电系统集成商。',
    },
  },
  'carregadores-comerciais-e-condominios': {
    en: {
      name: 'Commercial & Condo EV Chargers',
      description: 'Shared EV charging infrastructure for condos, offices, hotels, malls, and commercial parking.',
    },
    es: {
      name: 'Cargadores Comerciales y Condominios',
      description: 'Infraestructura de carga compartida para condominios, empresas, hoteles y centros comerciales.',
    },
    'pt-PT': {
      name: 'Carregadores Comerciais e Condomínios',
      description: 'Infraestrutura de carregamento partilhada para condomínios, empresas, hotéis e espaços comerciais.',
    },
    'zh-CN': {
      name: '商业与社区充电桩',
      description: '面向住宅小区、写字楼、酒店及商场的共享电动车充电设施方案。',
    },
  },
  'carregadores-residenciais-wallbox': {
    en: {
      name: 'Residential EV Chargers / Wallbox',
      description: 'Manufacturers and installers of AC wallbox chargers for home electric vehicle charging.',
    },
    es: {
      name: 'Cargadores Residenciales / Wallbox',
      description: 'Fabricantes e instaladores de cargadores wallbox AC para recarga doméstica de vehículos eléctricos.',
    },
    'pt-PT': {
      name: 'Carregadores Residenciais / Wallbox',
      description: 'Fabricantes e instaladores de carregadores wallbox AC domésticos para veículos elétricos.',
    },
    'zh-CN': {
      name: '家用壁挂充电桩 / Wallbox',
      description: '家用交流壁挂式电动车充电桩品牌及专业安装服务商。',
    },
  },
  'energia-solar': {
    en: {
      name: 'Solar Energy',
      description: 'Complete guide to solar installers, equipment providers, reviews, and turnkey solutions.',
    },
    es: {
      name: 'Energía Solar',
      description: 'Guía completa de energía solar con reseñas de instaladores, equipos y soluciones.',
    },
    'pt-PT': {
      name: 'Energia Solar',
      description: 'Guia completo de energia solar com avaliações de instaladores, equipamentos e soluções.',
    },
    'zh-CN': {
      name: '太阳能光伏',
      description: '汇聚太阳能安装商评价、核心设备与一站式光伏解决方案。',
    },
  },
  'energia-solar-comercial-e-industrial': {
    en: {
      name: 'Commercial & Industrial Solar',
      description: 'Solar engineering and EPC firms for retail, factories, logistics centers, and large rooftops.',
    },
    es: {
      name: 'Energía Solar Comercial e Industrial',
      description: 'Empresas de ingeniería y EPC fotovoltaico para comercios, industrias y naves logísticas.',
    },
    'pt-PT': {
      name: 'Energia Solar Comercial e Industrial',
      description: 'Empresas de engenharia e EPC fotovoltaico para comércio, indústria e parques logísticos.',
    },
    'zh-CN': {
      name: '工商业太阳能光伏',
      description: '专注商超、工厂、物流园区的大型光伏工程与 EPC 总包服务商。',
    },
  },
  'energia-solar-residencial': {
    en: {
      name: 'Residential Solar Energy',
      description: 'Specialized installers and rooftop photovoltaic kits designed to lower home electricity bills.',
    },
    es: {
      name: 'Energía Solar Residencial',
      description: 'Soluciones y empresas especializadas en sistemas fotovoltaicos para viviendas.',
    },
    'pt-PT': {
      name: 'Energia Solar Residencial',
      description: 'Soluções e empresas especializadas em sistemas de energia solar fotovoltaica para habitações.',
    },
    'zh-CN': {
      name: '户用太阳能光伏',
      description: '专注家庭屋顶光伏系统设计与安装，有效降低日常电费支出。',
    },
  },
  'energia-solar-rural-agronegocio': {
    en: {
      name: 'Rural & Agribusiness Solar',
      description: 'Photovoltaic systems for farms, solar irrigation, livestock, and rural properties.',
    },
    es: {
      name: 'Energía Solar Rural y Agronegocios',
      description: 'Soluciones fotovoltaicas para fincas, riego solar, agroindustria y propiedades rurales.',
    },
    'pt-PT': {
      name: 'Energia Solar Rural / Agronegócio',
      description: 'Soluções fotovoltaicas para quintas, rega, agroindústria e propriedades rurais.',
    },
    'zh-CN': {
      name: '农业与乡村光伏',
      description: '适用于农场、光伏灌溉及农牧产业的分布式太阳能解决方案。',
    },
  },
  'estacoes-publicas-e-postos-rapidos': {
    en: {
      name: 'Public Stations & Fast Chargers',
      description: 'Public EV charging network operators (CPOs) and DC fast-charger manufacturers.',
    },
    es: {
      name: 'Estaciones Públicas y Carga Rápida',
      description: 'Operadores de redes de recarga pública (CPO) y fabricantes de cargadores rápidos DC.',
    },
    'pt-PT': {
      name: 'Estações Públicas e Postos Rápidos',
      description: 'Operadores de redes de carregamento público (CPO) e fabricantes de postos rápidos.',
    },
    'zh-CN': {
      name: '公共充电站与直流快充',
      description: '公共充电网络运营商（CPO）及大功率直流快充设备供应商。',
    },
  },
  'energia-solar-rural': {
    en: {
      name: 'Rural & Agribusiness Solar',
      description: 'Photovoltaic systems for farms, solar irrigation, livestock, and rural properties.',
    },
    es: {
      name: 'Energía Solar Rural y Agronegocios',
      description: 'Soluciones fotovoltaicas para fincas, riego solar, agroindustria y propiedades rurales.',
    },
    'pt-PT': {
      name: 'Energia Solar Rural / Agronegócio',
      description: 'Soluções fotovoltaicas para quintas, rega, agroindústria e propriedades rurais.',
    },
    'zh-CN': {
      name: '农业与乡村光伏',
      description: '适用于农场、光伏灌溉及农牧产业的分布式太阳能解决方案。',
    },
  },
  'paineis-e-inversores': {
    en: {
      name: 'Panels & Inverters',
      description: 'Tier-1 solar modules, string and micro-inverters, and authorized distributors.',
    },
    es: {
      name: 'Paneles e Inversores',
      description: 'Módulos fotovoltaicos, inversores string, microinversores y distribuidores autorizados.',
    },
    'pt-PT': {
      name: 'Painéis e Inversores',
      description: 'Módulos fotovoltaicos, inversores string, microinversores e distribuidores autorizados.',
    },
    'zh-CN': {
      name: '光伏组件与逆变器',
      description: '一线光伏组件、组串式与微型逆变器及官方授权分销商。',
    },
  },
  'mobilidade-eletrica': {
    en: {
      name: 'Electric Mobility',
      description: 'EV charging solutions, wallboxes, fleet electrification, and smart energy integration.',
    },
    es: {
      name: 'Movilidad Eléctrica',
      description: 'Soluciones de recarga para vehículos eléctricos, flotas e integración energética.',
    },
    'pt-PT': {
      name: 'Mobilidade Elétrica',
      description: 'Soluções de carregamento elétrico, frotas e integração energética inteligente.',
    },
    'zh-CN': {
      name: '电动出行',
      description: '电动车充电设施、车队电动化及光储充一体化方案。',
    },
  },
  'financiamento-solar': {
    en: {
      name: 'Solar Financing',
      description: 'Dedicated credit lines and green financing partners for solar energy projects.',
    },
    es: {
      name: 'Financiación Solar',
      description: 'Líneas de crédito especializadas y socios financieros para proyectos solares.',
    },
    'pt-PT': {
      name: 'Financiamento Solar',
      description: 'Linhas de crédito especializadas e parceiros financeiros para projetos solares.',
    },
    'zh-CN': {
      name: '绿色光伏金融',
      description: '专为光伏与储能项目提供的绿色信贷及分期金融服务。',
    },
  },
};

function normalizeSlugKey(value?: string | null): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function homeText(
  locale: Locale,
  source: string,
  vars?: Record<string, string | number>,
): string {
  let resolved = source;
  if (locale !== 'pt-BR') {
    const idx = TARGETS.indexOf(locale);
    const entry = COPY[source];
    if (idx >= 0 && entry?.[idx]) {
      resolved = entry[idx];
    }
  }
  if (!vars) return resolved;
  return Object.entries(vars).reduce(
    (acc, [key, value]) => acc.replaceAll(`{${key}}`, String(value)),
    resolved,
  );
}

export function localizeCategoryContent(
  locale: Locale,
  category: { name?: string | null; slug?: string | null; seo_url?: string | null; short_description?: string | null },
): { name: string; description: string } {
  const defaultDesc = homeText(
    locale,
    'Compare empresas especializadas e encontre a solução adequada ao seu projeto.',
  );
  const rawName = category?.name?.trim() || '';
  const rawDesc = category?.short_description?.trim() || '';

  if (locale === 'pt-BR') {
    return { name: rawName, description: rawDesc || defaultDesc };
  }

  const candidates = [
    normalizeSlugKey(category?.seo_url),
    normalizeSlugKey(category?.slug),
    normalizeSlugKey(rawName),
  ].filter(Boolean);

  for (const key of candidates) {
    const hit = CATEGORY_CATALOG[key]?.[locale];
    if (hit) {
      return { name: hit.name, description: hit.description };
    }
  }

  return { name: rawName, description: rawDesc || defaultDesc };
}

export function formatLocaleRating(locale: Locale, rating: number): string {
  const fixed = rating.toFixed(1);
  return locale === 'en' || locale === 'zh-CN' ? fixed : fixed.replace('.', ',');
}

export function localizeResponseTime(locale: Locale, value?: string | null): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return homeText(locale, 'Tempo de resposta não informado');
  const lower = trimmed.toLowerCase();
  if (lower === 'tempo de resposta não informado') {
    return homeText(locale, 'Tempo de resposta não informado');
  }
  if (lower === 'não informado') {
    return homeText(locale, 'Não informado');
  }
  if (lower === 'consultar') {
    return homeText(locale, 'Consultar');
  }
  return trimmed;
}
