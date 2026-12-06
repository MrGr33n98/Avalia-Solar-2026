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
    '> Diretório independente e plataforma de comparação de empresas de energia solar no Brasil.',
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
  ].join('\n');
}
