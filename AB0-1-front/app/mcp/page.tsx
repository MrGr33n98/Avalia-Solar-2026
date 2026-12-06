import type { Metadata } from 'next';
import Link from 'next/link';

import CopyButton from '@/components/mcp/CopyButton';
import ToolReference from '@/components/mcp/ToolReference';
import PageViewTracker from '@/components/PageViewTracker';
import { BreadcrumbSchema } from '@/components/seo/BreadcrumbSchema';
import FAQSection from '@/components/seo/FAQSection';
import {
  MCP_API_ORIGIN,
  MCP_CLIENTS,
  MCP_DOCS_UPDATED_AT,
  MCP_ENDPOINT,
  MCP_EXAMPLE_PROMPTS,
  MCP_FAQ,
  MCP_RATE_LIMITS,
  MCP_RESPONSE_EXAMPLE,
  MCP_SCOPE,
  MCP_SOURCE_TYPES,
  MCP_TOOLS,
} from '@/lib/mcp/public-docs';
import { SITE, absoluteUrl } from '@/lib/site';

const TITLE = 'Avalia Solar MCP: conecte o Claude, o ChatGPT e outros agentes de IA';
const DESCRIPTION =
  'Documentação do servidor MCP público da Avalia Solar: como conectar, ferramentas de consulta de empresas de energia solar, autenticação OAuth, limites de uso e privacidade.';

export const metadata: Metadata = {
  title: 'Avalia Solar MCP | Integração com agentes de IA',
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl('/mcp') },
  openGraph: { title: TITLE, description: DESCRIPTION, url: absoluteUrl('/mcp'), images: [SITE.ogImagePath] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: [SITE.ogImagePath] },
};

const TOC = [
  { id: 'inicio-rapido', label: 'Início rápido' },
  { id: 'conectar', label: 'Conectar seu cliente' },
  { id: 'ferramentas', label: 'Ferramentas' },
  { id: 'respostas', label: 'Formato das respostas' },
  { id: 'autenticacao', label: 'Autenticação' },
  { id: 'limites', label: 'Limites de uso' },
  { id: 'dados', label: 'Dados e privacidade' },
  { id: 'problemas', label: 'Solução de problemas' },
  { id: 'faq', label: 'Perguntas frequentes' },
  { id: 'recursos', label: 'Recursos' },
];

const OAUTH_ROWS = [
  { label: 'Metadata do recurso', value: `${MCP_API_ORIGIN}/.well-known/oauth-protected-resource` },
  { label: 'Metadata do servidor de autorização', value: `${MCP_API_ORIGIN}/.well-known/oauth-authorization-server` },
  { label: 'Registro dinâmico de cliente', value: `${MCP_API_ORIGIN}/oauth/register` },
  { label: 'Autorização', value: `${MCP_API_ORIGIN}/oauth/authorize` },
  { label: 'Token', value: `${MCP_API_ORIGIN}/oauth/token` },
  { label: 'Revogação', value: `${MCP_API_ORIGIN}/oauth/revoke` },
];

const TROUBLESHOOTING = [
  {
    symptom: '401 ou “autenticação necessária”',
    fix: 'O token expirou ou foi revogado. Desconecte e conecte o conector de novo, ou rode /mcp → Authenticate no Claude Code.',
  },
  {
    symptom: '429 Too Many Requests',
    fix: 'O limite por minuto foi atingido. Aguarde o tempo indicado no cabeçalho Retry-After e tente de novo.',
  },
  {
    symptom: 'Erro de redirect_uri no registro',
    fix: 'A URL de retorno precisa ser HTTPS ou HTTP em loopback. Esquemas próprios (app://, cursor://) não são aceitos.',
  },
  {
    symptom: 'Ferramenta não aparece na lista',
    fix: 'O servidor expõe somente as ferramentas públicas de leitura. Dados de CRM, leads e administração não estão disponíveis por MCP público.',
  },
  {
    symptom: 'Empresa não encontrada',
    fix: 'Só empresas ativas aparecem. Confira o slug na URL do perfil em avaliasolar.com.br/companies.',
  },
];

const RESOURCES = [
  { href: '/developers/mcp/tools', label: 'Catálogo de ferramentas', description: 'Referência rápida das ferramentas públicas.' },
  { href: '/mcp-tools.json', label: 'mcp-tools.json', description: 'Catálogo de referência em JSON.' },
  { href: '/mcp-server.json', label: 'mcp-server.json', description: 'Manifesto no formato do MCP Registry.' },
  { href: '/llms.txt', label: 'llms.txt', description: 'Índice do site para agentes de IA.' },
  { href: '/privacy', label: 'Política de privacidade', description: 'Como tratamos os dados da sua conta.' },
  { href: '/terms', label: 'Termos de uso', description: 'Regras de uso da plataforma e da integração.' },
  { href: '/contact', label: 'Suporte', description: 'Fale com a equipe sobre a integração.' },
];

function SectionHeading({ id, eyebrow, title, intro }: { id: string; eyebrow: string; title: string; intro?: string }) {
  return (
    <div>
      <p className="text-xs font-black uppercase tracking-[0.2em] text-blue-700">{eyebrow}</p>
      <h2 id={id} className="mt-2 scroll-mt-24 text-2xl font-black tracking-tight text-slate-950 md:text-3xl">
        {title}
      </h2>
      {intro ? <p className="mt-3 max-w-3xl text-base leading-7 text-slate-600">{intro}</p> : null}
    </div>
  );
}

function CodeBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2">
        <span className="text-xs font-semibold text-slate-400">{label}</span>
        <CopyButton value={value} className="border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white" />
      </div>
      <pre className="overflow-x-auto px-4 py-3 text-sm leading-6 text-slate-100">
        <code>{value}</code>
      </pre>
    </div>
  );
}

export default function McpPage() {
  const pageUrl = absoluteUrl('/mcp');
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    '@id': `${pageUrl}#article`,
    headline: TITLE,
    description: DESCRIPTION,
    url: pageUrl,
    inLanguage: 'pt-BR',
    dateModified: MCP_DOCS_UPDATED_AT,
    publisher: { '@type': 'Organization', name: SITE.name, url: SITE.url },
    about: { '@type': 'SoftwareApplication', name: 'Avalia Solar MCP', applicationCategory: 'DeveloperApplication', url: MCP_ENDPOINT },
  };

  return (
    <div className="bg-slate-50">
      <BreadcrumbSchema
        items={[
          { name: 'Home', item: '/' },
          { name: 'Desenvolvedores', item: '/developers' },
          { name: 'MCP', item: '/mcp' },
        ]}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageViewTracker type="other" title="Avalia Solar MCP - Avalia Solar" />

      <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <nav aria-label="Trilha" className="text-sm font-medium text-slate-500">
          <Link href="/developers" className="hover:text-blue-700">Desenvolvedores</Link>
          <span className="mx-2" aria-hidden>/</span>
          <span className="text-slate-700">Model Context Protocol</span>
        </nav>

        <section className="mt-4 rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm md:p-10">
          <h1 className="max-w-4xl text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">Avalia Solar MCP</h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-slate-600">
            Pergunte ao Claude, ao ChatGPT ou a outro agente de IA sobre empresas de energia solar no Brasil. O servidor MCP da
            Avalia Solar dá acesso de leitura ao diretório público: busca de integradores, perfis, categorias, reputação e
            comparações. A Avalia Solar é um marketplace independente, não um instalador.
          </p>

          <div className="mt-6 flex flex-col gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">URL do servidor</p>
              <code className="mt-1 block break-all font-mono text-base font-semibold text-slate-950">{MCP_ENDPOINT}</code>
            </div>
            <CopyButton value={MCP_ENDPOINT} label="Copiar URL" />
          </div>

          <ul className="mt-5 flex flex-wrap gap-2 text-sm font-semibold text-slate-700" aria-label="Características">
            {['Somente leitura', 'Gratuito', 'OAuth 2.1 + PKCE', 'Registro automático de cliente', 'Streamable HTTP'].map((item) => (
              <li key={item} className="rounded-full border border-slate-200 bg-white px-3 py-1">{item}</li>
            ))}
          </ul>
          <p className="mt-5 text-xs font-semibold text-slate-500">Atualizado em {MCP_DOCS_UPDATED_AT}</p>
        </section>

        <div className="mt-10 grid gap-10 lg:grid-cols-[13rem_minmax(0,1fr)]">
          <nav aria-label="Nesta página" className="hidden lg:block">
            <div className="sticky top-24">
              <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-500">Nesta página</p>
              <ul className="mt-3 space-y-1 text-sm">
                {TOC.map((item) => (
                  <li key={item.id}>
                    <a href={`#${item.id}`} className="block rounded-lg px-2 py-1.5 font-medium text-slate-600 hover:bg-white hover:text-blue-700">
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </nav>

          <div className="flex min-w-0 flex-col gap-14">
            <section aria-labelledby="inicio-rapido">
              <SectionHeading id="inicio-rapido" eyebrow="Em 1 minuto" title="Início rápido" />
              <ol className="mt-6 grid gap-4 md:grid-cols-3">
                {[
                  { title: 'Adicione o servidor', body: 'No seu cliente, crie um conector MCP personalizado com a URL do servidor.' },
                  { title: 'Entre e autorize', body: 'Faça login com sua conta Avalia Solar (gratuita) e autorize o acesso de leitura.' },
                  { title: 'Pergunte', body: 'Peça ao agente para buscar, consultar ou comparar empresas de energia solar.' },
                ].map((step, index) => (
                  <li key={step.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-sm font-black text-white">{index + 1}</span>
                    <p className="mt-3 font-black text-slate-950">{step.title}</p>
                    <p className="mt-1 text-sm leading-6 text-slate-600">{step.body}</p>
                  </li>
                ))}
              </ol>
              <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-sm font-black text-slate-950">Exemplos de perguntas</p>
                <ul className="mt-3 grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
                  {MCP_EXAMPLE_PROMPTS.map((prompt) => (
                    <li key={prompt} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">“{prompt}”</li>
                  ))}
                </ul>
              </div>
            </section>

            <section aria-labelledby="conectar">
              <SectionHeading
                id="conectar"
                eyebrow="Passo a passo"
                title="Conectar seu cliente"
                intro="Nenhum cliente precisa de Client ID ou chave de API: o registro é automático e o acesso é liberado depois do seu login."
              />
              <div className="mt-6 grid gap-5">
                {MCP_CLIENTS.map((client) => (
                  <article key={client.id} id={`cliente-${client.id}`} className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                    <h3 className="text-lg font-black text-slate-950">{client.name}</h3>
                    <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-slate-700">
                      {client.steps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                    {client.code ? <CodeBlock label={client.code.label} value={client.code.value} /> : null}
                    {client.note ? <p className="mt-3 text-xs font-semibold text-slate-500">{client.note}</p> : null}
                  </article>
                ))}
              </div>
            </section>

            <section aria-labelledby="ferramentas">
              <SectionHeading
                id="ferramentas"
                eyebrow="Referência"
                title="Ferramentas"
                intro={`${MCP_TOOLS.length} ferramentas de leitura, todas marcadas como readOnlyHint e idempotentes. O resultado autenticado de tools/list é a fonte oficial dos schemas em vigor.`}
              />
              <div className="mt-6 grid gap-5">
                {MCP_TOOLS.map((tool) => (
                  <ToolReference key={tool.name} tool={tool} />
                ))}
              </div>
            </section>

            <section aria-labelledby="respostas">
              <SectionHeading
                id="respostas"
                eyebrow="Contrato"
                title="Formato das respostas"
                intro="Toda ferramenta devolve o mesmo envelope, com a data dos dados, a origem e as limitações conhecidas. Os agentes devem citar a origem e não tratar dado declarado como verificado."
              />
              <CodeBlock label="Exemplo: get_integrator_reputation" value={MCP_RESPONSE_EXAMPLE} />
              <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                <table className="w-full min-w-[30rem] text-left text-sm">
                  <caption className="px-5 pt-4 text-left text-sm font-black text-slate-950">Valores de source_type</caption>
                  <tbody>
                    {MCP_SOURCE_TYPES.map((item) => (
                      <tr key={item.value} className="border-t border-slate-100 align-top">
                        <th scope="row" className="px-5 py-2.5 font-mono text-xs font-semibold text-slate-900">{item.value}</th>
                        <td className="px-5 py-2.5 text-slate-700">{item.label}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section aria-labelledby="autenticacao">
              <SectionHeading
                id="autenticacao"
                eyebrow="Segurança"
                title="Autenticação"
                intro={`OAuth 2.1 com authorization code e PKCE S256 obrigatório. Clientes registrados recebem somente o escopo ${MCP_SCOPE}, mesmo que peçam outro. Os tokens são opacos e válidos apenas para este servidor.`}
              />
              <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                <table className="w-full min-w-[34rem] text-left text-sm">
                  <caption className="sr-only">Endpoints OAuth</caption>
                  <tbody>
                    {OAUTH_ROWS.map((row) => (
                      <tr key={row.label} className="border-b border-slate-100 align-top last:border-0">
                        <th scope="row" className="px-5 py-3 font-semibold text-slate-900">{row.label}</th>
                        <td className="px-5 py-3 font-mono text-xs text-slate-700 break-all">{row.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="mt-4 space-y-2 text-sm leading-6 text-slate-700">
                <li>• Requisições sem token recebem 401 com o cabeçalho WWW-Authenticate apontando para o metadata do recurso.</li>
                <li>• URLs de retorno: HTTPS, ou HTTP somente em loopback (RFC 8252).</li>
                <li>• O servidor confere o cabeçalho Origin quando o cliente o envia.</li>
              </ul>
            </section>

            <section aria-labelledby="limites">
              <SectionHeading
                id="limites"
                eyebrow="Uso justo"
                title="Limites de uso"
                intro="Ao passar de um limite, o servidor responde 429 com o cabeçalho Retry-After. Também há um teto diário por cliente."
              />
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {MCP_RATE_LIMITS.map((item) => (
                  <li key={item.dimension} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{item.dimension}</p>
                    <p className="mt-1 text-lg font-black text-slate-950">{item.limit}</p>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="dados">
              <SectionHeading id="dados" eyebrow="Transparência" title="Dados e privacidade" />
              <div className="mt-6 grid gap-5 md:grid-cols-2">
                <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
                  <p className="font-black text-emerald-800">O que o agente recebe</p>
                  <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-700">
                    <li>• Dados públicos de empresas ativas, os mesmos do site.</li>
                    <li>• Agregados de avaliações aprovadas pela moderação.</li>
                    <li>• Categorias e cobertura declarada pelas empresas.</li>
                    <li>• Links canônicos dos perfis para citação.</li>
                  </ul>
                </div>
                <div className="rounded-2xl border border-rose-100 bg-white p-5 shadow-sm">
                  <p className="font-black text-rose-800">O que nunca é exposto</p>
                  <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-700">
                    <li>• Leads, CRM, intenção de compra ou dados de compradores.</li>
                    <li>• Dados pessoais de usuários e avaliadores.</li>
                    <li>• Funções administrativas ou de escrita.</li>
                    <li>• Dados privados das empresas cadastradas.</li>
                  </ul>
                </div>
              </div>
              <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="font-black text-slate-950">Como interpretar os dados</p>
                <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-700">
                  <li>• Sede não prova área de atendimento. Use a cobertura declarada.</li>
                  <li>• Sem avaliações, a nota é nula (desconhecida), nunca zero.</li>
                  <li>• Verificação da plataforma não equivale a certificação técnica.</li>
                  <li>• Comparações não declaram um vencedor absoluto.</li>
                </ul>
                <p className="mt-4 text-sm text-slate-600">
                  Detalhes na <Link href="/privacy" className="font-semibold text-blue-700 underline underline-offset-4">política de privacidade</Link> e na{' '}
                  <Link href="/metodologia" className="font-semibold text-blue-700 underline underline-offset-4">metodologia</Link>.
                </p>
              </div>
            </section>

            <section aria-labelledby="problemas">
              <SectionHeading id="problemas" eyebrow="Ajuda" title="Solução de problemas" />
              <dl className="mt-6 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-sm">
                {TROUBLESHOOTING.map((item) => (
                  <div key={item.symptom} className="grid gap-1 px-5 py-4 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-4">
                    <dt className="text-sm font-black text-slate-950">{item.symptom}</dt>
                    <dd className="text-sm leading-6 text-slate-700">{item.fix}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section id="faq" aria-label="Perguntas frequentes" className="scroll-mt-24">
              <FAQSection title="Perguntas frequentes" subtitle="" items={MCP_FAQ} />
            </section>

            <section aria-labelledby="recursos">
              <SectionHeading id="recursos" eyebrow="Links" title="Recursos" />
              <div className="mt-6 grid gap-3 md:grid-cols-2">
                {RESOURCES.map((item) => {
                  const isFile = item.href.endsWith('.json') || item.href.endsWith('.txt');
                  const className = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-200 hover:bg-blue-50';
                  const content = (
                    <>
                      <p className="font-black text-slate-950">{item.label}</p>
                      <p className="mt-1 text-sm leading-6 text-slate-600">{item.description}</p>
                    </>
                  );
                  return isFile ? (
                    <a key={item.href} href={item.href} className={className}>{content}</a>
                  ) : (
                    <Link key={item.href} href={item.href} className={className}>{content}</Link>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
