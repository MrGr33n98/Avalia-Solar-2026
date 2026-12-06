import { Suspense } from 'react';
import LeadsWorkspace from '@/components/sales/leads/LeadsWorkspace';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Leads | Avalia Solar CRM',
  description: 'Leads e pipeline de oportunidades do CRM Avalia Solar.',
};

export default function Page() {
  return (
    <Suspense fallback={<LeadsWorkspaceSkeleton />}>
      <LeadsWorkspace />
    </Suspense>
  );
}

// Esqueleto com a forma da tabela: a tela não pula quando os dados chegam.
function LeadsWorkspaceSkeleton() {
  return (
    <div className="p-4 md:p-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Carregando leads</span>
      <div className="mb-4 h-8 w-48 animate-pulse rounded bg-slate-200" />
      <div className="mb-3 h-9 w-full animate-pulse rounded bg-slate-100" />
      {Array.from({ length: 8 }).map((_, index) => (
        <div key={index} className="mb-2 h-11 w-full animate-pulse rounded bg-slate-100" />
      ))}
    </div>
  );
}
