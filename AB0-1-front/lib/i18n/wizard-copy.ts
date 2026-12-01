import type { Locale } from './navigation';

const COPY: Record<string, readonly string[]> = {
  "Capacidade de Recarga Estimada": [
    "Estimated charging capacity",
    "Capacidad de recarga estimada",
    "Capacidade de carregamento estimada",
    "预计充电功率"
  ],
  "Faixa de Consumo de Energia": [
    "Energy consumption range",
    "Rango de consumo energético",
    "Intervalo de consumo de energia",
    "用电量范围"
  ],
  "Capacidade de recarga": [
    "Charging capacity",
    "Capacidad de recarga",
    "Capacidade de carregamento",
    "充电功率"
  ],
  "Consumo mensal de energia": [
    "Monthly energy consumption",
    "Consumo mensual de energía",
    "Consumo mensal de energia",
    "每月用电量"
  ],
  "Selecione a capacidade desejada": [
    "Select the desired capacity",
    "Selecciona la capacidad deseada",
    "Selecione a capacidade pretendida",
    "选择所需功率"
  ],
  "Média mensal na conta de luz": [
    "Average monthly electricity bill",
    "Factura eléctrica mensual media",
    "Média mensal da fatura de eletricidade",
    "平均每月电费"
  ],
  "Wallbox Residencial (até 7,4 kW)": [
    "Residential wallbox (up to 7.4 kW)",
    "Wallbox residencial (hasta 7,4 kW)",
    "Wallbox residencial (até 7,4 kW)",
    "家用充电桩（最高 7.4 kW）"
  ],
  "Comercial / Semirrápido (11 kW a 22 kW)": [
    "Commercial / semi-fast (11 kW to 22 kW)",
    "Comercial / semirrápido (11 kW a 22 kW)",
    "Comercial / semirrápido (11 kW a 22 kW)",
    "商用／半快速（11 kW 至 22 kW）"
  ],
  "Estação DC Rápida / Frotas": [
    "DC fast charging / fleets",
    "Estación de carga rápida DC / flotas",
    "Estação de carregamento rápido DC / frotas",
    "直流快充站／车队"
  ],
  "Não sei informar": [
    "Not sure",
    "No lo sé",
    "Não sei indicar",
    "不确定"
  ],
  "Até R$ 300/mês": [
    "Up to R$ 300/month",
    "Hasta R$ 300/mes",
    "Até R$ 300/mês",
    "每月不超过 R$ 300"
  ],
  "R$ 300 a R$ 500/mês": [
    "R$ 300–500/month",
    "R$ 300 a R$ 500/mes",
    "R$ 300 a R$ 500/mês",
    "每月 R$ 300 至 R$ 500"
  ],
  "R$ 500 a R$ 1.000/mês": [
    "R$ 500–1,000/month",
    "R$ 500 a R$ 1.000/mes",
    "R$ 500 a R$ 1.000/mês",
    "每月 R$ 500 至 R$ 1,000"
  ],
  "Acima de R$ 1.000/mês": [
    "Over R$ 1,000/month",
    "Más de R$ 1.000/mes",
    "Acima de R$ 1.000/mês",
    "每月超过 R$ 1,000"
  ],
  "Tipo de Instalação": [
    "Installation type",
    "Tipo de instalación",
    "Tipo de instalação",
    "安装类型"
  ],
  "Tipo de instalação": [
    "Installation type",
    "Tipo de instalación",
    "Tipo de instalação",
    "安装类型"
  ],
  "Telhado Cerâmico": [
    "Tile roof",
    "Tejado de tejas",
    "Telhado de telha cerâmica",
    "陶瓦屋顶"
  ],
  "Telhado Metálico": [
    "Metal roof",
    "Tejado metálico",
    "Telhado metálico",
    "金属屋顶"
  ],
  "Laje plana": [
    "Flat concrete roof",
    "Cubierta plana",
    "Laje plana",
    "平屋顶"
  ],
  "Solo": [
    "Ground",
    "Suelo",
    "Solo",
    "地面"
  ],
  "Garagem / Vaga": [
    "Garage / parking space",
    "Garaje / plaza de aparcamiento",
    "Garagem / lugar de estacionamento",
    "车库／停车位"
  ],
  "Outro": [
    "Other",
    "Otro",
    "Outro",
    "其他"
  ],
  "Prazo de Decisão": [
    "Decision timeframe",
    "Plazo de decisión",
    "Prazo de decisão",
    "决策时间"
  ],
  "Prazo desejado": [
    "Desired timeframe",
    "Plazo deseado",
    "Prazo pretendido",
    "期望时间"
  ],
  "O mais rápido possível": [
    "As soon as possible",
    "Lo antes posible",
    "O mais rapidamente possível",
    "尽快"
  ],
  "Em até 6 meses": [
    "Within 6 months",
    "En un máximo de 6 meses",
    "Até 6 meses",
    "6 个月内"
  ],
  "Ainda estou pesquisando": [
    "Still researching",
    "Aún estoy investigando",
    "Ainda estou a pesquisar",
    "仍在了解"
  ],
  "Local da Instalação": [
    "Installation location",
    "Lugar de instalación",
    "Local da instalação",
    "安装地点"
  ],
  "Buscando endereço...": [
    "Looking up address...",
    "Buscando dirección...",
    "A pesquisar morada...",
    "正在查询地址…"
  ],
  "Digite seu CEP (Ex.: 01310-100) ou Cidade/UF": [
    "Enter Brazilian postal code (e.g. 01310-100) or city/state",
    "Introduce el código postal brasileño (ej.: 01310-100) o ciudad/estado",
    "Introduza o código postal brasileiro (ex.: 01310-100) ou cidade/estado",
    "输入巴西邮编（如 01310-100）或城市／州"
  ],
  "+ Adicionar observações adicionais": [
    "+ Add additional notes",
    "+ Añadir observaciones",
    "+ Adicionar observações",
    "＋添加备注"
  ],
  "Observações Adicionais (opcional)": [
    "Additional notes (optional)",
    "Observaciones adicionales (opcional)",
    "Observações adicionais (opcional)",
    "其他备注（选填）"
  ],
  "Ocultar": [
    "Hide",
    "Ocultar",
    "Ocultar",
    "隐藏"
  ],
  "Ex: Instalação trifásica, telhado voltado para o norte...": [
    "E.g. three-phase installation, north-facing roof...",
    "Ej.: instalación trifásica, tejado orientado al norte...",
    "Ex.: instalação trifásica, telhado orientado a norte...",
    "例如：三相供电、朝北屋顶…"
  ],
  "Solução & Projeto": [
    "Solution & project",
    "Solución y proyecto",
    "Solução e projeto",
    "方案与项目"
  ],
  "Editar solução e projeto": [
    "Edit solution and project",
    "Editar solución y proyecto",
    "Editar solução e projeto",
    "编辑方案与项目"
  ],
  "Editar": [
    "Edit",
    "Editar",
    "Editar",
    "编辑"
  ],
  "Detalhes & Local": [
    "Details & location",
    "Detalles y ubicación",
    "Detalhes e localização",
    "详情与地点"
  ],
  "Não especificado": [
    "Not specified",
    "Sin especificar",
    "Não especificado",
    "未指定"
  ],
  "Local não informado": [
    "Location not provided",
    "Ubicación no indicada",
    "Local não indicado",
    "未提供地点"
  ],
  "Editar detalhes do projeto": [
    "Edit project details",
    "Editar detalles del proyecto",
    "Editar detalhes do projeto",
    "编辑项目详情"
  ],
  "Solicitante": [
    "Requester",
    "Solicitante",
    "Requerente",
    "申请人"
  ],
  "Editar dados de contato": [
    "Edit contact details",
    "Editar datos de contacto",
    "Editar dados de contacto",
    "编辑联系信息"
  ],
  "Sua solicitação será enviada com prioridade para {name}.": [
    "Your request will be sent to {name} as a priority.",
    "Tu solicitud se enviará prioritariamente a {name}.",
    "O seu pedido será enviado prioritariamente para {name}.",
    "您的请求将优先发送给{name}。"
  ],
  "Sua solicitação será distribuída para empresas credenciadas da sua região.": [
    "Your request will be distributed to accredited companies in your region.",
    "Tu solicitud se distribuirá a empresas acreditadas de tu región.",
    "O seu pedido será distribuído a empresas credenciadas da sua região.",
    "您的请求将分发给您所在地区的认证企业。"
  ],
  "Validação de Segurança": [
    "Security verification",
    "Verificación de seguridad",
    "Validação de segurança",
    "安全验证"
  ],
  "Digite o código de 6 dígitos que enviamos para": [
    "Enter the 6-digit code we sent to",
    "Introduce el código de 6 dígitos que enviamos a",
    "Introduza o código de 6 dígitos que enviámos para",
    "请输入发送至以下地址的 6 位验证码："
  ],
  "Código de verificação de 6 dígitos": [
    "6-digit verification code",
    "Código de verificación de 6 dígitos",
    "Código de verificação de 6 dígitos",
    "6 位验证码"
  ],
  "Verificando...": [
    "Verifying...",
    "Verificando...",
    "A verificar...",
    "正在验证…"
  ],
  "Confirmar código": [
    "Confirm code",
    "Confirmar código",
    "Confirmar código",
    "确认验证码"
  ],
  "Reenviar código em {seconds}s": [
    "Resend code in {seconds}s",
    "Reenviar código en {seconds}s",
    "Reenviar código em {seconds}s",
    "{seconds} 秒后重新发送"
  ],
  "Não recebeu? Reenviar código": [
    "Didn't receive it? Resend code",
    "¿No lo recibiste? Reenviar código",
    "Não recebeu? Reenviar código",
    "未收到？重新发送"
  ],
  "Solicitação Enviada com Sucesso!": [
    "Request sent successfully!",
    "¡Solicitud enviada correctamente!",
    "Pedido enviado com sucesso!",
    "请求已成功发送！"
  ],
  "Sua solicitação foi recebida pelas empresas abaixo, que entrarão em contato:": [
    "Your request was received by the companies below, which will contact you:",
    "Las siguientes empresas han recibido tu solicitud y se pondrán en contacto contigo:",
    "O seu pedido foi recebido pelas empresas abaixo, que entrarão em contacto:",
    "以下企业已收到您的请求，并将与您联系："
  ],
  "Sua solicitação foi registrada com sucesso e será distribuída para as empresas elegíveis.": [
    "Your request was registered successfully and will be distributed to eligible companies.",
    "Tu solicitud se ha registrado correctamente y se distribuirá a las empresas elegibles.",
    "O seu pedido foi registado com sucesso e será distribuído às empresas elegíveis.",
    "您的请求已成功登记，将分发给符合条件的企业。"
  ],
  "Empresa credenciada": [
    "Accredited company",
    "Empresa acreditada",
    "Empresa credenciada",
    "认证企业"
  ],
  "Acompanhe o andamento das suas propostas e converse com as instaladoras diretamente em": [
    "Track your proposals and contact installers directly in",
    "Sigue tus propuestas y contacta con instaladores directamente en",
    "Acompanhe as suas propostas e contacte os instaladores diretamente em",
    "您可以在以下页面跟踪报价并直接联系安装商："
  ],
  "Minhas propostas": [
    "My proposals",
    "Mis propuestas",
    "As minhas propostas",
    "我的报价"
  ],
  "Ver Minhas Propostas": [
    "View my proposals",
    "Ver mis propuestas",
    "Ver as minhas propostas",
    "查看我的报价"
  ],
  "Concluir": [
    "Done",
    "Finalizar",
    "Concluir",
    "完成"
  ],
  "O consentimento é obrigatório para continuar.": [
    "Consent is required to continue.",
    "El consentimiento es obligatorio para continuar.",
    "O consentimento é obrigatório para continuar.",
    "必须同意才能继续。"
  ],
  "Concordo com os": [
    "I agree to the",
    "Acepto los",
    "Concordo com os",
    "我同意"
  ],
  "Termos de Uso": [
    "Terms of Use",
    "Términos de uso",
    "Termos de utilização",
    "使用条款"
  ],
  "e a": [
    "and the",
    "y la",
    "e a",
    "和"
  ],
  "Política de Privacidade": [
    "Privacy Policy",
    "Política de privacidad",
    "Política de privacidade",
    "隐私政策"
  ],
  ". Autorizo o envio da solicitação para instaladoras e integradores credenciados.": [
    ". I authorize sending my request to accredited installers and integrators.",
    ". Autorizo el envío de mi solicitud a instaladores e integradores acreditados.",
    ". Autorizo o envio do pedido a instaladores e integradores credenciados.",
    "。我授权将请求发送给认证安装商与集成商。"
  ],
  "Os documentos legais vinculados estão em português do Brasil.": [
    "The linked legal documents are in Brazilian Portuguese.",
    "Los documentos legales enlazados están en portugués de Brasil.",
    "Os documentos legais ligados estão em português do Brasil.",
    "链接的法律文件为巴西葡萄牙语版本。"
  ],
  "Selecione as opções do projeto.": [
    "Select the project options.",
    "Selecciona las opciones del proyecto.",
    "Selecione as opções do projeto.",
    "请选择项目选项。"
  ],
  "Preencha as informações obrigatórias do projeto.": [
    "Complete the required project information.",
    "Completa la información obligatoria del proyecto.",
    "Preencha as informações obrigatórias do projeto.",
    "请填写必需的项目信息。"
  ],
  "E-mail inválido.": [
    "Invalid email.",
    "Correo electrónico no válido.",
    "E-mail inválido.",
    "电子邮件无效。"
  ],
  "O consentimento é obrigatório.": [
    "Consent is required.",
    "El consentimiento es obligatorio.",
    "O consentimento é obrigatório.",
    "必须同意。"
  ],
  "Preencha seus dados de contato.": [
    "Enter your contact details.",
    "Introduce tus datos de contacto.",
    "Preencha os seus dados de contacto.",
    "请填写联系信息。"
  ],
  "Informe o código de 6 dígitos.": [
    "Enter the 6-digit code.",
    "Introduce el código de 6 dígitos.",
    "Introduza o código de 6 dígitos.",
    "请输入 6 位验证码。"
  ],
  "Código reenviado com sucesso!": [
    "Code resent successfully!",
    "¡Código reenviado correctamente!",
    "Código reenviado com sucesso!",
    "验证码已重新发送！"
  ],
  "Não foi possível reenviar o código.": [
    "Could not resend the code.",
    "No se pudo reenviar el código.",
    "Não foi possível reenviar o código.",
    "无法重新发送验证码。"
  ],
  "Erro ao iniciar orçamento.": [
    "Could not start the quote request.",
    "No se pudo iniciar la solicitud de presupuesto.",
    "Não foi possível iniciar o pedido de orçamento.",
    "无法发起报价请求。"
  ],
  "Erro ao reenviar código.": [
    "Could not resend code.",
    "Error al reenviar el código.",
    "Erro ao reenviar o código.",
    "重新发送验证码失败。"
  ],
  "Código de verificação incorreto ou expirado.": [
    "Incorrect or expired verification code.",
    "Código de verificación incorrecto o caducado.",
    "Código de verificação incorreto ou expirado.",
    "验证码错误或已过期。"
  ]
};
const TARGETS: Locale[] = ['en', 'es', 'pt-PT', 'zh-CN'];

export function wizardText(locale: Locale, source: string): string {
  const index = TARGETS.indexOf(locale);
  if (index < 0 || !Object.prototype.hasOwnProperty.call(COPY, source)) return source;
  return COPY[source][index] || source;
}

// Canonical payload values remain unchanged. Only render their localized labels.
const REVIEW_LABELS: Record<string, string> = {
  'Ate R$ 300': 'Até R$ 300/mês', 'R$ 300 a R$ 500': 'R$ 300 a R$ 500/mês',
  'R$ 500 a R$ 1.000': 'R$ 500 a R$ 1.000/mês', 'Acima de R$ 1.000': 'Acima de R$ 1.000/mês',
  'Nao sei': 'Não sei informar', 'Agora': 'O mais rápido possível', 'Mais de 6 meses': 'Ainda estou pesquisando',
};
export function wizardReviewText(locale: Locale, value: string): string {
  if (locale === 'pt-BR') return value;
  return wizardText(locale, REVIEW_LABELS[value] || value);
}
