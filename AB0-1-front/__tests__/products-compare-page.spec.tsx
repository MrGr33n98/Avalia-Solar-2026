import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import ProductsComparePage from '@/app/products/compare/page';
import { productsApiSafe, type ProductComparisonResponse } from '@/lib/api-client';

jest.mock('next/navigation', () => ({
  useSearchParams: jest.fn(),
}));

jest.mock('@/lib/api-client', () => ({
  productsApiSafe: {
    compare: jest.fn(),
  },
}));

const mockUseSearchParams = jest.requireMock('next/navigation').useSearchParams as jest.Mock;

describe('ProductsComparePage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseSearchParams.mockReturnValue(new URLSearchParams());
    (productsApiSafe.compare as jest.Mock).mockResolvedValue({
      products: [],
      comparisons: [],
      non_comparable: [],
    });
  });

  it('rejeita menos de dois IDs e não chama a API', () => {
    render(<ProductsComparePage />);

    fireEvent.change(screen.getByPlaceholderText(/IDs separados/), { target: { value: '42' } });
    fireEvent.click(screen.getByRole('button', { name: 'Comparar' }));

    expect(screen.getByRole('alert')).toHaveTextContent('dois a quatro');
    expect(productsApiSafe.compare).not.toHaveBeenCalled();
  });

  it('mostra explicitamente atributos sem condições de medição comprovadas', async () => {
    mockUseSearchParams.mockReturnValue(new URLSearchParams('ids=42,43'));
    const response: ProductComparisonResponse = {
      products: [
        { id: 42, name: 'Painel A' } as ProductComparisonResponse['products'][number],
        { id: 43, name: 'Painel B' } as ProductComparisonResponse['products'][number],
      ],
      comparisons: [],
      non_comparable: [
        {
          key: 'potencia_wp',
          label: 'Potência nominal',
          unit: 'Wp',
          type: 'integer',
          reason: 'conditions_unverified',
          values: [],
        },
      ],
    };
    (productsApiSafe.compare as jest.Mock).mockResolvedValue(response);

    render(<ProductsComparePage />);

    await waitFor(() => expect(productsApiSafe.compare).toHaveBeenCalledWith([42, 43]));
    expect(await screen.findByText(/As condições de medição não estão registradas/)).toBeInTheDocument();
    expect(screen.getByText(/Nenhuma especificação tem unidades e condições suficientes/)).toBeInTheDocument();
  });
});
