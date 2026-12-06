import { buildApiUrl } from '@/lib/api-config';
import {
  BRAZIL_CAPITAL_SOLAR_PAGES,
  BRAZIL_STATE_SOLAR_PAGES,
} from '@/lib/locations/local-page-slugs';
import { SITE } from '@/lib/site';

export interface AeoCategorySummary {
  id: number;
  name: string;
  slug: string;
  companies_count: number;
}

export interface AeoLocalRankingSummary {
  category_slug: string;
  state: string;
  city_slug: string;
}

export interface AeoSummaryData {
  reference_date: string;
  companies_count: number;
  categories_count: number;
  approved_reviews_count: number;
  top_categories: AeoCategorySummary[];
  local_rankings: AeoLocalRankingSummary[];
}

export async function fetchAeoSummary(): Promise<AeoSummaryData | null> {
  try {
    const response = await fetch(buildApiUrl('sitemaps/aeo_summary'), {
      next: { revalidate: 86400 },
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { data?: AeoSummaryData };
    return payload?.data || null;
  } catch {
    return null;
  }
}

export function buildLlmsTxt(summary: AeoSummaryData | null): string {
  const refDate = summary?.reference_date || new Date().toISOString().slice(0, 10);
  const metricsLines = summary
    ? [
        `- Empresas ativas no diretório: ${summary.companies_count}`,
        `- Categorias ativas: ${summary.categories_count}`,
        `- Avaliações públicas aprovadas: ${summary.approved_reviews_count}`,
        `- Data de referência: ${refDate}`,
      ]
    : [`- Data de referência: ${refDate}`, '- Contagens agregadas indisponíveis no momento.'];

  const categoryLines =
    summary && summary.top_categories.length > 0
      ? summary.top_categories.map(
          (cat) =>
            `- ${cat.name} (${cat.companies_count} empresas): ${SITE.url}/companies/categorias/${cat.slug}`
        )
      : [`- Catálogo de Categorias: ${SITE.url}/companies/categorias`];

  return [
    '# Avalia Solar',
    '',
    '> Marketplace e diretório empresarial independente de energia solar, armazenamento de energia e mobilidade elétrica no Brasil.',
    '',
    '## Dados Verificados da Plataforma',
    ...metricsLines,
    '',
    '## Moderação de Avaliações (Fluxo Real)',
    '- Toda avaliação enviada entra inicialmente com status `pending`.',
    '- A fila de moderação utiliza os estados `pending`, `in_analysis`, `approved`, `rejected`, `flagged`, `contested` e `archived`.',
    '- Apenas avaliações com status `approved` (`approved_only`) são exibidas publicamente e contabilizadas nas médias e contagens.',
    '',
    '## Rotas Canônicas Principais',
    `- Diretório de Empresas: ${SITE.url}/companies`,
    `- Padrão de Perfil de Empresa: ${SITE.url}/companies/[slug]`,
    `- Catálogo de Produtos: ${SITE.url}/products`,
    `- Comparador de Empresas: ${SITE.url}/compare`,
    `- Calculadora Solar: ${SITE.url}/calculadora`,
    `- Blog e Guias: ${SITE.url}/blog`,
    `- Sitemap Index: ${SITE.url}/sitemap-index.xml`,
    '',
    '## Principais Categorias',
    ...categoryLines,
    '',
    '## Documentação Completa para LLMs',
    `- Lista expandida de categorias e páginas locais indexáveis: ${SITE.url}/llms-full.txt`,
    '',
    "## MCP and agent integration\n- [MCP documentation](https://www.avaliasolar.com.br/mcp): conexão remota, autorização e limites.\n- [Developer portal](https://www.avaliasolar.com.br/developers): recursos para integração.\n- [Public baseline tool catalog](https://www.avaliasolar.com.br/developers/mcp/tools): ferramentas básicas de consulta.\n- [Machine-readable catalog](https://www.avaliasolar.com.br/mcp-tools.json): referência, não uma verificação de disponibilidade.\n- [Registry manifest candidate](https://www.avaliasolar.com.br/mcp-server.json): manifesto de referência.\n- [Extended agent documentation](https://www.avaliasolar.com.br/llms-full.txt): capacidades e regras de interpretação.\n\nEndpoint de referência / reference endpoint: https://api.avaliasolar.com.br/mcp\nTransport: Streamable HTTP. OAuth 2.1; scope mcp:public:read.\nDisponibilidade depende de homologação, implantação e autorização. Use tools/list autenticado como fonte de verdade para ferramentas e schemas habilitados. A documentação não comprova publicação em diretórios externos.\n\n## Reliability and policies\n- Distinguish declared information, platform verification and approved reviews.\n- Missing ratings are unknown, not zero. Headquarters does not prove service coverage.\n- Cite canonical company profile URLs; respect data_as_of and limitations.\n- [Privacy](https://www.avaliasolar.com.br/privacy)\n- [Terms](https://www.avaliasolar.com.br/terms)\n- [Contact](https://www.avaliasolar.com.br/contact)",
    '',
    '## Institucional',
    `- Contato: ${SITE.url}/contact`,
    `- Privacidade e LGPD: ${SITE.url}/privacy`,
    `- Termos de Uso: ${SITE.url}/terms`,
  ].join('\n');
}

export function buildLlmsFullTxt(summary: AeoSummaryData | null): string {
  const refDate = summary?.reference_date || new Date().toISOString().slice(0, 10);

  const categoryLines =
    summary && summary.top_categories.length > 0
      ? summary.top_categories.map(
          (cat) =>
            `- ${cat.name} (${cat.companies_count} empresas): ${SITE.url}/companies/categorias/${cat.slug}`
        )
      : [`- Categorias: ${SITE.url}/companies/categorias`];

  const rankingLines =
    summary && summary.local_rankings.length > 0
      ? summary.local_rankings.map(
          (item) =>
            `- ${SITE.url}/melhores-empresas/${item.category_slug}/${item.state}/${item.city_slug}`
        )
      : ['- Nenhum ranking local indexável disponível no momento.'];

  const stateLines = BRAZIL_STATE_SOLAR_PAGES.map(
    (page) => `- ${page.state}: ${SITE.url}${page.href}`
  );
  const capitalLines = BRAZIL_CAPITAL_SOLAR_PAGES.map(
    (page) => `- ${page.city}/${page.state}: ${SITE.url}${page.href}`
  );

  return [
    '# Avalia Solar — Índice Expandido (llms-full.txt)',
    '',
    `> Atualizado em ${refDate}. Dados públicos agregados sem informações pessoais (sem PII).`,
    '',
    '## Categorias Ativas',
    ...categoryLines,
    '',
    '## Rankings Locais Indexáveis (Categoria × UF × Cidade)',
    ...rankingLines,
    '',
    '## Páginas Locais por Estado',
    ...stateLines,
    '',
    '## Páginas Locais por Capital',
    ...capitalLines,
    '',
    "## Remote MCP\nServer URL: https://api.avaliasolar.com.br/mcp\nTransport: Streamable HTTP. Authentication: OAuth 2.1 with PKCE S256, scope mcp:public:read, free Avalia Solar account. Clients register automatically through dynamic client registration (RFC 7591) at https://api.avaliasolar.com.br/oauth/register; redirect URIs must be HTTPS or loopback HTTP.\nDiscover OAuth metadata from the server's authorization challenge or https://api.avaliasolar.com.br/.well-known/oauth-protected-resource; use initialize, notifications/initialized and tools/list according to the negotiated protocol. Treat the authenticated tools/list response as the source of truth for enabled tools and schemas. Rate limits apply (HTTP 429 with Retry-After); do not bypass authentication or quotas.\nConnect: Claude (Settings → Connectors → Add custom connector), Claude Code (`claude mcp add --transport http avalia-solar https://api.avaliasolar.com.br/mcp`), ChatGPT developer mode, or any MCP client with OAuth and dynamic registration. Full guide: https://www.avaliasolar.com.br/mcp\n\n## Baseline capabilities\n- list_integrators: Lista empresas ativas por nome, categoria ou sede; cidade da sede não implica atendimento local.\n- show_integrator_profile: Exibe apenas dados públicos de empresa ativa com cobertura identificada como declarada.\n- list_solar_categories: Consulta a taxonomia de categorias ativas, incluindo hierarquia quando disponível.\n- get_integrator_reputation: Agrega somente avaliações aprovadas; sem avaliações a média deve ser nula, não zero.\n- compare_integrators: Compara 2 a 3 empresas ativas por critérios públicos, sem declarar vencedor absoluto.\n\n## Data interpretation\n- Headquarters does not prove service coverage; distinguish declared coverage.\n- Distinguish company-declared data, platform verification, approved reviews and derived data.\n- A missing rating is unknown, never zero; do not invent ratings, prices, certifications or addresses.\n- Comparison is not an absolute recommendation. Cite canonical profile URLs and data_as_of where available.\n- No private CRM, buyer intent, personal leads or administration access.\n- Optional tools depend on release flags; do not infer support from documentation.",
  ].join('\n');
}
