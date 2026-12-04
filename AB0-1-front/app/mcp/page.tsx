import type { Metadata } from 'next';
import Link from 'next/link';
import { absoluteUrl } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Avalia Solar MCP | Integração com agentes de IA',
  description: 'Documentação pública de descoberta, autenticação e ferramentas MCP de energia solar.',
  alternates: { canonical: absoluteUrl('/mcp') },
};

export default function McpPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <p className="text-sm font-medium text-muted-foreground">Desenvolvedores / Model Context Protocol</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Avalia Solar MCP</h1>
      <p className="mt-3 max-w-2xl text-base text-muted-foreground">
        Consulte empresas de energia solar, categorias e reputação pública em agentes compatíveis.
        O Avalia Solar é um marketplace independente, não um instalador.
      </p>
      <section className="mt-8 rounded-xl border p-5" aria-labelledby="connection">
        <h2 id="connection" className="text-lg font-semibold">Conexão remota</h2>
        <dl className="mt-3 space-y-3 text-sm">
          <div><dt className="font-medium">Endpoint de referência</dt><dd className="break-all font-mono">https://api.avaliasolar.com.br/mcp</dd></div>
          <div><dt className="font-medium">Transporte</dt><dd>Streamable HTTP</dd></div>
          <div><dt className="font-medium">Autenticação</dt><dd>OAuth 2.1 — mcp:public:read</dd></div>
        </dl>
        <p className="mt-4 text-sm text-muted-foreground">A disponibilidade depende de homologação, configuração e autorização do cliente. Esta documentação não confirma publicação em diretórios nem acesso anônimo.</p>
      </section>
      <section className="mt-8" aria-labelledby="resources">
        <h2 id="resources" className="text-lg font-semibold">Recursos para integração</h2>
        <ul className="mt-3 space-y-3 text-sm">
          <li><Link className="underline underline-offset-4" href="/developers/mcp/tools">Catálogo de ferramentas</Link></li>
          <li><Link className="underline underline-offset-4" href="/developers">Portal de desenvolvedores</Link></li>
          <li><a className="underline underline-offset-4" href="/mcp-server.json">Manifesto candidato do MCP Registry (JSON)</a></li>
          <li><a className="underline underline-offset-4" href="/llms.txt">Índice para agentes (llms.txt)</a></li>
          <li><Link className="underline underline-offset-4" href="/privacy">Privacidade</Link></li>
          <li><Link className="underline underline-offset-4" href="/terms">Termos de uso</Link></li>
        </ul>
      </section>
    </main>
  );
}
