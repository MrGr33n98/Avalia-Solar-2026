import type { Metadata } from 'next';
import Link from 'next/link';

import ToolReference from '@/components/mcp/ToolReference';
import { MCP_ENDPOINT, MCP_TOOLS } from '@/lib/mcp/public-docs';
import { absoluteUrl } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Ferramentas MCP | Avalia Solar',
  description: 'Referência das ferramentas públicas de consulta do servidor MCP da Avalia Solar: parâmetros e exemplos.',
  alternates: { canonical: absoluteUrl('/developers/mcp/tools') },
};

export default function McpToolsPage() {
  return (
    <div className="bg-slate-50">
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <Link className="text-sm font-medium text-slate-500 hover:text-blue-700" href="/mcp">← Documentação MCP</Link>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">Ferramentas públicas MCP</h1>
        <p className="mt-3 text-base leading-7 text-slate-600">
          {MCP_TOOLS.length} ferramentas de leitura do servidor <code className="break-all font-mono text-sm">{MCP_ENDPOINT}</code>.
          O resultado autenticado de tools/list é a fonte oficial dos schemas em vigor. Para conectar seu cliente, veja a{' '}
          <Link className="font-semibold text-blue-700 underline underline-offset-4" href="/mcp#conectar">documentação</Link>.
        </p>
        <a className="mt-3 inline-block text-sm font-semibold text-blue-700 underline underline-offset-4" href="/mcp-tools.json">Catálogo em JSON</a>
        <div className="mt-8 grid gap-5">
          {MCP_TOOLS.map((tool) => (
            <ToolReference key={tool.name} tool={tool} />
          ))}
        </div>
        <p className="mt-8 text-sm text-slate-600">
          Não são disponibilizados dados privados de leads, CRM, administração ou informações pessoais. Verificação da plataforma
          não equivale a certificação técnica.
        </p>
      </main>
    </div>
  );
}
