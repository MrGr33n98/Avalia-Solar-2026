'use client';

import Link from 'next/link';
import { ArrowRight, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CategoryCardsErrorBoundary } from '@/components/landing/CategoryCardsErrorBoundary';
import LandingCategoryCard from '@/components/landing/LandingCategoryCard';
import { useHomeCopy } from '@/components/i18n/useHomeCopy';
import type { Category } from '@/lib/api';

type HomeCategoriesSectionProps = {
  categories: Category[];
  usingFallbackCategories: boolean;
};

export function HomeCategoriesSection({
  categories,
  usingFallbackCategories,
}: HomeCategoriesSectionProps) {
  const { t } = useHomeCopy();

  return (
    <section className="bg-slate-50/20 py-14 sm:py-20">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-6 lg:px-8 xl:px-10">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:mb-10 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-blue-700">
              {t('Encontre o especialista certo')}
            </p>
            <h2 className="mt-2 text-3xl font-black leading-tight tracking-tight text-slate-950 sm:text-4xl">
              {t('Soluções por categoria')}
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              {t('Escolha uma necessidade para ver empresas especializadas, avaliações e áreas de atendimento.')}
            </p>
          </div>
          <div className="shrink-0">
            <Button asChild variant="outline" className="border-slate-300 bg-white text-slate-800">
              <Link href="/categories">
                {t('Ver todas')} <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>

        {categories.length > 0 ? (
          <CategoryCardsErrorBoundary>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
              {categories.slice(0, 8).map((category) => (
                <LandingCategoryCard key={category.id} category={category} />
              ))}
            </div>
          </CategoryCardsErrorBoundary>
        ) : (
          <Card className="flex items-center gap-3 rounded-2xl border-slate-200 bg-white p-5 shadow-none">
            <Info className="h-5 w-5 text-slate-400" aria-hidden="true" />
            <p className="text-sm text-slate-600">{t('Nenhuma categoria encontrada.')}</p>
          </Card>
        )}

        {usingFallbackCategories ? (
          <p className="mt-4 text-sm text-amber-700" role="status">
            {t('Categorias de contingência exibidas devido à indisponibilidade temporária da API.')}
          </p>
        ) : null}
      </div>
    </section>
  );
}
