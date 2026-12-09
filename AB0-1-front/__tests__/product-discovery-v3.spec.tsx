import { fireEvent, render, screen } from '@testing-library/react';
import { CompactPagination, getPaginationRange } from '@/components/products/CompactPagination';
import { ProductsHeader } from '@/components/products/ProductsHeader';
import { ProductQuickFilters } from '@/components/products/ProductQuickFilters';
import { BANNER_PLACEMENTS, isHorizontalPlacement } from '@/lib/banners/placements';

jest.mock('@/components/banners/BannerSlot', () => ({
  BannerSlot: () => null,
}));

describe('Product Discovery V3 — CompactPagination (RC10 / T12)', () => {
  it('bounds pagination tokens to at most 7 items even for 992 pages (11,902+ records)', () => {
    expect(getPaginationRange(1, 992)).toEqual([1, 2, 'ellipsis', 992]);
    expect(getPaginationRange(500, 992)).toEqual([1, 'ellipsis', 499, 500, 501, 'ellipsis', 992]);
    expect(getPaginationRange(992, 992)).toEqual([1, 'ellipsis', 991, 992]);
    expect(getPaginationRange(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it('renders accessible page buttons and triggers page changes', () => {
    const onPageChange = jest.fn();
    render(<CompactPagination currentPage={50} totalPages={992} onPageChange={onPageChange} />);
    expect(screen.getByRole('button', { name: '50' })).toHaveAttribute('aria-current', 'page');
    fireEvent.click(screen.getByRole('button', { name: '992' }));
    expect(onPageChange).toHaveBeenCalledWith(992);
    fireEvent.click(screen.getByRole('button', { name: 'Página anterior' }));
    expect(onPageChange).toHaveBeenCalledWith(49);
  });
});

describe('Product Discovery V3 — ProductsHeader & QuickFilters (RC01)', () => {
  it('renders dynamic hero title, total count, functional search bar, and clear button', () => {
    const onChange = jest.fn();
    const onSubmit = jest.fn();
    render(
      <ProductsHeader
        searchQuery="AIKO"
        onSearchChange={onChange}
        onSearchSubmit={onSubmit}
        activeCategoryName="Painéis Solares"
        totalCount={11902}
      />
    );
    expect(screen.getByRole('heading', { name: 'Painéis Solares' })).toBeInTheDocument();
    expect(screen.getByText(/11\.902 equipamentos disponíveis/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Limpar busca' }));
    expect(onChange).toHaveBeenCalledWith('');
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(onSubmit).toHaveBeenCalledWith('AIKO');
  });

  it('toggles technology quick-filter pills', () => {
    const onSelect = jest.fn();
    render(<ProductQuickFilters activeQuery="TOPCon" onSelectTag={onSelect} />);
    const topcon = screen.getByRole('button', { name: 'TOPCon' });
    expect(topcon).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(topcon);
    expect(onSelect).toHaveBeenCalledWith('');
    fireEvent.click(screen.getByRole('button', { name: 'HJT' }));
    expect(onSelect).toHaveBeenCalledWith('HJT');
  });

  it('registers products_hero and products_category_top as horizontal banner placements', () => {
    expect(isHorizontalPlacement(BANNER_PLACEMENTS.PRODUCTS.HERO)).toBe(true);
    expect(isHorizontalPlacement(BANNER_PLACEMENTS.PRODUCTS.CATEGORY_TOP)).toBe(true);
  });
});

