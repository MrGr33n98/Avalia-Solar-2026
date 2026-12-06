import type { Locale } from './navigation';

const TARGETS: readonly Locale[] = ['en', 'es', 'pt-PT', 'zh-CN'];
export const COMPARE_COPY: Record<string, readonly string[]> = {
  "Personalizar prioridades": ["Customize priorities","Personalizar prioridades","Personalizar prioridades","自定义优先事项"],
  "Escolha até três grupos. A ordem muda, não a pontuação das empresas.": ["Choose up to three groups. This changes their order, not company scores.","Elige hasta tres grupos. Cambia el orden, no la puntuación de las empresas.","Escolha até três grupos. A ordem muda, não a classificação das empresas.","最多选择三组。仅调整顺序，不改变企业评分。"],
  "Seções exploradas: {count} de {max}": ["Sections explored: {count} of {max}","Secciones exploradas: {count} de {max}","Secções exploradas: {count} de {max}","已查看 {count}/{max} 个部分"],
  "{count} diferenças · {known}/{max} completos": ["{count} differences · {known}/{max} complete","{count} diferencias · {known}/{max} completos","{count} diferenças · {known}/{max} completos","{count} 项差异 · {known}/{max} 项完整"],
  "Próximo critério": ["Next criterion","Siguiente criterio","Próximo critério","下一项标准"],
  "Ver resumo da comparação": ["View comparison summary","Ver resumen de la comparación","Ver resumo da comparação","查看比较摘要"],
  "Substituir empresa": ["Replace company","Sustituir empresa","Substituir empresa","替换企业"],
  "Escolha uma empresa para substituir.": ["Choose a company to replace.","Elige una empresa para sustituir.","Escolha uma empresa para substituir.","选择要替换的企业。"],
  "Comparação": ["Comparison","Comparación","Comparação","比较"],
  "Resumo": ["Summary","Resumen","Resumo","摘要"],
  "Diferenças": ["Differences","Diferencias","Diferenças","差异"],
  "Modo de comparação": ["Comparison mode","Modo de comparación","Modo de comparação","比较模式"],
  "Explore os critérios": ["Explore the criteria","Explora los criterios","Explore os critérios","探索比较标准"],
  "Toque em um critério para ver os detalhes.": ["Select a criterion to see details.","Selecciona un criterio para ver los detalles.","Selecione um critério para ver os detalhes.","选择标准查看详情。"],
  "Critérios explorados": ["Criteria explored","Criterios explorados","Critérios explorados","已查看标准"],
  "Resumo da comparação": ["Comparison summary","Resumen de la comparación","Resumo da comparação","比较摘要"],
  "Sem avaliações": ["No reviews","Sin reseñas","Sem avaliações","暂无评价"],
  "Apenas diferenças entre valores informados. Dados ausentes não contam como diferença.": ["Only differences between reported values. Missing data does not count as a difference.","Solo diferencias entre valores informados. Los datos ausentes no cuentan como diferencia.","Apenas diferenças entre valores comunicados. Os dados em falta não contam como diferença.","仅显示已提供数值之间的差异，缺失数据不计为差异。"],
  "Diferenças identificadas nos dados disponíveis, sem ranking automático.": ["Differences identified in available data, without automatic ranking.","Diferencias identificadas en los datos disponibles, sin clasificación automática.","Diferenças identificadas nos dados disponíveis, sem classificação automática.","基于可用数据识别的差异，不进行自动排名。"],
  "Nenhuma diferença identificada entre os valores informados.": ["No differences identified between reported values.","No se identificaron diferencias entre los valores informados.","Não foram identificadas diferenças entre os valores comunicados.","已提供的数值之间未发现差异。"],
  "Diferenças identificadas": ["Differences identified","Diferencias identificadas","Diferenças identificadas","已识别差异"],
  "Dados ausentes não contam como diferença.": ["Missing data does not count as a difference.","Los datos ausentes no cuentan como diferencia.","Os dados em falta não contam como diferença.","缺失数据不计为差异。"],
  "Comparador": [
    "Comparison",
    "Comparador",
    "Comparador",
    "比较工具"
  ],
  "Início": [
    "Home",
    "Inicio",
    "Início",
    "首页"
  ],
  "Comparar empresas": [
    "Compare companies",
    "Comparar empresas",
    "Comparar empresas",
    "比较企业"
  ],
  "Comparador de empresas": [
    "Company comparison",
    "Comparador de empresas",
    "Comparador de empresas",
    "企业比较"
  ],
  "Compare avaliações, confiança e serviços de até duas empresas.": [
    "Compare reviews, trust and services of up to two companies.",
    "Compara reseñas, confianza y servicios de hasta dos empresas.",
    "Compare avaliações, confiança e serviços de até duas empresas.",
    "比较最多两家企业的评价、信誉与服务。"
  ],
  "Compare reputação, notas, garantias, cobertura e condições comerciais lado a lado para tomar a melhor decisão para o seu projeto solar.": [
    "Compare reputation, ratings, warranties, coverage and commercial terms side by side for your solar project.",
    "Compara reputación, puntuaciones, garantías, cobertura y condiciones comerciales para tu proyecto solar.",
    "Compare reputação, classificações, garantias, cobertura e condições comerciais lado a lado para o seu projeto solar.",
    "并排比较信誉、评分、质保、服务范围和商业条件，为太阳能项目作出选择。"
  ],
  "Comparação lado a lado": [
    "Side-by-side comparison",
    "Comparación en paralelo",
    "Comparação lado a lado",
    "并排比较"
  ],
  "{count} de {max} empresas selecionadas": [
    "{count} of {max} companies selected",
    "{count} de {max} empresas seleccionadas",
    "{count} de {max} empresas selecionadas",
    "已选择 {count}/{max} 家企业"
  ],
  "{count} de {max}": [
    "{count} of {max}",
    "{count} de {max}",
    "{count} de {max}",
    "{count}/{max}"
  ],
  "Compartilhar comparação": [
    "Share comparison",
    "Compartir comparación",
    "Partilhar comparação",
    "分享比较"
  ],
  "Compartilhar": [
    "Share",
    "Compartir",
    "Partilhar",
    "分享"
  ],
  "Descoberta de empresas": [
    "Company discovery",
    "Descubrimiento de empresas",
    "Descoberta de empresas",
    "发现企业"
  ],
  "Carregando comparação": [
    "Loading comparison",
    "Cargando comparación",
    "A carregar comparação",
    "正在加载比较"
  ],
  "Carregando...": [
    "Loading...",
    "Cargando...",
    "A carregar...",
    "加载中…"
  ],
  "Não foi possível carregar as empresas para comparação.": [
    "Could not load companies for comparison.",
    "No se pudieron cargar las empresas para comparar.",
    "Não foi possível carregar as empresas para comparação.",
    "无法加载待比较的企业。"
  ],
  "Tentar novamente": [
    "Try again",
    "Reintentar",
    "Tentar novamente",
    "重试"
  ],
  "Escolha empresas para comparar": [
    "Choose companies to compare",
    "Elige empresas para comparar",
    "Escolha empresas para comparar",
    "选择要比较的企业"
  ],
  "Selecione empresas através da busca ou das recomendações para visualizar o comparativo completo.": [
    "Select companies through search or recommendations to see the full comparison.",
    "Selecciona empresas mediante la búsqueda o las recomendaciones para ver la comparación completa.",
    "Selecione empresas através da pesquisa ou das recomendações para ver a comparação completa.",
    "通过搜索或推荐选择企业，查看完整比较。"
  ],
  "Ver empresas cadastradas": [
    "Browse listed companies",
    "Ver empresas registradas",
    "Ver empresas registadas",
    "浏览已收录企业"
  ],
  "Empresas selecionadas": [
    "Selected companies",
    "Empresas seleccionadas",
    "Empresas selecionadas",
    "已选企业"
  ],
  "Limpar": ["Clear", "Limpiar", "Limpar", "清空"],
  "Limpar comparação": [
    "Clear comparison",
    "Limpiar comparación",
    "Limpar comparação",
    "清空比较"
  ],
  "Local não informado": [
    "Location not provided",
    "Ubicación no indicada",
    "Localização não indicada",
    "未提供所在地"
  ],
  "Remover {name} da comparação": [
    "Remove {name} from comparison",
    "Quitar {name} de la comparación",
    "Remover {name} da comparação",
    "从比较中移除 {name}"
  ],
  "Adicionar empresa {index} à comparação": [
    "Add company {index} to comparison",
    "Añadir empresa {index} a la comparación",
    "Adicionar empresa {index} à comparação",
    "添加第 {index} 家企业"
  ],
  "Empresa {index}": [
    "Company {index}",
    "Empresa {index}",
    "Empresa {index}",
    "企业 {index}"
  ],
  "Adicionar empresa": [
    "Add company",
    "Añadir empresa",
    "Adicionar empresa",
    "添加企业"
  ],
  "Busque e selecione até {max} empresas para comparar lado a lado.": [
    "Search and select up to {max} companies to compare side by side.",
    "Busca y selecciona hasta {max} empresas para comparar en paralelo.",
    "Pesquise e selecione até {max} empresas para comparar lado a lado.",
    "搜索并选择最多 {max} 家企业进行并排比较。"
  ],
  "Buscar empresa ou cidade": [
    "Search company or city",
    "Buscar empresa o ciudad",
    "Pesquisar empresa ou cidade",
    "搜索企业或城市"
  ],
  "Buscar empresa ou cidade...": [
    "Search company or city...",
    "Buscar empresa o ciudad...",
    "Pesquisar empresa ou cidade...",
    "搜索企业或城市…"
  ],
  "Limite de empresas atingido ({max}).": [
    "Company limit reached ({max}).",
    "Límite de empresas alcanzado ({max}).",
    "Limite de empresas atingido ({max}).",
    "已达到企业数量上限（{max}）。"
  ],
  "Remova uma empresa para adicionar outra.": [
    "Remove a company to add another.",
    "Quita una empresa para añadir otra.",
    "Remova uma empresa para adicionar outra.",
    "移除一家企业后再添加。"
  ],
  "Não foi possível buscar empresas agora.": [
    "Could not search companies right now.",
    "No se pudieron buscar empresas ahora.",
    "Não foi possível pesquisar empresas de momento.",
    "暂时无法搜索企业。"
  ],
  "Nenhuma empresa encontrada.": [
    "No companies found.",
    "No se encontraron empresas.",
    "Nenhuma empresa encontrada.",
    "未找到企业。"
  ],
  "Dica Avalia Solar": [
    "Avalia Solar tip",
    "Consejo de Avalia Solar",
    "Dica Avalia Solar",
    "Avalia Solar 提示"
  ],
  "Empresas verificadas passam por validação de dados cadastrais e documentos societários, garantindo mais segurança para o seu projeto.": [
    "Verified companies undergo checks of registration data and corporate documents for greater confidence in your project.",
    "Las empresas verificadas pasan por controles de datos registrales y documentos societarios para mayor confianza en tu proyecto.",
    "As empresas verificadas passam por validação de dados de registo e documentos societários, para maior confiança no seu projeto.",
    "已认证企业经过注册信息与企业文件核验，为您的项目提供更多参考。"
  ],
  "Saiba mais sobre verificação": [
    "Learn about verification",
    "Más información sobre la verificación",
    "Saiba mais sobre a verificação",
    "了解认证"
  ],
  "Próximo passo seguro": [
    "A confident next step",
    "Un siguiente paso con confianza",
    "Próximo passo seguro",
    "安心迈出下一步"
  ],
  "Faça a escolha certa para o seu": [
    "Make the right choice for your",
    "Elige bien para tu",
    "Faça a escolha certa para o seu",
    "为您的"
  ],
  "projeto solar": [
    "solar project",
    "proyecto solar",
    "projeto solar",
    "太阳能项目作出选择"
  ],
  "Empresas verificadas": [
    "Verified companies",
    "Empresas verificadas",
    "Empresas verificadas",
    "已认证企业"
  ],
  "Comparação sem compromisso": [
    "No-obligation comparison",
    "Comparación sin compromiso",
    "Comparação sem compromisso",
    "无义务比较"
  ],
  "Pedir orçamento gratuito": [
    "Request a free quote",
    "Solicitar presupuesto gratuito",
    "Pedir orçamento gratuito",
    "申请免费报价"
  ],
  "Empresa substituída com sucesso.": [
    "Company replaced successfully.",
    "Empresa sustituida correctamente.",
    "Empresa substituída com sucesso.",
    "企业已成功替换。"
  ],
  "Comparação Avalia Solar": [
    "Avalia Solar comparison",
    "Comparación Avalia Solar",
    "Comparação Avalia Solar",
    "Avalia Solar 比较"
  ],
  "Link da comparação copiado.": [
    "Comparison link copied.",
    "Enlace de comparación copiado.",
    "Ligação da comparação copiada.",
    "比较链接已复制。"
  ],
  "Não foi possível compartilhar a comparação.": [
    "Could not share comparison.",
    "No se pudo compartir la comparación.",
    "Não foi possível partilhar a comparação.",
    "无法分享比较。"
  ],
  "No celular, compare até {max} empresas lado a lado.": [
    "On mobile, compare up to {max} companies side by side.",
    "En el móvil, compara hasta {max} empresas en paralelo.",
    "No telemóvel, compare até {max} empresas lado a lado.",
    "在手机上最多并排比较 {max} 家企业。"
  ],
  "Você pode comparar até {max} empresas.": [
    "You can compare up to {max} companies.",
    "Puedes comparar hasta {max} empresas.",
    "Pode comparar até {max} empresas.",
    "最多可比较 {max} 家企业。"
  ],
  "Tabela de comparação lado a lado": [
    "Side-by-side comparison table",
    "Tabla de comparación en paralelo",
    "Tabela de comparação lado a lado",
    "并排比较表"
  ],
  "Arraste para o lado para ver mais empresas": [
    "Swipe sideways to see more companies",
    "Desliza para ver más empresas",
    "Deslize para ver mais empresas",
    "横向滑动查看更多企业"
  ],
  "Critérios das empresas selecionadas para comparação": [
    "Criteria for selected companies",
    "Criterios de las empresas seleccionadas",
    "Critérios das empresas selecionadas",
    "所选企业的比较指标"
  ],
  "Critério": [
    "Criterion",
    "Criterio",
    "Critério",
    "指标"
  ],
  "Próximo passo": [
    "Next step",
    "Siguiente paso",
    "Próximo passo",
    "下一步"
  ],
  "Ver perfil completo": [
    "View full profile",
    "Ver perfil completo",
    "Ver perfil completo",
    "查看完整资料"
  ],
  "Avaliação geral": [
    "Overall rating",
    "Valoración general",
    "Avaliação geral",
    "综合评价"
  ],
  "Nota geral": [
    "Overall score",
    "Puntuación general",
    "Classificação geral",
    "综合评分"
  ],
  "Total de avaliações": [
    "Total reviews",
    "Total de reseñas",
    "Total de avaliações",
    "评价总数"
  ],
  "Recomendação": [
    "Recommendation",
    "Recomendación",
    "Recomendação",
    "推荐率"
  ],
  "Confiança": [
    "Trust",
    "Confianza",
    "Confiança",
    "信誉"
  ],
  "Empresa verificada": [
    "Verified company",
    "Empresa verificada",
    "Empresa verificada",
    "已认证企业"
  ],
  "CNPJ verificado": [
    "Verified CNPJ",
    "CNPJ verificado",
    "CNPJ verificado",
    "已核验 CNPJ"
  ],
  "Documentos verificados": [
    "Verified documents",
    "Documentos verificados",
    "Documentos verificados",
    "已核验文件"
  ],
  "Endereço verificado": [
    "Verified address",
    "Dirección verificada",
    "Morada verificada",
    "已核验地址"
  ],
  "Atendimento e Orçamento": [
    "Support and quotes",
    "Atención y presupuestos",
    "Atendimento e orçamento",
    "服务与报价"
  ],
  "Prazo do orçamento": [
    "Quote turnaround",
    "Plazo del presupuesto",
    "Prazo do orçamento",
    "报价时限"
  ],
  "Visita técnica": [
    "Technical visit",
    "Visita técnica",
    "Visita técnica",
    "技术上门"
  ],
  "Tempo médio de resposta": [
    "Average response time",
    "Tiempo medio de respuesta",
    "Tempo médio de resposta",
    "平均响应时间"
  ],
  "Atendimento por WhatsApp": [
    "WhatsApp support",
    "Atención por WhatsApp",
    "Atendimento por WhatsApp",
    "WhatsApp 服务"
  ],
  "Atuação": [
    "Operations",
    "Operaciones",
    "Atuação",
    "业务范围"
  ],
  "Cidade base": [
    "Base city",
    "Ciudad base",
    "Cidade base",
    "所在城市"
  ],
  "Cobertura": [
    "Coverage",
    "Cobertura",
    "Cobertura",
    "覆盖范围"
  ],
  "Anos de experiência": [
    "Years of experience",
    "Años de experiencia",
    "Anos de experiência",
    "从业年限"
  ],
  "Projetos realizados": [
    "Completed projects",
    "Proyectos realizados",
    "Projetos realizados",
    "已完成项目"
  ],
  "Comercial e Execução": [
    "Commercial and execution",
    "Comercial y ejecución",
    "Comercial e execução",
    "商务与实施"
  ],
  "Financiamento": [
    "Financing",
    "Financiación",
    "Financiamento",
    "融资"
  ],
  "Formas de pagamento": [
    "Payment methods",
    "Formas de pago",
    "Métodos de pagamento",
    "付款方式"
  ],
  "Instalação no pacote": [
    "Installation in package",
    "Instalación incluida en paquete",
    "Instalação no pacote",
    "套餐安装"
  ],
  "Equipe de instalação": [
    "Installation team",
    "Equipo de instalación",
    "Equipa de instalação",
    "安装团队"
  ],
  "Acompanhamento do sistema": [
    "System monitoring",
    "Seguimiento del sistema",
    "Monitorização do sistema",
    "系统监测"
  ],
  "Garantia": [
    "Warranty",
    "Garantía",
    "Garantia",
    "质保"
  ],
  "Suporte pós-venda": [
    "After-sales support",
    "Soporte posventa",
    "Apoio pós-venda",
    "售后支持"
  ],
  "Especialidades": [
    "Specialties",
    "Especialidades",
    "Especialidades",
    "专业领域"
  ],
  "Energia solar residencial": [
    "Residential solar",
    "Solar residencial",
    "Energia solar residencial",
    "住宅太阳能"
  ],
  "Energia solar comercial": [
    "Commercial solar",
    "Solar comercial",
    "Energia solar comercial",
    "商业太阳能"
  ],
  "Mobilidade elétrica": [
    "Electric mobility",
    "Movilidad eléctrica",
    "Mobilidade elétrica",
    "电动出行"
  ],
  "Wallbox / carregadores": [
    "Wallbox / chargers",
    "Wallbox / cargadores",
    "Wallbox / carregadores",
    "壁挂式充电桩"
  ],
  "Bateria / armazenamento": [
    "Battery / storage",
    "Batería / almacenamiento",
    "Bateria / armazenamento",
    "电池与储能"
  ],
  "Não informado": [
    "Not provided",
    "No indicado",
    "Não indicado",
    "未提供"
  ],
  "Sim": [
    "Yes",
    "Sí",
    "Sim",
    "是"
  ],
  "Não": [
    "No",
    "No",
    "Não",
    "否"
  ],
  "Até 24h": [
    "Within 24h",
    "Hasta 24 h",
    "Até 24 h",
    "24小时内"
  ],
  "Até 3 dias": [
    "Within 3 days",
    "Hasta 3 días",
    "Até 3 dias",
    "3天内"
  ],
  "Consultar": [
    "Ask provider",
    "Consultar",
    "Consultar",
    "请咨询"
  ],
  "Gratuita": [
    "Free",
    "Gratuita",
    "Gratuita",
    "免费"
  ],
  "Paga": [
    "Paid",
    "De pago",
    "Paga",
    "收费"
  ],
  "Não oferece": [
    "Not offered",
    "No ofrece",
    "Não oferece",
    "不提供"
  ],
  "Inclusa": [
    "Included",
    "Incluida",
    "Incluída",
    "已包含"
  ],
  "Contratada à parte": [
    "Contracted separately",
    "Contratada por separado",
    "Contratada à parte",
    "另行签约"
  ],
  "Própria": [
    "In-house",
    "Propio",
    "Própria",
    "自有团队"
  ],
  "Terceirizada": [
    "Outsourced",
    "Subcontratado",
    "Subcontratada",
    "外包团队"
  ],
  "Mista": [
    "Mixed",
    "Mixto",
    "Mista",
    "混合团队"
  ],
  "Pelo aplicativo": [
    "Via app",
    "Por aplicación",
    "Pela aplicação",
    "通过应用"
  ],
  "Portal web": [
    "Web portal",
    "Portal web",
    "Portal web",
    "网页门户"
  ],
  "Manual": [
    "Manual",
    "Manual",
    "Manual",
    "手动"
  ],
  "Disponível": [
    "Available",
    "Disponible",
    "Disponível",
    "可用"
  ],
  "Oferece suporte": [
    "Support offered",
    "Ofrece soporte",
    "Oferece apoio",
    "提供支持"
  ],
  " anos": [
    " years",
    " años",
    " anos",
    " 年"
  ],
  "Empresas recomendadas": [
    "Recommended companies",
    "Empresas recomendadas",
    "Empresas recomendadas",
    "推荐企业"
  ],
  "Ver mais": [
    "See more",
    "Ver más",
    "Ver mais",
    "查看更多"
  ],
  "Baseadas na sua cidade, categoria e empresas selecionadas.": [
    "Based on your city, category and selected companies.",
    "Según tu ciudad, categoría y empresas seleccionadas.",
    "Com base na sua cidade, categoria e empresas selecionadas.",
    "根据您的城市、分类和所选企业推荐。"
  ],
  "Não foi possível carregar recomendações.": [
    "Could not load recommendations.",
    "No se pudieron cargar las recomendaciones.",
    "Não foi possível carregar recomendações.",
    "无法加载推荐。"
  ],
  "Nenhuma recomendação disponível agora.": [
    "No recommendations available right now.",
    "No hay recomendaciones disponibles ahora.",
    "Sem recomendações disponíveis de momento.",
    "暂时没有推荐。"
  ],
  "Energia Solar": [
    "Solar energy",
    "Energía solar",
    "Energia solar",
    "太阳能"
  ],
  "Substituir {name} por {replacement}": [
    "Replace {name} with {replacement}",
    "Sustituir {name} por {replacement}",
    "Substituir {name} por {replacement}",
    "将 {name} 替换为 {replacement}"
  ],
  "empresa recomendada": [
    "recommended company",
    "empresa recomendada",
    "empresa recomendada",
    "推荐企业"
  ],
  "Substituir por {name}": [
    "Replace with {name}",
    "Sustituir por {name}",
    "Substituir por {name}",
    "替换为 {name}"
  ],
  "Adicionar {name}": [
    "Add {name}",
    "Añadir {name}",
    "Adicionar {name}",
    "添加 {name}"
  ],
  "Substituir": [
    "Replace",
    "Sustituir",
    "Substituir",
    "替换"
  ],
  "Adicionar": [
    "Add",
    "Añadir",
    "Adicionar",
    "添加"
  ],
  "Substituir qual empresa?": [
    "Which company should be replaced?",
    "¿Qué empresa quieres sustituir?",
    "Qual empresa pretende substituir?",
    "要替换哪家企业？"
  ],
  "Escolha uma empresa para remover da comparação.": [
    "Choose a company to remove from comparison.",
    "Elige una empresa para quitar de la comparación.",
    "Escolha uma empresa para remover da comparação.",
    "选择一家要从比较中移除的企业。"
  ],
  "Melhor match para sua comparação": [
    "Best match for your comparison",
    "Mejor coincidencia para tu comparación",
    "Melhor correspondência para a sua comparação",
    "最符合当前比较的企业"
  ],
  "parece ser a opção mais aderente com base nos dados disponíveis de {factors}.": [
    "appears to be the closest match based on available data for {factors}.",
    "parece ser la opción más adecuada según los datos disponibles de {factors}.",
    "parece ser a opção mais adequada com base nos dados disponíveis de {factors}.",
    "根据现有的 {factors} 数据，似乎是最符合需求的选项。"
  ],
  "nota": [
    "rating",
    "puntuación",
    "classificação",
    "评分"
  ],
  "verificação": [
    "verification",
    "verificación",
    "verificação",
    "认证"
  ],
  "avaliações": [
    "reviews",
    "reseñas",
    "avaliações",
    "评价"
  ],
  "cobertura": [
    "coverage",
    "cobertura",
    "cobertura",
    "覆盖范围"
  ],
  "tempo de resposta": [
    "response time",
    "tiempo de respuesta",
    "tempo de resposta",
    "响应时间"
  ],
  "Ver perfil": [
    "View profile",
    "Ver perfil",
    "Ver perfil",
    "查看资料"
  ],
  "{years} ano": [
    "{years} year",
    "{years} año",
    "{years} ano",
    "{years} 年"
  ],
  "{years} anos": [
    "{years} years",
    "{years} años",
    "{years} anos",
    "{years} 年"
  ],
  "{duration} (declarada pela empresa)": [
    "{duration} (company-declared)",
    "{duration} (declarada por la empresa)",
    "{duration} (declarada pela empresa)",
    "{duration}（企业申报）"
  ],
  "{duration} (não confirmada)": [
    "{duration} (unconfirmed)",
    "{duration} (no confirmada)",
    "{duration} (não confirmada)",
    "{duration}（未确认）"
  ]
};

// Translate only UI-owned text; never use this function on free-text company data.
export function compareText(locale: Locale, source: string, values: Record<string, string | number> = {}): string {
  const index = TARGETS.indexOf(locale);
  const translated = index < 0 ? source : COMPARE_COPY[source]?.[index] || source;
  return translated.replace(/\{(\w+)\}/g, (match, key: string) => Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : match);
}

export function compareNumber(locale: Locale, value: number, fractionDigits?: number): string {
  return new Intl.NumberFormat(locale, fractionDigits === undefined ? {} : { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits }).format(value);
}

/** Localize only the canonical warranty presentation, never arbitrary provider text. */
export function compareWarrantyLabel(locale: Locale, canonical: string | null): string | null {
  if (locale === 'pt-BR' || !canonical) return canonical;
  const match = canonical.match(/^([0-9]+(?:\.[0-9]+)?) anos? \((declarada pela empresa|não confirmada)\)$/);
  if (!match) return canonical;
  const years = Number(match[1]);
  const duration = compareText(locale, years === 1 ? '{years} ano' : '{years} anos', { years: compareNumber(locale, years) });
  return compareText(locale, match[2] === 'declarada pela empresa' ? '{duration} (declarada pela empresa)' : '{duration} (não confirmada)', { duration });
}
