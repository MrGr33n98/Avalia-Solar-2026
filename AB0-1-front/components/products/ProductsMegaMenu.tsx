'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useRef } from 'react';
import { ArrowRight, BadgeCheck, CircleAlert } from 'lucide-react';

import { CategoryIcon } from '@/components/categories/CategoryIcon';
import { useCatalogUi } from '@/components/i18n/useCatalogUi';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { usePublicNavigationCopy } from '@/components/i18n/usePublicNavigationCopy';
import { track } from '@/lib/analytics/lazy';
import { localeFromPath, publicNavigationPath } from '@/lib/i18n/routes';
import {
  resolveQuickProductCategories,
  type QuickProductCategoryKey,
} from '@/lib/products/quick-product-categories';
import { cn } from '@/lib/utils';
import { useProductNavigation, type ProductNavigationBrand } from '@/hooks/useProductNavigation';

export const PRODUCT_MENU_VERSION = 'v1';
const MAX_CATEGORY_ITEMS = 8;

interface ProductsMegaMenuProps {
  id: string;
  isOpen: boolean;
  onClose: () => void;
  onNavigate: () => void;
}

interface MenuCategoryItem {
  id: number;
  slug: string | null;
  name: string;
  imageSrc: string | null;
  count: number;
}

export function ProductsMegaMenu({ id, isOpen, onClose, onNavigate }: ProductsMegaMenuProps) {
  const pathname = usePathname();
  const { locale } = useLocale();
  const t = usePublicNavigationCopy();
  const catalogLabels = useCatalogUi();
  const { data, status, retry } = useProductNavigation(isOpen);
  const publicPath = (path: string) => publicNavigationPath(path, localeFromPath(pathname));

  const registryLabels: Record<QuickProductCategoryKey, string> = {
    paineis: catalogLabels.railPanels,
    inversores: catalogLabels.railInverters,
    baterias: catalogLabels.railBatteries,
    estruturas: catalogLabels.railMountingFull,
    carregadores: catalogLabels.railChargersFull,
    cabos: catalogLabels.railCablesFull,
    microinversores: catalogLabels.railMicroinverters,
    kits: catalogLabels.railKits,
  };

  // Registro visual primeiro (ícones canônicos); depois categorias reais restantes por volume.
  // Somente IDs vindos do backend: categoria sem ID real não vira link.
  const categories = useMemo<MenuCategoryItem[]>(() => {
    const backend = data?.categories ?? [];
    const resolved = resolveQuickProductCategories(backend, 'navbar').flatMap((item) => {
      if (item.categoryId === null) return [];
      const source = backend.find((category) => category.id === item.categoryId);
      return [
        {
          id: item.categoryId,
          slug: source?.slug ?? source?.seo_url ?? null,
          name: registryLabels[item.key],
          imageSrc: item.imageSrc,
          count: item.count ?? 0,
        },
      ];
    });
    const used = new Set(resolved.map((item) => item.id));
    const rest = backend
      .filter((category) => !used.has(category.id) && category.products_count > 0)
      .sort((a, b) => b.products_count - a.products_count)
      .map((category) => ({
        id: category.id,
        slug: category.slug ?? category.seo_url ?? null,
        name: category.name,
        imageSrc: null,
        count: category.products_count,
      }));
    return [...resolved, ...rest].slice(0, MAX_CATEGORY_ITEMS);
    // registryLabels muda apenas com o idioma
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, catalogLabels]);

  const brands = data?.brands ?? [];
  const hasBrands = status === 'ready' && brands.length > 0;

  const baseEvent = {
    source: 'desktop_navbar',
    surface: 'webapp',
    locale,
    menu_version: PRODUCT_MENU_VERSION,
  };

  // Uma impressão por abertura efetiva do menu.
  const viewedRef = useRef(false);
  useEffect(() => {
    if (!isOpen) {
      viewedRef.current = false;
      return;
    }
    if (viewedRef.current) return;
    viewedRef.current = true;
    track('product_menu_viewed', baseEvent);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const countLabel = (count: number) =>
    count === 1 ? t('1 produto') : t('{count} produtos', { count });

  const handleCategoryClick = (item: MenuCategoryItem) => {
    track('product_category_clicked', {
      ...baseEvent,
      category_id: item.id,
      category_slug: item.slug ?? undefined,
    });
    onNavigate();
  };

  const handleBrandClick = (brand: ProductNavigationBrand) => {
    track('product_brand_clicked', {
      ...baseEvent,
      brand_id: brand.id,
      brand_slug: brand.slug,
      brand_featured: brand.featured,
      partner_tier: brand.partnerTier ?? undefined,
    });
    onNavigate();
  };

  const handleCatalogClick = () => {
    track('product_catalog_clicked', baseEvent);
    onNavigate();
  };

  return (
    <div
      id={id}
      role="region"
      aria-label={t('Produtos')}
      data-testid="products-mega-menu"
      // pt-1.5 transparente mantém o ponteiro dentro da área do menu entre gatilho e painel.
      className={cn(
        'absolute right-0 top-full z-50 pt-1.5',
        'w-[min(560px,calc(100vw-32px))] xl:w-[min(760px,calc(100vw-32px))]'
      )}
    >
      <div className="rounded-2xl border border-slate-200 bg-white shadow-[0_12px_32px_rgba(15,23,42,0.10),0_2px_6px_rgba(15,23,42,0.06)]">
        <div className="flex items-baseline justify-between gap-3 px-4 pb-2 pt-4">
          <p className="text-sm font-bold tracking-[-0.01em] text-slate-950">
            {t('Equipamentos solares')}
          </p>
          <p className="truncate text-xs text-slate-500">
            {t('Compare especificações e fornecedores')}
          </p>
        </div>

        <div
          className={cn('grid gap-4 px-4 pb-3', hasBrands && 'xl:grid-cols-[minmax(0,1fr)_208px]')}
        >
          {status === 'error' ? (
            <div
              role="status"
              className="flex items-center gap-3 rounded-xl border border-slate-200 p-4"
            >
              <CircleAlert className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-slate-900">
                  {t('Não foi possível carregar as categorias agora.')}
                </p>
                <p className="text-xs text-slate-600">
                  {t('O catálogo completo continua disponível.')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void retry()}
                className="h-10 shrink-0 rounded-lg px-3 text-[13px] font-semibold text-brand-blue hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
              >
                {t('Tentar novamente')}
              </button>
            </div>
          ) : status !== 'ready' ? (
            <div
              aria-busy="true"
              aria-label={t('Carregando categorias de produtos')}
              data-testid="products-mega-menu-loading"
              className="grid grid-cols-2 gap-2 xl:grid-cols-3"
            >
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="flex h-[68px] items-center gap-3 px-3">
                  <div className="h-11 w-11 shrink-0 animate-pulse rounded-xl bg-slate-100" />
                  <div className="h-3 flex-1 animate-pulse rounded-md bg-slate-200" />
                </div>
              ))}
            </div>
          ) : categories.length === 0 ? (
            <p
              role="status"
              className="rounded-xl border border-slate-200 p-4 text-[13px] text-slate-600"
            >
              {t('Nenhuma categoria de produto publicada ainda.')}
            </p>
          ) : (
            <ul
              className={cn('grid grid-cols-2 gap-2', !hasBrands && 'xl:grid-cols-3')}
              data-testid="products-mega-menu-categories"
            >
              {categories.map((item) => (
                <li key={item.id} className="min-w-0">
                  <Link
                    href={publicPath(`/products?category_id=${item.id}`)}
                    onClick={() => handleCategoryClick(item)}
                    className="flex h-[68px] items-center gap-3 rounded-xl border border-transparent px-3 transition-colors hover:border-slate-200 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
                  >
                    {item.imageSrc ? (
                      <Image
                        src={item.imageSrc}
                        alt=""
                        width={44}
                        height={44}
                        className="h-11 w-11 shrink-0 object-contain"
                      />
                    ) : (
                      <CategoryIcon
                        slug={item.slug}
                        name={item.name}
                        size={44}
                        className="shrink-0"
                      />
                    )}
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-[13px] font-semibold text-slate-900">
                        {item.name}
                      </span>
                      <span className="truncate text-[11px] text-slate-500">
                        {countLabel(item.count)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {hasBrands ? (
            <section
              aria-labelledby={`${id}-brands`}
              className="border-t border-slate-100 pt-3 xl:border-l xl:border-t-0 xl:pl-4 xl:pt-0"
            >
              <p id={`${id}-brands`} className="mb-1.5 text-xs font-semibold text-slate-500">
                {t('Marcas')}
              </p>
              <ul
                className="grid grid-cols-2 gap-1 xl:grid-cols-1"
                data-testid="products-mega-menu-brands"
              >
                {brands.map((brand) => (
                  <li key={brand.id} className="min-w-0">
                    <Link
                      href={publicPath(`/products?brand_id=${brand.id}`)}
                      onClick={() => handleBrandClick(brand)}
                      className="flex h-10 items-center gap-2 rounded-lg px-2 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
                    >
                      {brand.logoUrl ? (
                        // Logo do Active Storage: host varia por ambiente, então não passa pelo otimizador.
                        <Image
                          src={brand.logoUrl}
                          alt=""
                          width={28}
                          height={28}
                          unoptimized
                          className="h-7 w-7 shrink-0 rounded-md object-contain"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[10px] font-bold text-slate-600"
                        >
                          {brand.initials}
                        </span>
                      )}
                      <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-800">
                        {brand.name}
                      </span>
                      {brand.partnerTier === 'founding_partner' ? (
                        <span
                          title={t('Parceiro fundador')}
                          className="flex shrink-0 items-center text-brand-blue"
                        >
                          <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                          <span className="sr-only">{t('Parceiro fundador')}</span>
                        </span>
                      ) : (
                        <span className="shrink-0 text-[11px] text-slate-500">
                          {brand.productsCount}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
          <p className="truncate text-xs text-slate-500">
            {t('Categorias e marcas vêm do catálogo publicado')}
          </p>
          <Link
            href={publicPath('/products')}
            onClick={handleCatalogClick}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-brand-blue px-3.5 text-[13px] font-semibold text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2"
          >
            {t('Ver todos os produtos')}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
