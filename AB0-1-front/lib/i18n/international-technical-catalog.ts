import type { InternationalLocale } from './routes';
import { PRODUCT_LABELS } from './product-labels';

const LOCALES: readonly InternationalLocale[] = ['en', 'es', 'pt-PT', 'zh-CN'];
export const TECHNICAL_LABELS: Record<string, readonly string[]> = {
  "Potência Nominal": [
    "Rated power",
    "Potencia nominal",
    "Potência nominal",
    "额定功率"
  ],
  "Eficiência": [
    "Efficiency",
    "Eficiencia",
    "Eficiência",
    "效率"
  ],
  "Tipo de Célula": [
    "Cell type",
    "Tipo de célula",
    "Tipo de célula",
    "电池片类型"
  ],
  "Tensão Vmp": [
    "Vmp voltage",
    "Tensión Vmp",
    "Tensão Vmp",
    "Vmp 电压"
  ],
  "Corrente Imp": [
    "Imp current",
    "Corriente Imp",
    "Corrente Imp",
    "Imp 电流"
  ],
  "Coeficiente de Temperatura": [
    "Temperature coefficient",
    "Coeficiente de temperatura",
    "Coeficiente de temperatura",
    "温度系数"
  ],
  "Dimensões": [
    "Dimensions",
    "Dimensiones",
    "Dimensões",
    "尺寸"
  ],
  "Peso": [
    "Weight",
    "Peso",
    "Peso",
    "重量"
  ],
  "Garantia do Produto": [
    "Product warranty",
    "Garantía del producto",
    "Garantia do produto",
    "产品质保"
  ],
  "Garantia de Performance": [
    "Performance warranty",
    "Garantía de rendimiento",
    "Garantia de desempenho",
    "性能质保"
  ],
  "Certificações": [
    "Certifications",
    "Certificaciones",
    "Certificações",
    "认证"
  ],
  "Proteção IP": [
    "IP rating",
    "Protección IP",
    "Proteção IP",
    "IP 防护等级"
  ],
  "Tipo": [
    "Type",
    "Tipo",
    "Tipo",
    "类型"
  ],
  "Quantidade de MPPT": [
    "MPPT count",
    "Cantidad de MPPT",
    "Número de MPPT",
    "MPPT 数量"
  ],
  "Eficiência Máxima": [
    "Maximum efficiency",
    "Eficiencia máxima",
    "Eficiência máxima",
    "最大效率"
  ],
  "Faixa de Tensão MPPT": [
    "MPPT voltage range",
    "Rango de tensión MPPT",
    "Intervalo de tensão MPPT",
    "MPPT 电压范围"
  ],
  "Fases": [
    "Phases",
    "Fases",
    "Fases",
    "相数"
  ],
  "Monitoramento WiFi": [
    "Wi-Fi monitoring",
    "Monitorización WiFi",
    "Monitorização WiFi",
    "Wi-Fi 监控"
  ],
  "Compatível com Bateria": [
    "Battery compatible",
    "Compatible con batería",
    "Compatível com bateria",
    "兼容电池"
  ],
  "Garantia": [
    "Warranty",
    "Garantía",
    "Garantia",
    "质保"
  ],
  "Nível de Ruído": [
    "Noise level",
    "Nivel de ruido",
    "Nível de ruído",
    "噪声等级"
  ],
  "Capacidade Nominal": [
    "Rated capacity",
    "Capacidad nominal",
    "Capacidade nominal",
    "额定容量"
  ],
  "Tecnologia": [
    "Technology",
    "Tecnología",
    "Tecnologia",
    "技术"
  ],
  "Ciclos de Vida": [
    "Life cycles",
    "Ciclos de vida",
    "Ciclos de vida",
    "循环寿命"
  ],
  "Profundidade de Descarga": [
    "Depth of discharge",
    "Profundidad de descarga",
    "Profundidade de descarga",
    "放电深度"
  ],
  "Potência de Saída": [
    "Output power",
    "Potencia de salida",
    "Potência de saída",
    "输出功率"
  ],
  "Tensão Nominal": [
    "Rated voltage",
    "Tensión nominal",
    "Tensão nominal",
    "额定电压"
  ],
  "Expansível Modular": [
    "Modular expansion",
    "Expansión modular",
    "Expansão modular",
    "模块化扩展"
  ],
  "Potência Máxima": [
    "Maximum power",
    "Potencia máxima",
    "Potência máxima",
    "最大功率"
  ],
  "Tipo de Conector": [
    "Connector type",
    "Tipo de conector",
    "Tipo de conector",
    "连接器类型"
  ],
  "Corrente Máxima": [
    "Maximum current",
    "Corriente máxima",
    "Corrente máxima",
    "最大电流"
  ],
  "Compatível OCPP": [
    "OCPP compatible",
    "Compatible con OCPP",
    "Compatível com OCPP",
    "兼容 OCPP"
  ],
  "Conexão WiFi": [
    "Wi-Fi connection",
    "Conexión WiFi",
    "Ligação WiFi",
    "Wi-Fi 连接"
  ],
  "App Mobile": [
    "Mobile app",
    "Aplicación móvil",
    "Aplicação móvel",
    "移动应用"
  ],
  "Balanceamento Dinâmico de Carga": [
    "Dynamic load balancing",
    "Balanceo dinámico de carga",
    "Equilíbrio dinâmico de carga",
    "动态负载均衡"
  ],
  "Leitor RFID": [
    "RFID reader",
    "Lector RFID",
    "Leitor RFID",
    "RFID 读卡器"
  ],
  "Aplicação Principal": [
    "Main application",
    "Aplicación principal",
    "Aplicação principal",
    "主要用途"
  ],
  "Conectores Disponíveis": [
    "Available connectors",
    "Conectores disponibles",
    "Conectores disponíveis",
    "可用连接器"
  ],
  "Faixa de Tensão": [
    "Voltage range",
    "Rango de tensión",
    "Intervalo de tensão",
    "电压范围"
  ],
  "Faixa de Corrente": [
    "Current range",
    "Rango de corriente",
    "Intervalo de corrente",
    "电流范围"
  ],
  "Tipo de Refrigeração": [
    "Cooling type",
    "Tipo de refrigeración",
    "Tipo de refrigeração",
    "冷却方式"
  ],
  "Pagamento Integrado": [
    "Integrated payment",
    "Pago integrado",
    "Pagamento integrado",
    "集成支付"
  ],
  "Versão OCPP Suportada": [
    "Supported OCPP version",
    "Versión OCPP compatible",
    "Versão OCPP suportada",
    "支持的 OCPP 版本"
  ],
  "Cobrança Integrada": [
    "Integrated billing",
    "Facturación integrada",
    "Faturação integrada",
    "集成计费"
  ],
  "Gestão Multi-Site": [
    "Multi-site management",
    "Gestión multisitio",
    "Gestão multi-site",
    "多站点管理"
  ],
  "Controle de Acesso (RBAC)": [
    "Access control (RBAC)",
    "Control de acceso (RBAC)",
    "Controlo de acesso (RBAC)",
    "访问控制 (RBAC)"
  ],
  "White Label": [
    "White label",
    "Marca blanca",
    "Marca branca",
    "白标"
  ],
  "API Pública/REST": [
    "Public/REST API",
    "API pública/REST",
    "API pública/REST",
    "公共/REST API"
  ],
  "Integrações Nativas": [
    "Native integrations",
    "Integraciones nativas",
    "Integrações nativas",
    "原生集成"
  ],
  "Modelo de Preço": [
    "Pricing model",
    "Modelo de precios",
    "Modelo de preços",
    "定价模式"
  ]
};

export const TECHNICAL_COPY = {
  en: { catalog: 'Products in the company catalog', note: 'Selected products with current reviewed descriptions.', specsNote: 'Recorded specifications; values and units are preserved. Not an independent certification.', yes: 'Yes', no: 'No' },
  es: { catalog: 'Productos del catálogo de la empresa', note: 'Productos seleccionados con descripciones revisadas vigentes.', specsNote: 'Especificaciones registradas; se conservan valores y unidades. No constituyen una certificación independiente.', yes: 'Sí', no: 'No' },
  'pt-PT': { catalog: 'Produtos do catálogo da empresa', note: 'Produtos selecionados com descrições revistas atuais.', specsNote: 'Especificações registadas; valores e unidades preservados. Não constituem certificação independente.', yes: 'Sim', no: 'Não' },
  'zh-CN': { catalog: '企业目录中的产品', note: '仅展示具有有效已审核描述的部分产品。', specsNote: '已记录的技术规格，保留原始数值和单位，不代表独立认证。', yes: '是', no: '否' },
};

function plain(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max && !/[<>]/.test(value);
}
type Spec = { key: string; label: string; type: string; unit: string | null; value: string | boolean };
export function readTechnicalSpecs(input: unknown): Spec[] {
  if (!Array.isArray(input)) return [];
  const result: Spec[] = [];
  const seen = new Set<string>();
  for (const item of input.slice(0, 60)) {
    if (!item || typeof item !== 'object') continue;
    const { key, label, type, unit, value } = item;
    if (!plain(key, 100) || !/^[a-z0-9_]+$/.test(key) || key === 'price' || seen.has(key) ||
        !plain(label, 200) || !Object.prototype.hasOwnProperty.call(TECHNICAL_LABELS, label) ||
        !(unit === null || plain(unit, 50)) || (typeof unit === 'string' && /BRL|USD|EUR|R\$|\$/i.test(unit))) continue;
    const valid = type === 'boolean' ? typeof value === 'boolean' :
      type === 'decimal' || type === 'integer' ? plain(value, 100) && /^-?\d+(?:\.\d+)?$/.test(value) :
      type === 'string' || type === 'enum' ? plain(value, 500) : false;
    if (!valid) continue;
    seen.add(key);
    result.push({ key, label, type, unit, value });
  }
  return result;
}

export function technicalLabel(locale: InternationalLocale, label: string): string {
  return TECHNICAL_LABELS[label]?.[LOCALES.indexOf(locale)] || label;
}
export function technicalValue(locale: InternationalLocale, spec: Spec): string {
  const value = typeof spec.value === 'boolean' ? TECHNICAL_COPY[locale][spec.value ? 'yes' : 'no'] : spec.value;
  return spec.unit ? value + ' ' + spec.unit : value;
}
export function technicalSectionTitle(locale: InternationalLocale): string {
  return PRODUCT_LABELS[locale].specifications;
}

type CatalogProduct = { id: number; name: string; description: string };
export function readCatalogProducts(input: unknown): CatalogProduct[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<number>();
  const products: CatalogProduct[] = [];
  for (const item of input.slice(0, 12)) {
    if (!item || typeof item !== 'object') continue;
    const { id, name, description } = item;
    if (!Number.isSafeInteger(id) || id <= 0 || seen.has(id) || !plain(name, 4000) || !plain(description, 4000)) continue;
    seen.add(id);
    products.push({ id, name, description });
  }
  return products;
}
