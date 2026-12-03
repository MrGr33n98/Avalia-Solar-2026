'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { publicNavigationPath } from '@/lib/i18n/routes';
import { ChevronLeft, ChevronRight, Grid2X2 } from 'lucide-react';

import { resolveCategoryVisual } from '@/lib/categories/category-visual-registry';


interface CategoryNiche {
  id?: number;
  name: string;
  slug?: string;
  seo_url?: string;
  status?: string;
}

interface CategoryNichesCarouselProps {
  niches?: CategoryNiche[];
}

const SHORT_NAME_BY_LONG_NAME: Record<string, string> = {
  'Energia Solar Residencial': 'Residencial',
  'Energia Solar Comercial e Industrial': 'Comercial e Industrial',
  'Energia Solar Rural / Agronegócio': 'Rural / Agronegócio',
  'Baterias e Armazenamento de Energia': 'Baterias e Armazenamento',
  'Carport Solar / Coberturas Solares': 'Carport Solar',
  'Painéis Solares': 'Painéis Solares',
  Inversores: 'Inversores',
  'Monitoramento e O&M': 'Monitoramento',
  'Financiamento de Energia Solar': 'Financiamento',
  'Instaladores de Energia Solar': 'Instaladores',
};

function getShortName(name: string) {
  return SHORT_NAME_BY_LONG_NAME[name] || name.replace(/^Energia Solar\s*/i, '').trim();
}

function getNicheHref(niche: CategoryNiche) {
  const slug = niche.seo_url || niche.slug;
  return slug ? `/categories/${slug}` : null;
}

const COPY = {
  'pt-BR': ['Explorar Nichos', 'Ver todos', 'Nichos da categoria', 'Anterior', 'Próximo'],
  'pt-PT': ['Explorar Nichos', 'Ver todos', 'Nichos da categoria', 'Anterior', 'Seguinte'],
  en: ['Explore niches', 'View all', 'Category niches', 'Previous', 'Next'],
  es: ['Explorar nichos', 'Ver todos', 'Nichos de la categoría', 'Anterior', 'Siguiente'],
  'zh-CN': ['探索细分领域', '查看全部', '分类细分领域', '上一个', '下一个'],
} as const;

export default function CategoryNichesCarousel({ niches = [] }: CategoryNichesCarouselProps) {
  // CDSI-060 (J19 / J20): Exibe exclusivamente subcategorias/nichos reais e ativos.
  // Não injeta FALLBACK_NICHES genéricos em categorias sem filhos.
  const displayNiches = niches
    .filter((niche) => (!niche.status || niche.status === 'active') && Boolean(getNicheHref(niche)));
  const { locale } = useLocale();
  const copy = COPY[locale];
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const update = () => setEdges({ left: el.scrollLeft > 2, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 });
    update();
    el.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    observer?.observe(el);
    if (el.firstElementChild) observer?.observe(el.firstElementChild);
    return () => { el.removeEventListener('scroll', update); observer?.disconnect(); };
  }, [displayNiches.length, locale]);
  const move = (direction: number) => {
    const el = track.current;
    if (el) el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  if (displayNiches.length === 0) {
    return null;
  }

  return (
    <section className="bg-transparent py-2" aria-labelledby="category-niches-heading">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 id="category-niches-heading" className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-500">
            {copy[0]}
          </h2>
          <div className="flex items-center gap-2">
            {(edges.left || edges.right) && <>
              <button type="button" aria-label={copy[3]} disabled={!edges.left} onClick={() => move(-1)} className="hidden h-8 w-8 items-center justify-center rounded-md border disabled:opacity-30 sm:inline-flex"><ChevronLeft className="h-4 w-4" /></button>
              <button type="button" aria-label={copy[4]} disabled={!edges.right} onClick={() => move(1)} className="hidden h-8 w-8 items-center justify-center rounded-md border disabled:opacity-30 sm:inline-flex"><ChevronRight className="h-4 w-4" /></button>
            </>}
          <Link
            href={publicNavigationPath('/categories', locale === 'pt-BR' ? null : locale)}
            className="group inline-flex items-center gap-0.5 text-xs sm:text-sm font-semibold text-blue-600 transition-colors hover:text-blue-700"
          >
            {copy[1]}
            <span aria-hidden="true" className="ml-0.5 transition-transform group-hover:translate-x-0.5">→</span>
          </Link>
          </div>
        </div>

        <div
          role="region"
          aria-label={copy[2]}
          ref={track}
          tabIndex={0}
          className="min-w-0 max-w-full overflow-x-auto overscroll-x-contain snap-x snap-proximity pb-2 no-scrollbar focus-visible:outline-blue-600"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          <div className="flex w-max min-w-full flex-nowrap gap-2 sm:gap-3">
            {displayNiches.map((niche) => {
              const label = getShortName(niche.name);
              const visual = resolveCategoryVisual(niche.seo_url || niche.slug, niche.name);
              const iconSrc = visual?.src || null;
              const href = getNicheHref(niche);
              if (!href) return null;

              return (
                <Link
                  key={`${niche.id || niche.seo_url || niche.slug || niche.name}`}
                  href={href}
                  className="group flex w-[104px] sm:w-[128px] shrink-0 snap-start flex-col items-center text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 rounded-xl p-1 transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 active:scale-95"
                >
                  <span className="relative flex h-12 w-12 shrink-0 items-center justify-center bg-transparent border-0 shadow-none outline-none">
                    {iconSrc ? (
                      <Image
                        src={iconSrc}
                        alt=""
                        width={56}
                        height={56}
                        sizes="(max-width: 767px) 48px, 56px"
                        className="h-10 w-10 sm:h-12 sm:w-12 object-contain transition-transform duration-200 group-hover:scale-105"
                        priority={false}
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-50 text-slate-400">
                        <Grid2X2 className="h-5 w-5" aria-hidden="true" />
                      </div>
                    )}
                  </span>
                  <span className="mt-1 text-center text-[11px] sm:text-xs font-medium leading-[15px] sm:leading-4 text-slate-700 transition-colors group-hover:text-blue-600 [overflow-wrap:break-word] hyphens-auto">
                    {label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>

      </div>
    </section>
  );
}
