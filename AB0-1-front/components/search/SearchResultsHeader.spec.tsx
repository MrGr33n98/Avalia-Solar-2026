import { render, screen } from '@testing-library/react';
import { SearchResultsHeader } from './SearchResultsHeader';

describe('SearchResultsHeader', () => {
  it('shows the complete company count and hides irrelevant price sorting in company search', () => {
    render(
      <SearchResultsHeader
        query=""
        companiesCount={473}
        productsCount={0}
        reviewsCount={0}
        sort="relevance"
        onSortChange={jest.fn()}
        showPriceSort={false}
      />
    );
    expect(screen.getByText(/473 empresas encontradas/)).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Menor preço' })).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Melhor avaliação' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Ordenar resultados' })).toHaveClass('text-[16px]', 'md:text-sm');
  });

  it('shows only the active result count and keeps filters beside sorting', () => {
    render(
      <SearchResultsHeader
        query=""
        companiesCount={1379}
        productsCount={12}
        reviewsCount={0}
        sort="relevance"
        activeTab="companies"
        showPriceSort={false}
        onSortChange={jest.fn()}
        filtersControl={<button>Filtros</button>}
      />
    );
    expect(screen.getByText('1.379 empresas encontradas')).toBeInTheDocument();
    expect(screen.queryByText(/12 produtos encontrados/)).not.toBeInTheDocument();
    expect(screen.queryByText(/0 avaliações/)).not.toBeInTheDocument();
    const toolbar = screen.getByTestId('search-results-toolbar');
    expect(toolbar).toContainElement(screen.getByRole('combobox'));
    expect(toolbar).toContainElement(screen.getByRole('button', { name: 'Filtros' }));
  });
});
