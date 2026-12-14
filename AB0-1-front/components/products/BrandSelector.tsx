'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { useCatalogUi } from '@/components/i18n/useCatalogUi';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { ProductBrandIdentity } from './ProductVisualIdentity';
import type { ProductBrandFilter } from '@/hooks/useProducts';
import { CommunicationSurfaceManager } from '@/lib/communication-surface-manager';

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export function brandIds(value: string): string[] {
  return Array.from(new Set(value.split(',').filter(id => /^[1-9]\d{0,14}$/.test(id)))).slice(0, 50);
}
export function brandValue(ids: string[]): string {
  return ids.length ? ids.join(',') : 'all';
}

export function BrandSelector({ brands, value, onChange }: {
  brands: ProductBrandFilter[];
  value: string;
  onChange: (value: string) => void;
}) {
  const labels = useCatalogUi();
  const { locale } = useLocale();
  const [surface, setSurface] = useState<'mobile' | 'desktop' | null>(null);
  const [draft, setDraft] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const selected = brandIds(value);
  useEffect(() => {
    if (surface) return CommunicationSurfaceManager.claim('filters_drawer');
  }, [surface]);
  const options = useMemo(() => brands.filter(brand => normalize(brand.name).includes(normalize(query)))
    .sort((a, b) => b.products_count - a.products_count || a.name.localeCompare(b.name)), [brands, query]);
  const open = (next: boolean, kind: 'mobile' | 'desktop') => {
    if (next) {
      setDraft(brandIds(value));
      setQuery('');
      setSurface(kind);
    } else {
      setSurface(current => current === kind ? null : current);
    }
  };
  const trigger = (kind: string) => (
    <Button type="button" variant="outline" data-testid={'brand-selector-' + kind}
      className="min-h-11 w-full min-w-0 justify-between gap-1 rounded-lg border-slate-200 bg-white px-2 text-xs font-semibold shadow-none">
      <span className="truncate">{labels.brand}{selected.length ? ' (' + selected.length + ')' : ''}</span>
      <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0" />
    </Button>
  );
  const body = (
    <>
      <div className="shrink-0 px-3 py-2">
        <label className="flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 px-3">
          <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-500" />
          <input aria-label={labels.searchBrand} placeholder={labels.searchBrand} value={query}
            onChange={event => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent text-base outline-none" />
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3" role="group" aria-label={labels.brand}>
        {options.length ? options.map(brand => {
          const id = String(brand.id);
          const checked = draft.includes(id);
          return <label key={id} className="flex min-h-11 cursor-pointer items-center gap-2 border-b border-slate-100 py-1">
            <input type="checkbox" checked={checked} disabled={!checked && draft.length >= 50}
              onChange={() => setDraft(old => checked ? old.filter(item => item !== id) : [...old, id])}
              className="h-5 w-5 shrink-0 accent-blue-600" />
            <span className="min-w-0 flex-1"><ProductBrandIdentity brand={brand} /></span>
            <span className="shrink-0 text-xs tabular-nums text-slate-500">{new Intl.NumberFormat(locale).format(brand.products_count)}</span>
          </label>;
        }) : <p role="status" className="p-3 text-sm text-slate-500">{labels.noBrands}</p>}
      </div>
      <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t border-slate-200 bg-white px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <span aria-live="polite" className="w-full text-xs text-slate-600">{labels.brand}: {draft.length}</span>
        <Button type="button" variant="outline" className="min-h-11 flex-1" onClick={() => setDraft([])}>{labels.clear}</Button>
        <Button type="button" className="min-h-11 flex-1 bg-blue-600 text-white hover:bg-blue-700"
          onClick={() => { onChange(brandValue(draft)); setSurface(null); }}>{labels.applyFilters}</Button>
      </footer>
    </>
  );
  return (
    <div className="min-w-0">
      <div className="lg:hidden">
        <Sheet open={surface === 'mobile'} onOpenChange={next => open(next, 'mobile')}>
          <SheetTrigger asChild>{trigger('mobile')}</SheetTrigger>
          <SheetContent side="bottom" aria-describedby={undefined} className="flex h-[80dvh] max-h-[90dvh] flex-col gap-0 overflow-hidden rounded-t-2xl bg-white p-0">
            <SheetTitle className="shrink-0 border-b px-3 py-4 pr-12 text-base">{labels.brand}</SheetTitle>
            {body}
          </SheetContent>
        </Sheet>
      </div>
      <div className="hidden lg:block">
        <Popover open={surface === 'desktop'} onOpenChange={next => open(next, 'desktop')}>
          <PopoverTrigger asChild>{trigger('desktop')}</PopoverTrigger>
          <PopoverContent align="start" aria-label={labels.brand} className="flex max-h-[min(480px,var(--radix-popover-content-available-height))] w-[min(360px,calc(100vw-24px))] flex-col overflow-hidden rounded-xl bg-white p-0">
            {body}
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}
