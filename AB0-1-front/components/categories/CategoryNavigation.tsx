import Link from 'next/link';
import { cn } from '@/lib/utils';

export interface CategoryNavigationItem {
  label: string;
  href: string;
}

const MOBILE_LABELS: Record<string, string> = {
  Empresas: 'Empresas',
  'Sobre a categoria': 'Sobre',
  'Dúvidas frequentes': 'FAQ',
  'Tipos de soluções': 'Soluções',
  'Comparar soluções': 'Comparar',
  'Empresas para seu projeto': 'Projeto',
};

export default function CategoryNavigation({ items, activeHref }: { items: CategoryNavigationItem[]; activeHref?: string }) {
  return (
    <nav
      aria-label="Navegação da categoria"
      data-testid="category-navigation"
      className="no-scrollbar mx-auto flex max-w-[1280px] snap-x snap-mandatory gap-1.5 overflow-x-auto px-4 py-1 sm:px-6 md:snap-none md:gap-2 md:py-3"
    >
      {items.map(({ label, href }) => (
        <Link
          key={href}
          href={href}
          aria-label={label}
          aria-current={href === activeHref ? 'page' : undefined}
          className={cn(
            "flex h-11 min-h-11 basis-[calc(33.333%_-_4px)] shrink-0 snap-start items-center justify-center whitespace-nowrap rounded-lg border px-1.5 py-1 text-center text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 md:h-auto md:min-h-11 md:basis-auto md:rounded-xl md:px-4 md:py-2 md:text-sm",
            href === activeHref
              ? "border-blue-900 bg-blue-900 text-white md:border-slate-200 md:bg-white md:text-slate-700"
              : "border-slate-200 text-slate-700 hover:border-blue-300 hover:text-blue-700"
          )}
        >
          <span aria-hidden="true" className="md:hidden">
            {MOBILE_LABELS[label] || label}
          </span>
          <span className="hidden md:inline">{label}</span>
        </Link>
      ))}
    </nav>
  );
}
