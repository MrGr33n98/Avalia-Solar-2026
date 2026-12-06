'use client';

import { useLocale } from '@/components/i18n/LocaleProvider';
import { useSearchCopy } from '@/components/i18n/useSearchCopy';

import { cn } from '@/lib/utils';

export type SearchTab = 'all' | 'products' | 'companies' | 'reviews';

interface SearchTabsProps {
  value: SearchTab;
  counts: Record<SearchTab, number>;
  onChange: (tab: SearchTab) => void;
}

const tabs: Array<{ value: SearchTab; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'companies', label: 'Empresas' },
  { value: 'products', label: 'Produtos' },
  { value: 'reviews', label: 'Avaliações' },
];

export function SearchTabs({ value, counts, onChange }: SearchTabsProps) {
  const t = useSearchCopy();
  const { enabled, locale } = useLocale();
  return (
    <div className="overflow-x-auto border-b border-slate-200 [scrollbar-width:none]">
      <div className="flex min-w-max gap-3 sm:gap-5" role="tablist" aria-label={t("Tipos de resultado")}>
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={value === tab.value}
            onClick={() => onChange(tab.value)}
            className={cn(
              'relative flex h-11 shrink-0 items-center whitespace-nowrap px-1 text-xs font-semibold transition-colors sm:text-sm',
              value === tab.value ? 'text-blue-700' : 'text-slate-600 hover:text-slate-950'
            )}
          >
            {t(tab.label)}
            <span className="sr-only"> {counts[tab.value].toLocaleString(enabled ? locale : 'pt-BR')}</span>
            {value === tab.value ? (
              <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-blue-600" />
            ) : null}
          </button>
        ))}
      </div>
    </div>
  );
}
