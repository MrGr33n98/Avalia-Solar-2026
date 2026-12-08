import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ProductComparisonPanel, specificationGroup, specificationText, warrantyMilestones } from '@/components/products/ProductComparisonPanel';
import { productsApiSafe } from '@/lib/api-client';

jest.mock('@/lib/api-client', () => ({ productsApiSafe: { compare: jest.fn() } }));
jest.mock('@/lib/analytics/lazy', () => ({ track: jest.fn() }));

describe('ProductComparisonPanel', () => {
  it('formats missing values without inventing zero and groups technical specifications', () => {
    expect(specificationText(null)).toBe('Não informado');
    expect(specificationText(false)).toBe('Não');
    expect(specificationText(0)).toBe('0');
    expect(specificationGroup('garantia_produto_anos')).toBe('Garantias e durabilidade');
    expect(specificationGroup('temp_coef_pct')).toBe('Desempenho térmico');
  });
  it('accepts only explicit valid warranty milestones without extrapolation', () => {
    expect(warrantyMilestones([{ year: 15, retained_power_pct: '90' }, { year: 30, retained_power_pct: '87.4' }])).toEqual([
      { year: 15, retained_power_pct: 90 }, { year: 30, retained_power_pct: 87.4 }
    ]);
    expect(warrantyMilestones([{ year: 15, retained_power_pct: 90 }, { year: 30, retained_power_pct: 95 }])).toEqual([]);
  });

  it('shows descriptive values on expansion and excludes unvalidated differences', async () => {
    (productsApiSafe.compare as jest.Mock).mockResolvedValue({
      products: [{ id: 1, name: 'Painel A' }, { id: 2, name: 'Painel B' }],
      comparisons: [],
      non_comparable: [{
        key: 'potencia_wp', label: 'Potência nominal', type: 'integer', unit: 'Wp',
        reason: 'conditions_unverified',
        values: [{ product_id: 1, value: 450, unit: 'Wp' }, { product_id: 2, value: null, unit: 'Wp' }]
      }]
    });
    render(<ProductComparisonPanel ids={[1, 2]} />);
    await waitFor(() => expect(productsApiSafe.compare).toHaveBeenCalledWith([1, 2]));
    const accordion = await screen.findByRole('button', { name: /Potência e eficiência/ });
    expect(accordion).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(accordion);
    expect(screen.getByText('450')).toBeInTheDocument();
    expect(screen.getByText('Não informado')).toBeInTheDocument();
    expect(screen.getByText('Condições de medição não comprovadas')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Diferenças validadas' }));
    expect(screen.queryByText('450')).not.toBeInTheDocument();
  });
});
