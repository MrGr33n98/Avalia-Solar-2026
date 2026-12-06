// Conteúdo da documentação pública do MCP (/mcp e /developers/mcp/tools).
// Os parâmetros espelham Mcp::PublicToolRegistry (AB0-1-back); a lista de
// ferramentas vem de public/mcp-tools.json, verificado por
// scripts/check-mcp-discovery.mjs. Ao mudar um schema no backend, atualize aqui.
import catalog from '../../public/mcp-tools.json';

export const MCP_DOCS_UPDATED_AT = '2026-12-04';
export const MCP_ENDPOINT = catalog.endpoint;
export const MCP_SCOPE = catalog.scope;
export const MCP_API_ORIGIN = new URL(MCP_ENDPOINT).origin;

export type McpToolParam = {
  name: string;
  type: string;
  required?: boolean;
  description: string;
};

export type McpToolDoc = {
  name: string;
  title: string;
  description: string;
  rule?: string;
  params: McpToolParam[];
  examplePrompt: string;
};

const PARAMS: Record<string, { rule?: string; params: McpToolParam[]; examplePrompt: string }> = {
  list_integrators: {
    rule: 'Informe ao menos um filtro: query, category_slug, headquarters_city ou state.',
    params: [
      { name: 'query', type: 'string (1–120)', description: 'Busca por nome da empresa.' },
      { name: 'category_slug', type: 'string (1–120)', description: 'Slug da categoria (veja list_solar_categories).' },
      { name: 'headquarters_city', type: 'string (1–120)', description: 'Cidade da sede. Não indica área de atendimento.' },
      { name: 'state', type: 'string (UF, 2 letras)', description: 'Estado da sede, por exemplo SC ou SP.' },
      { name: 'verified', type: 'boolean', description: 'Somente empresas verificadas pela plataforma.' },
      { name: 'sort', type: 'relevance | rating | review_count', description: 'Ordenação dos resultados.' },
      { name: 'limit', type: 'integer (1–20)', description: 'Itens por página.' },
      { name: 'cursor', type: 'string', description: 'Valor de next_cursor da página anterior.' },
    ],
    examplePrompt: 'Liste integradores solares verificados com sede em Santa Catarina, ordenados por nota.',
  },
  show_integrator_profile: {
    rule: 'Informe company_id ou slug (um dos dois).',
    params: [
      { name: 'company_id', type: 'integer', description: 'ID público da empresa.' },
      { name: 'slug', type: 'string', description: 'Slug do perfil, como aparece na URL do site.' },
    ],
    examplePrompt: 'Mostre o perfil público da empresa com slug "exemplo-solar".',
  },
  list_solar_categories: {
    params: [
      { name: 'parent_id', type: 'integer', description: 'Lista as subcategorias de uma categoria.' },
      { name: 'vertical', type: 'string', description: 'Filtra por vertical (por exemplo, armazenamento).' },
      { name: 'limit', type: 'integer (1–20)', description: 'Itens por página.' },
      { name: 'cursor', type: 'string', description: 'Valor de next_cursor da página anterior.' },
    ],
    examplePrompt: 'Quais categorias de empresas de energia solar existem na Avalia Solar?',
  },
  get_integrator_reputation: {
    rule: 'Informe company_id ou slug (um dos dois).',
    params: [
      { name: 'company_id', type: 'integer', description: 'ID público da empresa.' },
      { name: 'slug', type: 'string', description: 'Slug do perfil.' },
    ],
    examplePrompt: 'Qual é a reputação da empresa "exemplo-solar"? Quantas avaliações aprovadas ela tem?',
  },
  compare_integrators: {
    rule: 'company_ids é obrigatório: de 2 a 3 empresas, por ID ou slug, sem repetição.',
    params: [
      { name: 'company_ids', type: 'array (2–3 IDs ou slugs)', required: true, description: 'Empresas a comparar.' },
      {
        name: 'criteria',
        type: 'reputation | categories | headquarters | declared_coverage | services',
        description: 'Critérios da comparação. Sem o campo, usa os critérios padrão.',
      },
    ],
    examplePrompt: 'Compare as empresas "exemplo-solar" e "outra-energia" em reputação e cobertura declarada.',
  },
};

export const MCP_TOOLS: McpToolDoc[] = catalog.tools.map((tool) => {
  const extra = PARAMS[tool.name];
  if (!extra) throw new Error(`Documentação ausente para a ferramenta MCP ${tool.name}`);
  return { ...tool, ...extra };
});

export type McpClientGuide = {
  id: string;
  name: string;
  steps: string[];
  code?: { label: string; value: string };
  note?: string;
};

export const MCP_CLIENTS: McpClientGuide[] = [
  {
    id: 'claude',
    name: 'Claude (web e Desktop)',
    steps: [
      'Abra Configurações → Conectores e clique em “Adicionar conector personalizado”.',
      `Cole a URL ${MCP_ENDPOINT}. Não é preciso informar Client ID nem secret: o Claude se registra sozinho.`,
      'Clique em Conectar, entre com sua conta Avalia Solar e autorize o acesso de leitura.',
      'Numa conversa, ative o conector no menu de ferramentas e faça uma pergunta.',
    ],
    note: 'Em planos Team e Enterprise, um administrador pode precisar adicionar o conector para a organização.',
  },
  {
    id: 'claude-code',
    name: 'Claude Code',
    steps: [
      'Adicione o servidor no terminal com o comando abaixo.',
      'Dentro do Claude Code, rode /mcp, escolha avalia-solar e selecione Authenticate.',
      'O navegador abre a tela de login. Depois de autorizar, volte ao terminal.',
    ],
    code: {
      label: 'Terminal',
      value: `claude mcp add --transport http avalia-solar ${MCP_ENDPOINT}`,
    },
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    steps: [
      'Ative o modo desenvolvedor em Configurações → Apps e conectores → Avançado.',
      `Crie um conector com a URL ${MCP_ENDPOINT} e autenticação OAuth.`,
      'Entre com sua conta Avalia Solar e autorize o acesso de leitura.',
    ],
    note: 'A disponibilidade do modo desenvolvedor depende do seu plano no ChatGPT.',
  },
  {
    id: 'outros',
    name: 'Outros clientes MCP',
    steps: [
      'Use o transporte Streamable HTTP com a URL do servidor.',
      'O cliente precisa suportar OAuth 2.1 com PKCE e registro dinâmico de cliente (RFC 7591).',
      'A URL de retorno deve ser HTTPS ou HTTP em loopback (127.0.0.1, localhost ou ::1). Esquemas próprios, como app://, não são aceitos.',
    ],
    code: {
      label: 'Exemplo: VS Code (.vscode/mcp.json)',
      value: JSON.stringify({ servers: { 'avalia-solar': { type: 'http', url: MCP_ENDPOINT } } }, null, 2),
    },
  },
];

export const MCP_EXAMPLE_PROMPTS = [
  'Quais integradores solares têm sede em Florianópolis e boas avaliações?',
  'Liste as categorias de empresas de armazenamento de energia.',
  'Compare a reputação de três empresas de energia solar de Curitiba.',
  'Essa empresa tem avaliações respondidas? Mostre a distribuição das notas.',
];

export const MCP_RATE_LIMITS = [
  { dimension: 'Por usuário', limit: '30 chamadas por minuto' },
  { dimension: 'Por cliente OAuth', limit: '60 chamadas por minuto' },
  { dimension: 'Por endereço IP', limit: '120 chamadas por minuto' },
  { dimension: 'Registro de clientes', limit: '10 registros por IP por hora' },
];

export const MCP_SOURCE_TYPES = [
  { value: 'company_declared', label: 'Declarado pela empresa, sem checagem da plataforma.' },
  { value: 'platform_verified', label: 'Verificado pela Avalia Solar. Não equivale a certificação técnica.' },
  { value: 'review_aggregate', label: 'Agregado de avaliações aprovadas pela moderação.' },
  { value: 'platform_derived', label: 'Calculado pela plataforma a partir de outros dados.' },
  { value: 'unknown', label: 'Origem não identificada.' },
];

export const MCP_RESPONSE_EXAMPLE = JSON.stringify(
  {
    schema_version: '1.0.0',
    data_as_of: '2026-12-04T12:00:00Z',
    source_type: 'review_aggregate',
    data: {
      company: { company_id: 123, name: 'Exemplo Solar', slug: 'exemplo-solar', verification_state: 'platform_verified' },
      total_approved: 42,
      average_rating: 4.7,
      rating_distribution: { '5': 33, '4': 7, '3': 1, '2': 1, '1': 0 },
      verified_total: 30,
      replied_total: 38,
      sample_size: 42,
    },
    limitations: ['Somente avaliações aprovadas pela moderação.'],
  },
  null,
  2,
);

export const MCP_FAQ = [
  {
    question: 'O MCP da Avalia Solar é gratuito?',
    answer:
      'Sim. Basta uma conta Avalia Solar gratuita para autorizar o acesso. Os limites de uso por minuto valem para todos.',
  },
  {
    question: 'Preciso de Client ID ou chave de API?',
    answer:
      'Não. Clientes compatíveis se registram sozinhos pelo registro dinâmico (RFC 7591). Você só entra com sua conta e autoriza o acesso.',
  },
  {
    question: 'O agente pode alterar dados ou agir em meu nome?',
    answer:
      'Não. Todas as ferramentas são somente leitura e retornam informações que já estão públicas no site. O escopo concedido é mcp:public:read.',
  },
  {
    question: 'Quais dados pessoais o agente recebe?',
    answer:
      'Nenhum dado de leads, CRM, compradores ou administração. O login serve só para autorizar o cliente e aplicar os limites de uso.',
  },
  {
    question: 'A cidade da sede indica onde a empresa atende?',
    answer:
      'Não. A sede é só o endereço da empresa. A área de atendimento aparece como cobertura declarada pela própria empresa.',
  },
  {
    question: 'Como revogo o acesso?',
    answer:
      'Remova ou desconecte o conector no seu cliente (Claude, ChatGPT ou outro). Para revogar todas as autorizações da sua conta, fale com o suporte pela página de contato.',
  },
];
