'use client';

import React, { useState, useMemo, useId, useEffect } from 'react';
import { useCategoriesTree, CategoryTreeNode } from '@/hooks/useCategoriesTree';
import { Checkbox } from '@/components/ui/checkbox';
import { Search, X, Loader2, ChevronDown, Grid2X2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CategoryIcon } from '@/components/categories/CategoryIcon';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { CommunicationSurfaceManager } from '@/lib/communication-surface-manager';

const COPY = {
  'pt-BR': ['Categorias', 'Buscar categorias...', 'Buscar categorias', 'Limpar busca de categorias', 'Selecionar categoria', 'Carregando categorias...', 'Nenhuma categoria encontrada', 'Tente buscar por outro termo.', 'Limpar Seleção', 'Cancelar', 'Confirmar', 'selecionadas', 'Fechar categorias', 'Expandir', 'Recolher'],
  en: ['Categories', 'Search categories...', 'Search categories', 'Clear category search', 'Select category', 'Loading categories...', 'No categories found', 'Try another search term.', 'Clear selection', 'Cancel', 'Confirm', 'selected', 'Close categories', 'Expand', 'Collapse'],
  es: ['Categorías', 'Buscar categorías...', 'Buscar categorías', 'Limpiar búsqueda de categorías', 'Seleccionar categoría', 'Cargando categorías...', 'No se encontraron categorías', 'Prueba otro término.', 'Limpiar selección', 'Cancelar', 'Confirmar', 'seleccionadas', 'Cerrar categorías', 'Expandir', 'Contraer'],
  'pt-PT': ['Categorias', 'Pesquisar categorias...', 'Pesquisar categorias', 'Limpar pesquisa de categorias', 'Selecionar categoria', 'A carregar categorias...', 'Nenhuma categoria encontrada', 'Experimente outro termo.', 'Limpar seleção', 'Cancelar', 'Confirmar', 'selecionadas', 'Fechar categorias', 'Expandir', 'Recolher'],
  'zh-CN': ['类别', '搜索类别…', '搜索类别', '清除类别搜索', '选择类别', '正在加载类别…', '未找到类别', '请尝试其他搜索词。', '清除选择', '取消', '确认', '项已选', '关闭类别', '展开', '收起'],
} as const;

function PickerIcon({ node, parent, size }: { node: CategoryTreeNode; parent?: CategoryTreeNode; size: number }) {
  const [failed, setFailed] = useState(false);
  return <span aria-hidden="true" className="flex shrink-0 items-center justify-center" style={{ width: size, height: size }} onErrorCapture={() => setFailed(true)}>
    {failed ? <Grid2X2 className="h-4 w-4 text-slate-400" /> :
      <CategoryIcon slug={node.slug || node.seo_url} name={node.name} visualKey={node.visual_key} iconUrl={node.icon_url}
        parentSlug={parent?.slug || parent?.seo_url} parentId={node.parent_id ?? parent?.id} size={size} sizeVariant="256" />}
  </span>;
}

function containsSelected(node: CategoryTreeNode, selected: number[]): boolean {
  return selected.includes(node.id) || (node.children || []).some(child => containsSelected(child, selected));
}

interface CompanyCategoryPickerProps {
  selectedIds: number[];
  onChange: (ids: number[]) => void;
  onClose?: () => void;
  onCancel?: () => void;
  onConfirm?: () => void;
  embedded?: boolean;
}

export function CompanyCategoryPicker({
  selectedIds,
  onChange,
  onClose,
  onCancel,
  onConfirm,
  embedded = false,
}: CompanyCategoryPickerProps) {
  const { categories, loading, filterCategories } = useCategoriesTree();
  const [searchTerm, setSearchTerm] = useState('');
  const [expansion, setExpansion] = useState<Record<number, boolean>>({});
  const prefix = useId();
  const { locale } = useLocale();
  const copy = COPY[locale as keyof typeof COPY] || COPY['pt-BR'];

  // Filtragem da árvore reativa e sem acentos / case insensitive (embutida no filterCategories)
  const filteredTree = useMemo(() => {
    return filterCategories(categories, searchTerm);
  }, [categories, searchTerm, filterCategories]);

  const handleToggle = (id: number) => {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  const handleClear = () => {
    onChange([]);
  };

  // Mantém a hierarquia legível sem consumir espaço demais em telas estreitas.
  const renderCategoryNode = (node: CategoryTreeNode, depth = 0, parent?: CategoryTreeNode) => {
    const isSelected = selectedIds.includes(node.id);
    const hasChildren = Boolean(node.children?.length);
    const expanded = Boolean(searchTerm.trim()) || (expansion[node.id] ?? (node.id === categories[0]?.id || containsSelected(node, selectedIds)));
    const rowId = prefix + '-cat-' + node.id;
    const childrenId = rowId + '-children';

    return (
      <div key={node.id}>
        <div className={cn('flex min-h-12 items-center border-b border-slate-100', isSelected && 'bg-blue-50/30')}>
        <label
          htmlFor={rowId}
          className={cn(
            'flex min-h-12 min-w-0 flex-1 cursor-pointer select-none items-center gap-2 pr-2 transition-colors active:bg-slate-100/70 motion-reduce:transition-none touch-manipulation',
            'supports-[hover:hover]:hover:bg-slate-50',
            depth === 0 ? 'pl-4' : depth === 1 ? 'pl-7' : 'pl-10',
            isSelected && 'bg-blue-50/30'
          )}
        >
          <Checkbox
            id={rowId}
            checked={isSelected}
            onCheckedChange={() => handleToggle(node.id)}
            aria-label={copy[4] + ' ' + node.name}
            className="relative -ml-3 -mr-2 h-11 w-11 shrink-0 border-0 bg-transparent text-white shadow-none before:pointer-events-none before:absolute before:left-1/2 before:top-1/2 before:h-[16px] before:w-[16px] before:-translate-x-1/2 before:-translate-y-1/2 before:rounded before:border before:border-slate-300 before:bg-white before:content-[''] focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-0 data-[state=checked]:bg-transparent data-[state=checked]:before:border-blue-600 data-[state=checked]:before:bg-blue-600 [&_span]:relative [&_span]:z-10 [&_svg]:h-3 [&_svg]:w-3"
          />
          <PickerIcon key={[node.slug, node.visual_key, node.icon_url, parent?.slug].join('|')} node={node} parent={parent} size={depth === 0 ? 32 : 28} />
          <span
            className={cn(
              'min-w-0 break-words py-2 text-left text-sm font-medium leading-snug text-slate-700',
              depth > 0 && 'text-[13px]',
              depth === 0 && 'font-semibold text-slate-900',
              isSelected && 'text-blue-700'
            )}
          >
            {node.name}
          </span>
        </label>
        {hasChildren && <button type="button" className="flex h-11 w-11 shrink-0 items-center justify-center text-slate-500 focus-visible:ring-2 focus-visible:ring-blue-600" aria-expanded={expanded} aria-controls={expanded ? childrenId : undefined}
          aria-label={copy[expanded ? 14 : 13] + ' ' + node.name} disabled={Boolean(searchTerm.trim())}
          onClick={() => setExpansion(previous => ({ ...previous, [node.id]: !expanded }))}>
          <ChevronDown className={cn('h-4 w-4', expanded && 'rotate-180')} aria-hidden="true" />
        </button>}
        </div>
        {hasChildren && expanded && (
          <div id={childrenId}>{node.children.map((child) => renderCategoryNode(child, depth + 1, node))}</div>
        )}
      </div>
    );
  };

  return (
    <div
      className={cn(
        'flex h-full flex-col overflow-hidden bg-white',
        embedded ? 'h-full max-h-full rounded-l-[20px]' : 'max-h-[min(80dvh,640px)] rounded-t-2xl'
      )}
    >
      {/* Search Header */}
      <div className="sticky top-0 z-10 shrink-0 border-b border-slate-100 bg-white p-3 sm:p-4">
        <div className="mb-2 flex min-h-8 items-center justify-between gap-2">
          <div className="min-w-0"><h2 className="text-sm font-semibold text-slate-900">{copy[0]}</h2><p aria-live="polite" className="text-xs text-slate-500">{selectedIds.length} {copy[11]}</p></div>
          {(onCancel || onClose) && <button type="button" onClick={onCancel || onClose} aria-label={copy[12]} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-500 focus-visible:ring-2 focus-visible:ring-blue-600"><X className="h-4 w-4" /></button>}
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={copy[1]}
            aria-label={copy[2]}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-[44px] w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-10 text-sm text-slate-800 transition-colors placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
          {searchTerm && (
            <button
              type="button"
              aria-label={copy[3]}
              onClick={() => setSearchTerm('')}
              className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Tree Content */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin text-blue-600 mb-2" />
            <span className="text-xs">{copy[5]}</span>
          </div>
        ) : filteredTree.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-400 text-center">
            <span className="text-sm font-medium">{copy[6]}</span>
            <span className="text-xs mt-1">{copy[7]}</span>
          </div>
        ) : (
          filteredTree.map((root) => renderCategoryNode(root, 0))
        )}
      </div>

      {/* Footer Controls */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-white px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleClear}
          disabled={selectedIds.length === 0}
          className="min-h-11 text-xs font-semibold text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
        >
          {copy[8]}
        </Button>
        <div className="flex items-center gap-2">
          {(onCancel || onClose) && (
            <Button
              variant="outline"
              size="sm"
              onClick={onCancel || onClose}
              className="min-h-11 text-xs rounded-lg border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors"
            >
              {copy[9]}
            </Button>
          )}
          <Button
            size="sm"
            onClick={onConfirm || onClose}
            disabled={!onConfirm && !onClose}
            className="min-h-11 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-2 font-semibold shadow-sm shadow-blue-500/10 transition-colors"
          >
            {copy[10]}
          </Button>
        </div>
      </div>
    </div>
  );
}


// Mounted only while open: each opening starts from the applied filter snapshot.
// Radix handles focus containment, Escape, outside dismissal and document scroll lock.
export function CompanyCategoryQuickPicker({ selectedIds, onApply, onClose, returnFocus }: {
  selectedIds: number[];
  onApply: (ids: number[]) => void;
  onClose: () => void;
  returnFocus?: HTMLElement | null;
}) {
  const [draft, setDraft] = useState(() => [...selectedIds]);
  const { locale } = useLocale();
  const copy = COPY[locale as keyof typeof COPY] || COPY['pt-BR'];
  useEffect(() => {
    CommunicationSurfaceManager.open('filters_drawer');
    return () => CommunicationSurfaceManager.close('filters_drawer');
  }, []);
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent fallbackTitle={copy[0]} aria-describedby={undefined} hideCloseButton
      overlayClassName="bg-black/60 backdrop-blur-none"
      className="bottom-0 left-1/2 top-auto flex h-[min(80dvh,640px)] max-h-[80dvh] w-full max-w-lg -translate-x-1/2 translate-y-0 flex-col gap-0 overflow-hidden rounded-b-none rounded-t-2xl border-0 p-0 sm:rounded-b-none"
      onCloseAutoFocus={event => { if (returnFocus?.isConnected) { event.preventDefault(); returnFocus.focus(); } }}>
      <CompanyCategoryPicker selectedIds={draft} onChange={setDraft} onCancel={onClose} onConfirm={() => onApply(draft)} />
    </DialogContent>
  </Dialog>;
}
