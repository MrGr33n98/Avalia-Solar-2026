import { fireEvent, render, screen } from '@testing-library/react';
import { ProductsFilters } from './ProductsFilters';
import { Slider } from '@/components/ui/slider';
import { useCatalogUi } from '@/components/i18n/useCatalogUi';
import { catalogUi } from '@/lib/i18n/catalog-ui';

jest.mock('@/components/i18n/useCatalogUi');

describe('technical catalog filter controls', () => {
  beforeEach(() => {
    jest.mocked(useCatalogUi).mockReturnValue(catalogUi('pt-BR', true));
  });

  const props = {
    filters: { category: 'all', company: 'all', brand: 'all', priceRange: [0, 0] as [number, number], sort: 'relevance' },
    categories: [], companies: [], brands: [], maxPrice: 0,
    onFilterChange: jest.fn(), onClearFilters: jest.fn(),
    showSort: false, hideBrand: true,
  };
  const facet = { key: 'bifacial', label: 'Bifacial', type: 'boolean', product_type: 'solar.painel', options: [true, false], optionCounts: { true: 12, false: 3 } };

  it('uses an accessible checkbox, shows a real option count and toggles true/null', () => {
    const onSpecFilterChange = jest.fn();
    const { rerender } = render(<ProductsFilters {...props} specFiltersMeta={[facet]} onSpecFilterChange={onSpecFilterChange} />);
    const checkbox = screen.getByRole('checkbox', { name: /Bifacial/i });
    expect(checkbox).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('12')).toBeInTheDocument();
    fireEvent.click(checkbox);
    expect(onSpecFilterChange).toHaveBeenCalledWith('bifacial', true);
    rerender(<ProductsFilters {...props} specFiltersMeta={[facet]} onSpecFilterChange={onSpecFilterChange} activeSpecFilters={{ bifacial: true }} />);
    expect(screen.getByRole('checkbox', { name: /Bifacial/i })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('checkbox', { name: /Bifacial/i }));
    expect(onSpecFilterChange).toHaveBeenLastCalledWith('bifacial', null);
  });

  it('does not advertise a positive boolean facet with no positive options', () => {
    render(<ProductsFilters {...props} specFiltersMeta={[{ ...facet, options: [false] }]} />);
    expect(screen.queryByRole('checkbox', { name: /Bifacial/i })).not.toBeInTheDocument();
  });

  it('renders two independent controls for an interval and one for a scalar', () => {
    const { rerender } = render(<Slider value={[20, 80]} min={0} max={100} aria-label="Power" />);
    expect(screen.getAllByRole('slider')).toHaveLength(2);
    rerender(<Slider value={[50]} min={0} max={100} aria-label="Power" />);
    expect(screen.getAllByRole('slider')).toHaveLength(1);
  });
});
