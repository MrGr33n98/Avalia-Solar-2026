'use client';

import Link from 'next/link';
import { ArrowRight, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import PublicCompanyCard from '@/components/company/PublicCompanyCard';
import { useHomeCopy } from '@/components/i18n/useHomeCopy';
import type { Company } from '@/lib/api';

export function HomeFallbackCompaniesSection({ companies }: { companies: Company[] }) {
  const { t } = useHomeCopy();

  return (
    <section className="bg-transparent py-14 sm:py-20">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-6 lg:px-8 xl:px-10">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:mb-10 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-blue-700">
              {t('Dados reais da plataforma')}
            </p>
            <h2 className="mt-2 text-3xl font-black leading-tight tracking-tight text-slate-950 sm:text-4xl">
              {t('Empresas recomendadas para você')}
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              {t('Perfis em destaque com sinais de reputação, verificação, localização e atendimento.')}
            </p>
          </div>
          <div className="shrink-0">
            <Button asChild variant="outline" className="border-slate-300 bg-white text-slate-800">
              <Link href="/companies">
                {t('Ver todas')} <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>

        {companies.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {companies.slice(0, 8).map((company) => (
              <PublicCompanyCard key={company.id} company={company} />
            ))}
          </div>
        ) : (
          <Card className="flex items-center gap-3 rounded-2xl border-slate-200 bg-white p-5 shadow-none">
            <Info className="h-5 w-5 text-slate-400" aria-hidden="true" />
            <p className="text-sm text-slate-600">{t('Nenhuma empresa em destaque encontrada.')}</p>
          </Card>
        )}
      </div>
    </section>
  );
}
