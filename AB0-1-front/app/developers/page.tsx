import type { Metadata } from 'next';
import Link from 'next/link';
import { absoluteUrl } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Desenvolvedores | Avalia Solar',
  description: 'Recursos de integração e descoberta pública do Avalia Solar.',
  alternates: { canonical: absoluteUrl('/developers') },
};

export default function DevelopersPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">Desenvolvedores</h1>
      <p className="mt-3 text-muted-foreground">Integre dados públicos de energia solar em clientes compatíveis, respeitando autorização, limites de uso e privacidade.</p>
      <section className="mt-8 rounded-xl border p-5">
        <h2 className="text-lg font-semibold">Model Context Protocol (MCP)</h2>
        <p className="mt-2 text-sm text-muted-foreground">Conecte o Claude, o ChatGPT e outros agentes ao diretório público de empresas de energia solar. Acesso de leitura, gratuito, com login OAuth.</p>
        <Link className="mt-4 inline-block font-medium underline underline-offset-4" href="/mcp">Ver documentação MCP</Link>
      </section>
      <p className="mt-6 text-sm"><Link className="underline" href="/contact">Contato institucional</Link> · <Link className="underline" href="/privacy">Privacidade</Link></p>
    </main>
  );
}
