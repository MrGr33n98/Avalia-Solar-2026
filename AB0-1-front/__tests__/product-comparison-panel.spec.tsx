import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ProductComparisonPanel, specificationGroup, specificationText, warrantyMilestones } from '@/components/products/ProductComparisonPanel';
import { productsApiSafe } from '@/lib/api-client';

jest.mock('@/lib/api-client', () => ({ productsApiSafe: { compare: jest.fn() } }));
jest.mock('@/lib/analytics/lazy', () => ({ track: jest.fn() }));
jest.mock('@/components/favorites/FavoriteButton', () => ({ FavoriteButton: ({ favoritableId }: { favoritableId: number }) => <button aria-label={'Favorite ' + favoritableId} /> }));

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
    expect(accordion).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('450')).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getByText('Não informado')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Potência nominal/ }));
    expect(screen.getByText('Condições de medição não comprovadas')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Diferenças validadas' }));
    expect(screen.queryByText('450')).not.toBeInTheDocument();
  });
});


describe('marketplace visual and empty-state contract', () => {
  it('renders two visual identities and a useful overview even without technical specifications', async () => {
    (productsApiSafe.compare as jest.Mock).mockResolvedValue({
      products: [
        { id: 1, name: 'Equipamento A', image_url: 'https://example.com/a.png', brand: { id: 10, name: 'Marca A', slug: 'a', initials: 'MA' } },
        { id: 2, name: 'Equipamento B' }
      ], comparison_mode: 'unresolved', presentation_rows: [], comparisons: [], non_comparable: []
    });
    render(<ProductComparisonPanel ids={[1, 2]} />);
    expect(await screen.findByRole('img', { name: 'Equipamento A' })).toHaveAttribute('src', 'https://example.com/a.png');
    expect(screen.getByRole('img', { name: 'Imagem indisponível' })).toBeInTheDocument();
    expect(screen.getByText('MA')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Favorite 1' })).toBeInTheDocument();
    expect(screen.getByText('Especificações técnicas ainda não informadas para esta seleção.')).toBeInTheDocument();
    expect(screen.getByText('Visão geral')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Diferenças validadas' }));
    expect(screen.getByText('Nenhuma diferença validada.')).toBeInTheDocument();
  });

  it('omits empty criterion column, warns on category mismatch, and exposes brand fallback, coverage, and quick replace', async () => {
    const onReplace = jest.fn();
    (productsApiSafe.compare as jest.Mock).mockResolvedValue({
      products: [
        {
          id: 1,
          name: 'Kit Solar 5kWp',
          categories: [{ id: 10, name: 'Kits Solares' }],
          brand: { id: 10, name: 'SunTech', slug: 'suntech', initials: 'ST' },
        },
        {
          id: 2,
          name: 'Inversor 5kW',
          categories: [{ id: 20, name: 'Inversores' }],
        },
      ],
      comparison_mode: 'unresolved',
      presentation_rows: [],
      comparisons: [],
      non_comparable: [],
    });
    render(<ProductComparisonPanel ids={[1, 2]} onReplace={onReplace} />);
    expect(await screen.findByText('Equipamentos de categorias ou famílias diferentes')).toBeInTheDocument();
    expect(screen.getByText('Fabricante não informado')).toBeInTheDocument();
    expect(screen.getAllByText('Ficha técnica pendente')).toHaveLength(2);
    expect(screen.queryByText('Critério')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Substituir Kit Solar 5kWp' })).toBeInTheDocument();
    expect(screen.getByTestId('comparison-footer')).toBeInTheDocument();
  });
});


describe('technical discovery defaults', () => {
  it('prioritizes reported values, hides empty criteria until requested and supports independent groups', async () => {
    (productsApiSafe.compare as jest.Mock).mockResolvedValue({
      products: [{ id: 1, name: 'A' }, { id: 2, name: 'B' }],
      comparisons: [], non_comparable: [],
      presentation_rows: [
        { key: 'certificacoes', label: 'Certificações', type: 'string', values: [{ product_id: 1, value: null }, { product_id: 2, value: null }] },
        { key: 'peso_kg', label: 'Peso', type: 'decimal', values: [{ product_id: 1, value: '31.1' }, { product_id: 2, value: 0 }] },
        { key: 'potencia_wp', label: 'Potência nominal', type: 'integer', values: [{ product_id: 1, value: '660.0' }, { product_id: 2, value: 650 }] },
      ],
    });
    render(<ProductComparisonPanel ids={[1, 2]} />);
    const power = await screen.findByRole('button', { name: /Potência e eficiência/ });
    expect(power).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('660')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Outras especificações/ })).not.toBeInTheDocument();
    const dimensions = screen.getByRole('button', { name: /Dimensões e construção/ });
    fireEvent.click(dimensions);
    expect(power).toHaveAttribute('aria-expanded', 'true');
    expect(dimensions).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('31,1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Mostrar critérios sem valores' }));
    expect(screen.getByRole('button', { name: /Outras especificações/ })).toBeInTheDocument();
  });
});
