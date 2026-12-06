import type { Locale } from './navigation';
const TARGETS: Locale[] = ['en', 'es', 'pt-PT', 'zh-CN'];
const COPY: Record<string, readonly string[]> = {
  "Dashboard": [
    "Dashboard",
    "Panel",
    "Painel",
    "控制台"
  ],
  "Empresas": [
    "Companies",
    "Empresas",
    "Empresas",
    "企业"
  ],
  "Propostas": [
    "Proposals",
    "Propuestas",
    "Propostas",
    "报价"
  ],
  "Clientes": [
    "Customers",
    "Clientes",
    "Clientes",
    "客户"
  ],
  "CRM / Vendas": [
    "CRM / Sales",
    "CRM / Ventas",
    "CRM / Vendas",
    "CRM／销售"
  ],
  "Avaliações por voz": [
    "Voice reviews",
    "Reseñas por voz",
    "Avaliações por voz",
    "语音评价"
  ],
  "Relatórios": [
    "Reports",
    "Informes",
    "Relatórios",
    "报告"
  ],
  "Configurações": [
    "Settings",
    "Configuración",
    "Definições",
    "设置"
  ],
  "Command Center": [
    "Command center",
    "Centro de control",
    "Centro de controlo",
    "指挥中心"
  ],
  "Fila Diária (Today)": [
    "Daily queue (Today)",
    "Cola diaria (Hoy)",
    "Fila diária (Hoje)",
    "今日任务"
  ],
  "Fila de Prospecção": [
    "Prospecting queue",
    "Cola de prospección",
    "Fila de prospeção",
    "潜客队列"
  ],
  "Pipeline (Kanban)": [
    "Pipeline (Kanban)",
    "Pipeline (Kanban)",
    "Pipeline (Kanban)",
    "销售管道（看板）"
  ],
  "Contas & Prospects": [
    "Accounts & prospects",
    "Cuentas y prospectos",
    "Contas e potenciais clientes",
    "客户与潜客"
  ],
  "Pessoas & Decisores": [
    "People & decision makers",
    "Personas y decisores",
    "Pessoas e decisores",
    "联系人与决策者"
  ],
  "Campanhas & Automações": [
    "Campaigns & automations",
    "Campañas y automatizaciones",
    "Campanhas e automatizações",
    "营销活动与自动化"
  ],
  "Central de E-mails": [
    "Email center",
    "Centro de correo",
    "Centro de e-mails",
    "邮件中心"
  ],
  "Importar Leads (.CSV)": [
    "Import leads (.CSV)",
    "Importar leads (.CSV)",
    "Importar leads (.CSV)",
    "导入线索（.CSV）"
  ],
  "Analytics & Reports": [
    "Analytics & reports",
    "Analítica e informes",
    "Análise e relatórios",
    "分析与报告"
  ],
  "Tarefas & Follow-ups": [
    "Tasks & follow-ups",
    "Tareas y seguimientos",
    "Tarefas e seguimentos",
    "任务与跟进"
  ],
  "Visão Geral": [
    "Overview",
    "Vista general",
    "Visão geral",
    "概览"
  ],
  "Início": [
    "Home",
    "Inicio",
    "Início",
    "首页"
  ],
  "Performance": [
    "Performance",
    "Rendimiento",
    "Desempenho",
    "表现"
  ],
  "Analytics": [
    "Analytics",
    "Analítica",
    "Análise",
    "数据分析"
  ],
  "Intenção de Compra": [
    "Buyer intent",
    "Intención de compra",
    "Intenção de compra",
    "购买意向"
  ],
  "Track Your Prospects": [
    "Track your prospects",
    "Sigue tus prospectos",
    "Acompanhe potenciais clientes",
    "跟踪潜客"
  ],
  "Ranking": [
    "Ranking",
    "Clasificación",
    "Classificação",
    "排名"
  ],
  "Reputação": [
    "Reputation",
    "Reputación",
    "Reputação",
    "信誉"
  ],
  "Avaliações": [
    "Reviews",
    "Reseñas",
    "Avaliações",
    "评价"
  ],
  "Coletar Avaliações": [
    "Collect reviews",
    "Recopilar reseñas",
    "Recolher avaliações",
    "收集评价"
  ],
  "Widgets de Reputação": [
    "Reputation widgets",
    "Widgets de reputación",
    "Widgets de reputação",
    "信誉组件"
  ],
  "Widget de Confiança": [
    "Trust widget",
    "Widget de confianza",
    "Widget de confiança",
    "信任组件"
  ],
  "Selos Avalia Solar": [
    "Avalia Solar badges",
    "Sellos Avalia Solar",
    "Selos Avalia Solar",
    "Avalia Solar 徽章"
  ],
  "Oportunidades": [
    "Opportunities",
    "Oportunidades",
    "Oportunidades",
    "商机"
  ],
  "Leads": [
    "Leads",
    "Leads",
    "Leads",
    "销售线索"
  ],
  "Mensagens": [
    "Messages",
    "Mensajes",
    "Mensagens",
    "消息"
  ],
  "Assistente IA": [
    "AI assistant",
    "Asistente de IA",
    "Assistente de IA",
    "AI 助手"
  ],
  "Formulário de Orçamento": [
    "Quote form",
    "Formulario de presupuesto",
    "Formulário de orçamento",
    "报价表单"
  ],
  "Perfil da Empresa": [
    "Company profile",
    "Perfil de empresa",
    "Perfil da empresa",
    "企业资料"
  ],
  "Informações Gerais": [
    "General information",
    "Información general",
    "Informações gerais",
    "基本信息"
  ],
  "Categorias": [
    "Categories",
    "Categorías",
    "Categorias",
    "分类"
  ],
  "Produtos e Serviços": [
    "Products and services",
    "Productos y servicios",
    "Produtos e serviços",
    "产品与服务"
  ],
  "Projetos": [
    "Projects",
    "Proyectos",
    "Projetos",
    "项目"
  ],
  "Materiais": [
    "Materials",
    "Materiales",
    "Materiais",
    "资料"
  ],
  "Fotos e Vídeos": [
    "Photos and videos",
    "Fotos y vídeos",
    "Fotografias e vídeos",
    "照片与视频"
  ],
  "Perguntas": [
    "Questions",
    "Preguntas",
    "Perguntas",
    "问题"
  ],
  "Divulgação": [
    "Promotion",
    "Promoción",
    "Divulgação",
    "推广"
  ],
  "Publicidade / Avalia Solar Ads": [
    "Advertising / Avalia Solar Ads",
    "Publicidad / Avalia Solar Ads",
    "Publicidade / Avalia Solar Ads",
    "广告／Avalia Solar Ads"
  ],
  "Descrição Patrocinada": [
    "Sponsored description",
    "Descripción patrocinada",
    "Descrição patrocinada",
    "赞助描述"
  ],
  "Integrações": [
    "Integrations",
    "Integraciones",
    "Integrações",
    "集成"
  ],
  "Integração de Leads": [
    "Lead integration",
    "Integración de leads",
    "Integração de leads",
    "线索集成"
  ],
  "Conta": [
    "Account",
    "Cuenta",
    "Conta",
    "账户"
  ],
  "Equipe e Membros": [
    "Team and members",
    "Equipo y miembros",
    "Equipa e membros",
    "团队与成员"
  ],
  "Plano e Assinatura": [
    "Plan and subscription",
    "Plan y suscripción",
    "Plano e subscrição",
    "套餐与订阅"
  ],
  "Suporte e Treinamento": [
    "Support and training",
    "Soporte y formación",
    "Apoio e formação",
    "支持与培训"
  ],
  "Desempenho": [
    "Performance",
    "Rendimiento",
    "Desempenho",
    "表现"
  ],
  "Abrir todas as áreas": [
    "Open all sections",
    "Abrir todas las secciones",
    "Abrir todas as áreas",
    "打开所有栏目"
  ],
  "Mais": [
    "More",
    "Más",
    "Mais",
    "更多"
  ],
  "Recurso bloqueado": [
    "Locked feature",
    "Función bloqueada",
    "Funcionalidade bloqueada",
    "功能已锁定"
  ],
  "Central de mensagens": [
    "Message center",
    "Centro de mensajes",
    "Centro de mensagens",
    "消息中心"
  ],
  "Novas mensagens": [
    "New messages",
    "Nuevos mensajes",
    "Novas mensagens",
    "新消息"
  ],
  "Alternar Empresa": [
    "Switch company",
    "Cambiar empresa",
    "Mudar de empresa",
    "切换企业"
  ],
  "Sair": [
    "Sign out",
    "Cerrar sesión",
    "Terminar sessão",
    "退出登录"
  ],
  "Navegação do dashboard": [
    "Dashboard navigation",
    "Navegación del panel",
    "Navegação do painel",
    "控制台导航"
  ],
  "Navegação do painel": [
    "Dashboard navigation",
    "Navegación del panel",
    "Navegação do painel",
    "控制台导航"
  ],
  "Expandir menu": [
    "Expand menu",
    "Expandir menú",
    "Expandir menu",
    "展开菜单"
  ],
  "Recolher menu": [
    "Collapse menu",
    "Contraer menú",
    "Recolher menu",
    "收起菜单"
  ],
  "Menu": [
    "Menu",
    "Menú",
    "Menu",
    "菜单"
  ],
  "Mais opções": [
    "More options",
    "Más opciones",
    "Mais opções",
    "更多选项"
  ],
  "Fechar menu": [
    "Close menu",
    "Cerrar menú",
    "Fechar menu",
    "关闭菜单"
  ],
  "Mais opções do painel": [
    "More dashboard options",
    "Más opciones del panel",
    "Mais opções do painel",
    "更多控制台选项"
  ],
  "Carregando painel...": [
    "Loading dashboard...",
    "Cargando panel...",
    "A carregar painel...",
    "正在加载控制台…"
  ],
  "Notificações": [
    "Notifications",
    "Notificaciones",
    "Notificações",
    "通知"
  ],
  "Voltar ao Dashboard": [
    "Back to dashboard",
    "Volver al panel",
    "Voltar ao painel",
    "返回控制台"
  ],
  "Desfazer": [
    "Undo",
    "Deshacer",
    "Anular",
    "撤销"
  ],
  "Suas Notificações ({count})": [
    "Your notifications ({count})",
    "Tus notificaciones ({count})",
    "As suas notificações ({count})",
    "您的通知（{count}）"
  ],
  "Acompanhe propostas, mensagens diretas, avaliações e alertas do sistema.": [
    "Track proposals, direct messages, reviews and system alerts.",
    "Sigue propuestas, mensajes directos, reseñas y alertas del sistema.",
    "Acompanhe propostas, mensagens diretas, avaliações e alertas do sistema.",
    "查看报价、私信、评价和系统提醒。"
  ],
  "Marcar como lidas": [
    "Mark as read",
    "Marcar como leídas",
    "Marcar como lidas",
    "标记为已读"
  ],
  "Atualizar": [
    "Refresh",
    "Actualizar",
    "Atualizar",
    "刷新"
  ],
  "Carregando notificações...": [
    "Loading notifications...",
    "Cargando notificaciones...",
    "A carregar notificações...",
    "正在加载通知…"
  ],
  "Sua caixa está limpa": [
    "Your inbox is clear",
    "Tu bandeja está vacía",
    "A sua caixa está vazia",
    "收件箱已清空"
  ],
  "Você não possui notificações pendentes no momento.": [
    "You have no pending notifications.",
    "No tienes notificaciones pendientes.",
    "Não tem notificações pendentes de momento.",
    "目前没有待处理通知。"
  ],
  "Hoje": [
    "Today",
    "Hoy",
    "Hoje",
    "今天"
  ],
  "Ontem": [
    "Yesterday",
    "Ayer",
    "Ontem",
    "昨天"
  ],
  "Últimos 7 dias": [
    "Last 7 days",
    "Últimos 7 días",
    "Últimos 7 dias",
    "过去 7 天"
  ],
  "Mais antigas": [
    "Older",
    "Anteriores",
    "Mais antigas",
    "更早"
  ],
  "Todas": [
    "All",
    "Todas",
    "Todas",
    "全部"
  ],
  "Não lidas": [
    "Unread",
    "No leídas",
    "Não lidas",
    "未读"
  ],
  "Orçamentos": [
    "Quote requests",
    "Presupuestos",
    "Orçamentos",
    "报价请求"
  ],
  "Sistema": [
    "System",
    "Sistema",
    "Sistema",
    "系统"
  ],
  "Novos orçamentos disponíveis": [
    "New quote requests available",
    "Nuevos presupuestos disponibles",
    "Novos pedidos de orçamento disponíveis",
    "有新的报价请求"
  ],
  "Notificação não lida": [
    "Unread notification",
    "Notificación no leída",
    "Notificação não lida",
    "未读通知"
  ],
  "Notificação": [
    "Notification",
    "Notificación",
    "Notificação",
    "通知"
  ],
  "Não lida": [
    "Unread",
    "No leída",
    "Não lida",
    "未读"
  ],
  "Marcar como não lida": [
    "Mark as unread",
    "Marcar como no leída",
    "Marcar como não lida",
    "标记为未读"
  ],
  "Marcar como lida": [
    "Mark as read",
    "Marcar como leída",
    "Marcar como lida",
    "标记为已读"
  ],
  "Arquivar": [
    "Archive",
    "Archivar",
    "Arquivar",
    "归档"
  ],
  "Desativar deste tipo": [
    "Disable this type",
    "Desactivar este tipo",
    "Desativar este tipo",
    "禁用此类通知"
  ],
  "Reportar problema": [
    "Report a problem",
    "Informar de un problema",
    "Comunicar problema",
    "报告问题"
  ],
  "Agora": [
    "Now",
    "Ahora",
    "Agora",
    "刚刚"
  ],
  "Fique por dentro de tudo o que acontece na plataforma Avalia Solar.": [
    "Stay up to date with everything happening on Avalia Solar.",
    "Mantente al día con lo que ocurre en Avalia Solar.",
    "Mantenha-se a par do que acontece no Avalia Solar.",
    "了解 Avalia Solar 平台动态。"
  ],
  "Marcar todas como lidas": [
    "Mark all as read",
    "Marcar todas como leídas",
    "Marcar todas como lidas",
    "全部标记为已读"
  ],
  "Total recebido": [
    "Total received",
    "Total recibido",
    "Total recebido",
    "收到总数"
  ],
  "Aguardando leitura": [
    "Awaiting reading",
    "Pendientes de lectura",
    "A aguardar leitura",
    "等待读取"
  ],
  "Lidas": [
    "Read",
    "Leídas",
    "Lidas",
    "已读"
  ],
  "Histórico de leitura": [
    "Reading history",
    "Historial de lectura",
    "Histórico de leitura",
    "阅读记录"
  ],
  "Preferências": [
    "Preferences",
    "Preferencias",
    "Preferências",
    "偏好"
  ],
  "Ativas": [
    "Active",
    "Activas",
    "Ativas",
    "已启用"
  ],
  "E-mail / Push ativado": [
    "Email / push enabled",
    "Correo / push activado",
    "E-mail / push ativo",
    "邮件／推送已启用"
  ],
  "Respostas": [
    "Replies",
    "Respuestas",
    "Respostas",
    "回复"
  ],
  "Sem notificações por aqui": [
    "No notifications here",
    "No hay notificaciones",
    "Sem notificações",
    "暂无通知"
  ],
  "Nós avisaremos você quando receber novas respostas, conquistas ou novidades.": [
    "We will notify you about new replies, achievements or updates.",
    "Te avisaremos de nuevas respuestas, logros o novedades.",
    "Avisaremos quando receber novas respostas, conquistas ou novidades.",
    "有新回复、成就或动态时，我们会通知您。"
  ],
  "Ver detalhe": [
    "View details",
    "Ver detalles",
    "Ver detalhes",
    "查看详情"
  ],
  "Configurações de alerta": [
    "Alert settings",
    "Configuración de alertas",
    "Definições de alertas",
    "提醒设置"
  ],
  "Ative notificações push no navegador ou por e-mail para receber alertas em tempo real.": [
    "Enable browser push or email notifications for real-time alerts.",
    "Activa notificaciones push o por correo para recibir alertas en tiempo real.",
    "Ative notificações push no navegador ou por e-mail para receber alertas em tempo real.",
    "启用浏览器推送或邮件通知，接收实时提醒。"
  ],
  "Notificações por e-mail": [
    "Email notifications",
    "Notificaciones por correo",
    "Notificações por e-mail",
    "邮件通知"
  ],
  "Respostas de empresas": [
    "Company replies",
    "Respuestas de empresas",
    "Respostas de empresas",
    "企业回复"
  ],
  "Novas conquistas": [
    "New achievements",
    "Nuevos logros",
    "Novas conquistas",
    "新成就"
  ],
  "Atualizações de sistema": [
    "System updates",
    "Actualizaciones del sistema",
    "Atualizações do sistema",
    "系统更新"
  ],
  "Gerenciar preferências": [
    "Manage preferences",
    "Gestionar preferencias",
    "Gerir preferências",
    "管理偏好"
  ],
  "Meu painel": [
    "My dashboard",
    "Mi panel",
    "O meu painel",
    "我的控制台"
  ],
  "MEU PAINEL": [
    "MY DASHBOARD",
    "MI PANEL",
    "O MEU PAINEL",
    "我的控制台"
  ],
  "Painel": [
    "Dashboard",
    "Panel",
    "Painel",
    "控制台"
  ],
  "Meu perfil": [
    "My profile",
    "Mi perfil",
    "O meu perfil",
    "我的资料"
  ],
  "Favoritos": [
    "Favorites",
    "Favoritos",
    "Favoritos",
    "收藏"
  ],
  "Minhas propostas": [
    "My proposals",
    "Mis propuestas",
    "As minhas propostas",
    "我的报价"
  ],
  "Chat": [
    "Chat",
    "Chat",
    "Chat",
    "聊天"
  ],
  "Soluções que uso": [
    "Solutions I use",
    "Soluciones que utilizo",
    "Soluções que utilizo",
    "我使用的方案"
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
  "Ajuda e suporte": [
    "Help and support",
    "Ayuda y soporte",
    "Ajuda e apoio",
    "帮助与支持"
  ],
  "Visão geral": [
    "Overview",
    "Vista general",
    "Visão geral",
    "概览"
  ],
  "Minhas avaliações": [
    "My reviews",
    "Mis reseñas",
    "As minhas avaliações",
    "我的评价"
  ],
  "Produtos que uso": [
    "Products I use",
    "Productos que utilizo",
    "Produtos que utilizo",
    "我使用的产品"
  ],
  "Detalhes do perfil": [
    "Profile details",
    "Detalles del perfil",
    "Dados do perfil",
    "资料详情"
  ],
  "Perfil": [
    "Profile",
    "Perfil",
    "Perfil",
    "资料"
  ],
  "Fechar menu de navegação": [
    "Close navigation menu",
    "Cerrar menú de navegación",
    "Fechar menu de navegação",
    "关闭导航菜单"
  ],
  "Abrir menu de navegação": [
    "Open navigation menu",
    "Abrir menú de navegación",
    "Abrir menu de navegação",
    "打开导航菜单"
  ],
  "Central de Ajuda e Suporte Avalia Solar": [
    "Avalia Solar help and support center",
    "Centro de ayuda y soporte Avalia Solar",
    "Centro de ajuda e apoio Avalia Solar",
    "Avalia Solar 帮助中心"
  ],
  "Abrir Central de Ajuda e Suporte": [
    "Open help and support center",
    "Abrir centro de ayuda y soporte",
    "Abrir centro de ajuda e apoio",
    "打开帮助中心"
  ],
  "Ajuda": [
    "Help",
    "Ayuda",
    "Ajuda",
    "帮助"
  ],
  "Abrir perfil da conta": [
    "Open account profile",
    "Abrir perfil de la cuenta",
    "Abrir perfil da conta",
    "打开账户资料"
  ],
  "Minha conta": [
    "My account",
    "Mi cuenta",
    "A minha conta",
    "我的账户"
  ],
  "Administrador": [
    "Administrator",
    "Administrador",
    "Administrador",
    "管理员"
  ],
  "Empresa": [
    "Company",
    "Empresa",
    "Empresa",
    "企业"
  ],
  "Avaliador": [
    "Reviewer",
    "Evaluador",
    "Avaliador",
    "评价者"
  ],
  "Telefone": [
    "Phone",
    "Teléfono",
    "Telefone",
    "电话"
  ],
  "Local": [
    "Location",
    "Ubicación",
    "Local",
    "所在地"
  ],
  "Status": [
    "Status",
    "Estado",
    "Estado",
    "状态"
  ],
  "Aprovado": [
    "Approved",
    "Aprobado",
    "Aprovado",
    "已批准"
  ],
  "Pendente": [
    "Pending",
    "Pendiente",
    "Pendente",
    "待处理"
  ],
  "Aparência": [
    "Appearance",
    "Apariencia",
    "Aparência",
    "外观"
  ],
  "Adicionar empresa": [
    "Add company",
    "Añadir empresa",
    "Adicionar empresa",
    "添加企业"
  ],
  "Coletar QR": [
    "Collect via QR",
    "Recopilar por QR",
    "Recolher por QR",
    "通过二维码收集"
  ],
  "Ações da notificação": [
    "Notification actions",
    "Acciones de notificación",
    "Ações da notificação",
    "通知操作"
  ],
  "Notificações do tipo {category} pausadas.": [
    "Notifications of type {category} paused.",
    "Notificaciones de tipo {category} pausadas.",
    "Notificações do tipo {category} em pausa.",
    "已暂停 {category} 类型的通知。"
  ],
  "Reportado ao time de suporte.": [
    "Reported to support.",
    "Comunicado al equipo de soporte.",
    "Comunicado à equipa de apoio.",
    "已向支持团队报告。"
  ]
};
export function dashboardText(locale: Locale, source: string): string {
  const index = TARGETS.indexOf(locale);
  if (index < 0 || !Object.prototype.hasOwnProperty.call(COPY, source)) return source;
  return COPY[source][index] || source;
}
