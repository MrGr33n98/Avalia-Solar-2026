'use client';

import { useMemo } from 'react';
import Image from 'next/image';
import { Grid2X2 } from 'lucide-react';
import type { CategoryTreeNode } from '@/hooks/useCategoriesTree';
import { CATEGORY_3D_ASSETS_256, getCategory3DDetails, type Category3DCode } from '@/lib/categories/category-3d-assets';
import { cn } from '@/lib/utils';

const SHORTCUTS: ReadonlyArray<{
  key: string;
  label: string;
  codes: readonly Category3DCode[];
  slugs: readonly string[];
}> = [
  { key: 'installers', label: 'Instaladores', codes: ['A07'], slugs: ['instaladores-energia-solar'] },
  { key: 'panels', label: 'Painéis solares', codes: ['A10'], slugs: ['paineis-solares'] },
  { key: 'inverters', label: 'Inversores', codes: ['A08'], slugs: ['inversores-solares'] },
  { key: 'batteries', label: 'Baterias', codes: ['A01'], slugs: ['baterias-armazenamento'] },
  { key: 'ev-chargers', label: 'Carregadores EV', codes: ['D01', 'D02'], slugs: ['carregadores-comerciais', 'carregadores-residenciais'] },
  { key: 'financing', label: 'Financiamento', codes: ['A06'], slugs: ['financiamento-energia-solar'] },
  { key: 'maintenance', label: 'Manutenção', codes: ['A09'], slugs: ['monitoramento-operacao-manutencao'] },
];

export function resolveDiscoveryShortcuts(tree: CategoryTreeNode[]) {
  const nodes: CategoryTreeNode[] = [];
  const visit = (items: CategoryTreeNode[]) => {
    for (const node of items) {
      nodes.push(node);
      visit(node.children || []);
    }
  };
  visit(tree);
  return SHORTCUTS.map(shortcut => {
    const ids = nodes.filter(node => {
      if (!Number.isSafeInteger(node.id) || node.id <= 0) return false;
      if (shortcut.slugs.some(slug => slug === node.slug || slug === node.seo_url)) return true;
      const code = getCategory3DDetails({ slug: node.slug, seo_url: node.seo_url, name: node.name })?.code;
      return Boolean(code && shortcut.codes.includes(code));
    }).map(node => node.id);
    return { ...shortcut, ids: [...new Set(ids)].sort((a, b) => a - b) };
  });
}

export function toggleDiscoveryCategories(selectedIds: number[], shortcutIds: number[]) {
  if (!shortcutIds.length) return selectedIds;
  const allSelected = shortcutIds.every(id => selectedIds.includes(id));
  return (allSelected
    ? selectedIds.filter(id => !shortcutIds.includes(id))
    : [...new Set([...selectedIds, ...shortcutIds])]).sort((a, b) => a - b);
}

interface Props {
  categories: CategoryTreeNode[];
  selectedIds: number[];
  onChange: (ids: number[]) => void;
  onOpenAll: () => void;
  pending?: boolean;
  pickerOpen?: boolean;
}

export function CompanyDiscoveryShortcuts({
  categories, selectedIds, onChange, onOpenAll, pending = false, pickerOpen = false,
}: Props) {
  const items = useMemo(() => resolveDiscoveryShortcuts(categories), [categories]);
  const base = 'group flex h-11 min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-1.5 text-[11px] font-semibold leading-none transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 touch-manipulation motion-reduce:transition-none';

  return (
    <section aria-label="Atalhos de categorias de empresas" className="w-full min-w-0 max-w-full">
      <div className="w-full min-w-0 overflow-x-auto overscroll-x-contain pb-1" data-testid="company-discovery-scroll">
        <div className="grid w-full min-w-[980px] grid-cols-8 gap-1.5 p-1" data-testid="company-discovery-grid">
          {items.map(item => {
            const selectedCount = item.ids.filter(id => selectedIds.includes(id)).length;
            const active = item.ids.length > 0 && selectedCount === item.ids.length;
            const partial = selectedCount > 0 && !active;
            const disabled = pending || !item.ids.length;
            return (
              <button key={item.key} type="button"
                aria-pressed={partial ? 'mixed' : active}
                disabled={disabled}
                title={item.ids.length ? item.label : item.label + ' — categoria indisponível'}
                onClick={() => onChange(toggleDiscoveryCategories(selectedIds, item.ids))}
                className={cn(base, 'disabled:cursor-not-allowed disabled:opacity-50',
                  active || partial
                    ? 'border-blue-300 bg-blue-50 text-blue-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-slate-50')}>
                <Image src={CATEGORY_3D_ASSETS_256[item.codes[0]]} width={22} height={22} alt="" unoptimized
                  className="h-[22px] w-[22px] shrink-0 object-contain transition-transform duration-150 motion-safe:group-hover:scale-105 motion-reduce:transition-none" />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
          <button type="button" aria-haspopup="dialog" aria-expanded={pickerOpen} onClick={onOpenAll}
            className={cn(base, 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800')}>
            <Grid2X2 aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
            <span className="whitespace-nowrap">Ver todas</span>
          </button>
        </div>
      </div>
    </section>
  );
}
