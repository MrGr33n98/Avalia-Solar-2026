import type { Metadata } from 'next';
import Link from 'next/link';
import { absoluteUrl } from '@/lib/site';
import catalog from '../../../../public/mcp-tools.json';

export const metadata: Metadata = {
  title: 'Ferramentas MCP | Avalia Solar',
  description: 'Catálogo de referência das ferramentas públicas de consulta do Avalia Solar.',
  alternates: { canonical: absoluteUrl('/developers/mcp/tools') },
};

export default function McpToolsPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link className="text-sm underline underline-offset-4" href="/mcp">Documentação MCP</Link>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Ferramentas públicas MCP</h1>
      <p className="mt-3 text-sm text-muted-foreground">Catálogo de referência das cinco ferramentas básicas de leitura. O resultado autenticado de tools/list define as ferramentas habilitadas e seus schemas atuais. Recursos opcionais dependem de flags.</p>
      <a className="mt-4 inline-block text-sm underline underline-offset-4" href="/mcp-tools.json">Consultar catálogo JSON</a>
      <div className="mt-6 divide-y rounded-xl border">
        {catalog.tools.map((tool) => (
          <article key={tool.name} className="p-4">
            <h2 className="text-base font-semibold">{tool.title}</h2>
            <code className="mt-1 block break-all text-xs text-muted-foreground">{tool.name}</code>
            <p className="mt-2 text-sm">{tool.description}</p>
          </article>
        ))}
      </div>
      <p className="mt-6 text-sm text-muted-foreground">Não são disponibilizados dados privados de leads, CRM, administração ou informações pessoais. Verificação da plataforma não equivale a certificação técnica.</p>
    </main>
  );
}
