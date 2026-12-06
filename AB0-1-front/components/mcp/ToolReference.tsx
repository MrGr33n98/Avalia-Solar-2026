import type { McpToolDoc } from '@/lib/mcp/public-docs';

export default function ToolReference({ tool }: { tool: McpToolDoc }) {
  return (
    <article id={`tool-${tool.name}`} className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-lg font-black text-slate-950">{tool.title}</h3>
        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">Somente leitura</span>
      </div>
      <code className="mt-1 block break-all font-mono text-sm text-blue-700">{tool.name}</code>
      <p className="mt-3 text-sm leading-6 text-slate-700">{tool.description}</p>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[32rem] text-left text-sm">
          <caption className="sr-only">Parâmetros de {tool.name}</caption>
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <th scope="col" className="py-2 pr-4 font-bold">Parâmetro</th>
              <th scope="col" className="py-2 pr-4 font-bold">Tipo</th>
              <th scope="col" className="py-2 font-bold">Descrição</th>
            </tr>
          </thead>
          <tbody>
            {tool.params.map((param) => (
              <tr key={param.name} className="border-b border-slate-100 align-top last:border-0">
                <td className="py-2 pr-4 font-mono text-xs font-semibold text-slate-900">
                  {param.name}
                  {param.required ? <span className="ml-1 text-rose-600" title="Obrigatório">*</span> : null}
                </td>
                <td className="py-2 pr-4 font-mono text-xs text-slate-600">{param.type}</td>
                <td className="py-2 text-slate-700">{param.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {tool.rule ? <p className="mt-3 text-xs font-semibold text-slate-600">{tool.rule}</p> : null}

      <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3">
        <p className="text-xs font-bold uppercase tracking-wide text-blue-700">Experimente perguntar</p>
        <p className="mt-1 text-sm text-slate-800">“{tool.examplePrompt}”</p>
      </div>
    </article>
  );
}
