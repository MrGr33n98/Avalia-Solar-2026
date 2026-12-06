'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { track } from '@/lib/analytics/lazy';
import { cn } from '@/lib/utils';

const HIGHLIGHTS = [
  {
    id: 'todos',
    title: 'Todos os Artigos',
    href: '/blog',
    categoryKey: null,
  },
  {
    id: 'economia',
    title: 'Economia & Tarifas',
    href: '/blog?category=financiamento-energia-solar',
    categoryKey: 'financiamento-energia-solar',
  },
  {
    id: 'instalacao',
    title: 'Instalação Solar',
    href: '/blog?category=energia-solar-residencial',
    categoryKey: 'energia-solar-residencial',
  },
  {
    id: 'baterias',
    title: 'Baterias e Armazenamento',
    href: '/blog?category=baterias',
    categoryKey: 'baterias',
  },
  {
    id: 'mobilidade',
    title: 'Mobilidade Elétrica',
    href: '/blog?category=mobilidade-eletrica',
    categoryKey: 'mobilidade-eletrica',
  },
  {
    id: 'mercado-livre',
    title: 'Mercado Livre',
    href: '/blog?category=mercado-livre-de-energia',
    categoryKey: 'mercado-livre-de-energia',
  },
  {
    id: 'sustentabilidade',
    title: 'Sustentabilidade',
    href: '/blog?category=sustentabilidade',
    categoryKey: 'sustentabilidade',
  },
];

export function CategoryHighlights() {
  const searchParams = useSearchParams();
  const currentCategory = searchParams.get('category');

  return (
    <div className="min-w-0">
      <div className="max-w-7xl mx-auto">
        <nav
          className="flex items-center gap-2 overflow-x-auto scrollbar-none py-1"
          aria-label="Categorias do blog"
        >
          {HIGHLIGHTS.map((item) => {
            const isActive =
              item.id === 'todos'
                ? !currentCategory
                : currentCategory === item.categoryKey;

            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'inline-flex items-center min-h-11 whitespace-nowrap rounded-lg px-3 text-[13px] font-medium transition-colors shrink-0 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155EEF]',
                  isActive
                    ? 'border-[#FFD21F] bg-[#FFD21F] text-[#101114] font-semibold'
                    : 'border-[#E8EAED] bg-white text-[#475467] hover:border-slate-300 hover:text-[#101114] hover:bg-slate-50'
                )}
                onClick={() =>
                  track('blog_category_click', {
                    category_id: item.id,
                    category_name: item.title,
                    element_type: 'highlight_tab',
                  })
                }
              >
                {item.title}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
