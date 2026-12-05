'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, ChevronDown, ChevronRight, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { CATEGORY_INDEX_COPY } from '@/lib/i18n/category-index-copy';
import { DENSITY_COPY, type DensityCopy } from '@/lib/i18n/category-density-copy';
import { publicNavigationPath } from '@/lib/i18n/routes';
import { useCategoriesTree, type CategoryTreeNode } from '@/hooks/useCategoriesTree';
import { useFeaturedCategoriesQuery } from '@/hooks/useCategoriesQuery';
import CategoryVisualAsset from '@/components/categories/CategoryVisualAsset';
import BannerByLocation from '@/components/BannerByLocation';

const control = 'min-h-11 min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 text-[12px] font-semibold text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600';
const heading = 'text-[18px] font-bold leading-tight tracking-tight text-slate-950 sm:text-[22px]';
const normalizeSearch = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => { const timer = setTimeout(() => setDebounced(value), delay); return () => clearTimeout(timer); }, [value, delay]);
  return debounced;
}
function hasEvaluations(category: CategoryTreeNode) { return Number(category.reviews_count || 0) > 0; }
function PageSkeleton() {
  return <div data-testid="categories-skeleton" aria-busy="true" className="mx-auto max-w-[1240px] space-y-4 px-4 py-3 motion-safe:animate-pulse">
    <div className="h-7 w-40 rounded bg-slate-200" />
    <div className="h-4 w-64 max-w-full rounded bg-slate-200" />
    <div className="h-11 rounded-xl bg-slate-200" />
    <div className="h-11 rounded-xl bg-slate-200" />
    <div className="h-5 w-28 rounded bg-slate-200" />
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[1,2,3,4].map(i => <div key={i} className="h-[150px] rounded-xl border border-slate-200 bg-white" />)}</div>
    {[1,2,3].map(i => <div key={i} className="h-14 rounded-xl border border-slate-200 bg-white" />)}
  </div>;
}
function CategoryRow({ category, href }: { category: CategoryTreeNode; href: string }) {
  return <Link href={href} data-testid="category-directory-row" className="flex min-h-14 min-w-0 items-center gap-2.5 px-3 py-2 text-slate-900 transition-colors hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600">
    <span aria-hidden="true" className="relative h-9 w-9 shrink-0 [&_img]:!p-0.5"><CategoryVisualAsset category={category} motionMode="none" /></span>
    <span className="min-w-0 flex-1 break-words text-[14px] font-semibold leading-snug">{category.name}</span>
    <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-400" />
  </Link>;
}
function FeaturedCard({ category, href, copy, locale }: {category: CategoryTreeNode; href:string; copy:DensityCopy; locale:string}) {
  const count = Number(category.reviews_count || 0);
  const rating = Number(category.average_rating || 0);
  return <Link href={href} data-testid="category-featured-card" className="flex h-full min-h-[144px] min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white px-3 pb-2.5 pt-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600">
    <div aria-hidden="true" className="relative mx-auto h-[64px] w-[76px] shrink-0 [&_img]:!p-0.5"><CategoryVisualAsset category={category} motionMode="none" /></div>
    <h3 className="mt-1 break-words text-[13px] font-bold leading-snug text-slate-950 sm:text-sm">{category.name}</h3>
    {count > 0 && rating > 0 && <span className="mt-1 flex items-center gap-1 text-xs text-slate-600"><Star aria-hidden="true" className="h-3 w-3 fill-amber-400 text-amber-500" />{rating.toLocaleString(locale,{minimumFractionDigits:1,maximumFractionDigits:1})} ({count})</span>}
    <span className="mt-auto flex items-center gap-1 pt-2 text-[12px] font-semibold text-blue-700">{copy.explore}<ArrowRight aria-hidden="true" className="h-3.5 w-3.5" /></span>
  </Link>;
}

export default function CategoriesIndexWithSidebar() {
  const { locale } = useLocale();
  const base = CATEGORY_INDEX_COPY[locale];
  const copy = DENSITY_COPY[locale];
  const hrefFor = (node: Pick<CategoryTreeNode,'seo_url'|'slug'>) => publicNavigationPath('/categories/' + (node.seo_url || node.slug), locale === 'pt-BR' ? null : locale);
  const [searchTerm, setSearchTerm] =
    useState('');

  const [kindFilter, setKindFilter] =
    useState('');

  const [sortBy, setSortBy] = useState<
    'companies_desc' | 'name_asc'
  >('companies_desc');

  const [onlyReviewed, setOnlyReviewed] =
    useState(false);

  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<number[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const PER_PAGE = 10;

  const debouncedSearch = useDebounce(
    searchTerm,
    350,
  );

  /* ------------------------------------------------------------------------ */
  /* DATA — PRESERVADO                                                       */
  /* ------------------------------------------------------------------------ */

  const {
    categories: tree,
    loading: treeLoading,
    dataSource,
  } = useCategoriesTree();

  const {
    data: featuredData,
    isLoading: featuredLoading,
  } = useFeaturedCategoriesQuery(4);

  const featuredCategories =
    featuredData?.data ?? [];

  /* ------------------------------------------------------------------------ */
  /* FILTERING / SORTING — PRESERVADO                                        */
  /* ------------------------------------------------------------------------ */

  const filteredGroups = useMemo(() => {
    let groups = tree;

    /* SEARCH */

    if (debouncedSearch.trim()) {
      const q =
        normalizeSearch(debouncedSearch);

      groups = groups
        .map((g) => {
          const gMatches = normalizeSearch(g.name)
            .includes(q);

          const filteredChildren = (
            g.children ?? []
          ).filter((c) =>
            normalizeSearch(c.name)
              .includes(q),
          );

          if (gMatches) {
            return { ...g };
          }

          if (
            filteredChildren.length > 0
          ) {
            return {
              ...g,
              children:
                filteredChildren,
            };
          }

          return null;
        })
        .filter(
          Boolean,
        ) as CategoryTreeNode[];
    }

    /* TYPE */

    if (kindFilter) {
      groups = groups
        .map((g) => {
          const matchesKind =
            (kindFilter === 'solar' &&
              !g.slug.includes(
                'mobilidade',
              )) ||
            (kindFilter ===
              'mobility' &&
              g.slug.includes(
                'mobilidade',
              ));

          const filteredChildren = (
            g.children ?? []
          ).filter((c) => {
            return (
              (kindFilter === 'solar' &&
                !c.slug.includes(
                  'mobilidade',
                )) ||
              (kindFilter ===
                'mobility' &&
                c.slug.includes(
                  'mobilidade',
                ))
            );
          });

          if (matchesKind) {
            return { ...g };
          }

          if (
            filteredChildren.length > 0
          ) {
            return {
              ...g,
              children:
                filteredChildren,
            };
          }

          return null;
        })
        .filter(
          Boolean,
        ) as CategoryTreeNode[];
    }

    /* ONLY REVIEWED */

    if (onlyReviewed) {
      groups = groups
        .map((g) => {
          const gHasReview =
            hasEvaluations(g);

          const filteredChildren = (
            g.children ?? []
          ).filter(hasEvaluations);

          if (
            filteredChildren.length > 0
          ) {
            return {
              ...g,
              children:
                filteredChildren,
            };
          }

          if (gHasReview) {
            return {
              ...g,
              children: [],
            };
          }

          return null;
        })
        .filter(
          Boolean,
        ) as CategoryTreeNode[];
    }

    /* SORT */

    if (sortBy === 'name_asc') {
      groups = [...groups].sort(
        (a, b) =>
          a.name.localeCompare(
            b.name,
            locale,
          ),
      );
    } else {
      groups = [...groups].sort(
        (a, b) =>
          (b.companies_count ?? 0) -
          (a.companies_count ?? 0),
      );
    }

    return groups;
  }, [
    tree,
    debouncedSearch,
    kindFilter,
    onlyReviewed,
    sortBy,
    locale,
  ]);

  /* ------------------------------------------------------------------------ */
  /* PAGINATION — PRESERVADO                                                 */
  /* ------------------------------------------------------------------------ */

  const totalGroups =
    filteredGroups.length;

  const totalPages = Math.max(
    1,
    Math.ceil(totalGroups / PER_PAGE),
  );

  const paginatedGroups =
    filteredGroups.slice(
      (page - 1) * PER_PAGE,
      page * PER_PAGE,
    );

  const totalResults = useMemo(
    () =>
      filteredGroups.reduce(
        (acc, g) =>
          acc +
          1 +
          (g.children?.length ?? 0),
        0,
      ),
    [filteredGroups],
  );


  const searching = debouncedSearch.trim().length > 0;
  const filtering = searching || Boolean(kindFilter) || onlyReviewed;
  useEffect(() => { if (page > totalPages) setPage(totalPages); }, [page,totalPages]);
  if (treeLoading && tree.length === 0) return <PageSkeleton />;
  const clear = () => { setSearchTerm(''); setKindFilter(''); setOnlyReviewed(false); setPage(1); };
  const format = (n:number) => n.toLocaleString(locale);
  const countLabel = (n:number) => format(n) + ' ' + (n === 1 ? copy.category : copy.categories);
  return (
    <div data-testid="categories-native-density" className="min-w-0 bg-[#f8fafc] font-sans text-slate-800">
      <div className="mx-auto max-w-[1240px] space-y-4 px-4 pb-6 pt-3 sm:px-5 md:space-y-5 md:pt-5">
        <header className="space-y-2">
          <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2">
            <h1 className="text-[26px] font-black leading-tight tracking-tight text-slate-950 md:text-[32px]">{copy.title}</h1>
            <span role="status" aria-live="polite" className="text-xs font-medium text-slate-600" data-testid="category-result-count">{countLabel(totalResults)}</span>
          </div>
          <p className="text-[14px] leading-snug text-slate-600">{copy.subtitle}</p>
          <div className="flex min-h-11 min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 focus-within:ring-2 focus-within:ring-blue-500">
            <Search aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-slate-500" />
            <input type="search" name="category-query" aria-label={copy.search} placeholder={copy.search} value={searchTerm} onChange={e=>{setSearchTerm(e.target.value);setPage(1);}} className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none sm:text-sm" />
            {searchTerm && <button type="button" aria-label={copy.clear} onClick={()=>{setSearchTerm('');setPage(1);}} className="flex min-h-11 min-w-11 shrink-0 items-center justify-center text-slate-500"><X className="h-4 w-4" /></button>}
          </div>
          <div data-testid="category-filter-toolbar" className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2 sm:flex sm:flex-wrap">
            <select aria-label={copy.solution} className={control} value={kindFilter} onChange={e=>{setKindFilter(e.target.value);setPage(1);}}>
              <option value="">{base.any}</option><option value="solar">{copy.solar}</option><option value="mobility">{copy.mobility}</option>
            </select>
            <select aria-label={copy.sort} className={control} value={sortBy} onChange={e=>{setSortBy(e.target.value as typeof sortBy);setPage(1);}}>
              <option value="companies_desc">{copy.companies}</option><option value="name_asc">{copy.nameSort}</option>
            </select>
            <button type="button" aria-expanded={filtersOpen} aria-controls="category-extra-filters" onClick={()=>setFiltersOpen(v=>!v)} className={control+' flex items-center justify-center gap-1.5'}><SlidersHorizontal aria-hidden="true" className="h-4 w-4 shrink-0"/><span className="hidden min-[375px]:inline">{copy.filters}</span><span className="sr-only min-[375px]:hidden">{copy.filters}</span>{onlyReviewed && <span className="rounded bg-blue-100 px-1 text-blue-700">1</span>}</button>
          </div>
          <div id="category-extra-filters" hidden={!filtersOpen} className="rounded-xl border border-slate-200 bg-white px-3">
            <label className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-sm"><span>{base.reviewed}</span><input type="checkbox" checked={onlyReviewed} onChange={e=>{setOnlyReviewed(e.target.checked);setPage(1);}} className="h-5 w-5 accent-blue-600"/></label>
          </div>
          {filtering && <button type="button" onClick={clear} className="min-h-11 text-sm font-semibold text-blue-700">{copy.clear}</button>}
        </header>
        {dataSource === 'static' && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">{copy.stale}</p>}
        <main className="space-y-4 md:space-y-5">
          <BannerByLocation location="categories_top" limit={1} showLoadingPlaceholder={false} className="rounded-xl" />
          {!filtering && (featuredLoading || featuredCategories.length > 0) && <section data-testid="category-featured-section" className="space-y-2">
            <div className="flex items-center justify-between gap-2"><h2 className={heading}>{copy.featured}</h2><a href="#category-directory" className="flex min-h-11 shrink-0 items-center gap-1 text-xs font-semibold text-blue-700">{copy.all}<ArrowRight aria-hidden="true" className="h-3.5 w-3.5" /></a></div>
            <div data-testid="category-featured-grid" className="grid grid-cols-2 items-stretch gap-2 sm:grid-cols-4 sm:gap-3">
              {featuredLoading ? [1,2,3,4].map(i=><div key={i} className="h-[150px] rounded-xl border border-slate-200 bg-white motion-safe:animate-pulse"/>) : featuredCategories.slice(0,4).map(cat=>{
                const node:CategoryTreeNode={id:cat.id,name:cat.name,slug:cat.seo_url||cat.slug||'',seo_url:cat.seo_url,parent_id:null,companies_count:cat.companies_count??0,products_count:cat.products_count??0,icon_url:cat.icon_url??undefined,reviews_count:cat.reviews_count,average_rating:cat.average_rating,children:[]};
                return <FeaturedCard key={node.id} category={node} href={hrefFor(node)} copy={copy} locale={locale}/>;
              })}
            </div>
          </section>}
          <section id="category-directory" data-testid="category-directory" className="scroll-mt-24 space-y-2">
            <div className="flex items-center justify-between gap-2"><h2 className={heading}>{searching ? copy.results : copy.directory}</h2>{totalPages>1 && <span className="shrink-0 text-xs text-slate-500">{format(page)} / {format(totalPages)}</span>}</div>
            {!paginatedGroups.length ? <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm"><p>{copy.empty}</p><button type="button" onClick={clear} className="min-h-11 font-semibold text-blue-700">{copy.clear}</button></div> :
              <div className="space-y-2">{paginatedGroups.map(group=>{
                const children=group.children??[];
                const open=filtering||expanded.includes(group.id);
                return <section key={group.id} data-testid="category-directory-group" className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  {children.length ? <>
                    <h3><button type="button" aria-expanded={open} aria-controls={'category-group-'+group.id} disabled={filtering} onClick={()=>setExpanded(prev=>prev.includes(group.id)?prev.filter(id=>id!==group.id):[...prev,group.id])} className={'flex min-h-14 w-full min-w-0 items-center gap-2.5 px-3 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 '+(open?'bg-blue-50':'')}>
                      <span aria-hidden="true" className="relative h-10 w-10 shrink-0 [&_img]:!p-0.5"><CategoryVisualAsset category={group} motionMode="none"/></span>
                      <span className="min-w-0 flex-1"><span className="block break-words text-[14px] font-bold leading-snug text-slate-950">{group.name}</span><span className="block text-xs text-slate-600">{countLabel(children.length)}</span></span>
                      <ChevronDown aria-hidden="true" className={'h-4 w-4 shrink-0 text-slate-600 '+(open?'rotate-180':'')}/>
                    </button></h3>
                    <div id={'category-group-'+group.id} hidden={!open} className="divide-y divide-slate-100 border-t border-slate-100">
                      {children.map(child=><CategoryRow key={child.id} category={child} href={hrefFor(child)}/>)}
                      <Link href={hrefFor(group)} className="flex min-h-11 items-center gap-1 px-3 text-xs font-semibold text-blue-700">{copy.exploreGroup}<ArrowRight aria-hidden="true" className="h-4 w-4"/></Link>
                    </div>
                  </> : <CategoryRow category={group} href={hrefFor(group)}/>}
                </section>;
              })}</div>}
            {totalPages>1 && <nav aria-label={base.pagination} className="flex items-center justify-between gap-2"><button type="button" disabled={page===1} onClick={()=>setPage(p=>Math.max(1,p-1))} className={control+' flex items-center gap-1 disabled:opacity-40'}><ArrowLeft className="h-4 w-4"/>{copy.previous}</button><span className="text-xs">{format(page)} / {format(totalPages)}</span><button type="button" disabled={page===totalPages} onClick={()=>setPage(p=>Math.min(totalPages,p+1))} className={control+' flex items-center gap-1 disabled:opacity-40'}>{base.next}<ArrowRight className="h-4 w-4"/></button></nav>}
          </section>
          <section className="rounded-xl border border-slate-200 bg-white p-3 sm:flex sm:items-center sm:justify-between sm:gap-4"><h2 className="text-sm font-semibold text-slate-900">{base.help}</h2><Link href="/quote-wizard" className="mt-2 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white sm:mt-0">{base.quote}<ArrowRight aria-hidden="true" className="h-4 w-4"/></Link></section>
        </main>
      </div>
    </div>
  );
}
