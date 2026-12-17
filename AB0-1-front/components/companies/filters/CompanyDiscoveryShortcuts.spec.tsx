import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import type { CategoryTreeNode } from '@/hooks/useCategoriesTree';
import {
  CompanyDiscoveryShortcuts,
  resolveDiscoveryShortcuts,
  toggleDiscoveryCategories,
} from './CompanyDiscoveryShortcuts';

function category(id: number, slug: string, children: CategoryTreeNode[] = []): CategoryTreeNode {
  return { id, slug, name: slug, parent_id: null, companies_count: 1, products_count: 0, children };
}

const categories = [
  category(1, 'energia-solar', [
    category(11, 'instaladores-energia-solar'),
    category(12, 'paineis-solares'),
    category(13, 'inversores-solares'),
    category(14, 'baterias-armazenamento'),
    category(15, 'financiamento-energia-solar'),
    category(16, 'monitoramento-operacao-manutencao'),
  ]),
  category(2, 'mobilidade-eletrica', [
    category(17, 'carregadores-comerciais'),
    category(18, 'carregadores-residenciais'),
  ]),
];

describe('CompanyDiscoveryShortcuts', () => {
  it('resolves actual nested category IDs and both EV charger categories', () => {
    expect(resolveDiscoveryShortcuts(categories).map(item => item.ids)).toEqual(
      [[11], [12], [13], [14], [17, 18], [15], [16]],
    );
  });

  it('keeps existing category filters, toggles complete groups and deduplicates IDs', () => {
    expect(toggleDiscoveryCategories([99, 17], [17, 18])).toEqual([17, 18, 99]);
    expect(toggleDiscoveryCategories([17, 18, 99], [17, 18])).toEqual([99]);
    expect(toggleDiscoveryCategories([99], [])).toEqual([99]);
  });

  it('renders eight controls in a shared scrollable single-row grid', () => {
    render(<CompanyDiscoveryShortcuts categories={categories} selectedIds={[]} onChange={jest.fn()} onOpenAll={jest.fn()} />);
    expect(screen.getAllByRole('button')).toHaveLength(8);
    expect(screen.getByTestId('company-discovery-grid')).toHaveClass('grid-cols-8');
    expect(screen.getByTestId('company-discovery-scroll')).toHaveClass('overflow-x-auto');
    for (const button of screen.getAllByRole('button')) {
      expect(button).toHaveClass('whitespace-nowrap', 'h-11');
    }
  });

  it('applies real category IDs, reflects external selection, and opens the existing picker', () => {
    const onChange = jest.fn();
    const onOpenAll = jest.fn();
    const { rerender } = render(<CompanyDiscoveryShortcuts categories={categories} selectedIds={[99, 17]} onChange={onChange} onOpenAll={onOpenAll} />);
    expect(screen.getByRole('button', { name: 'Carregadores EV' })).toHaveAttribute('aria-pressed', 'mixed');
    fireEvent.click(screen.getByRole('button', { name: 'Carregadores EV' }));
    expect(onChange).toHaveBeenCalledWith([17, 18, 99]);
    rerender(<CompanyDiscoveryShortcuts categories={categories} selectedIds={[17, 18, 99]} onChange={onChange} onOpenAll={onOpenAll} pickerOpen />);
    expect(screen.getByRole('button', { name: 'Carregadores EV' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Carregadores EV' }));
    expect(onChange).toHaveBeenLastCalledWith([99]);
    fireEvent.click(screen.getByRole('button', { name: 'Ver todas' }));
    expect(onOpenAll).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Ver todas' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('does not invent category IDs when the taxonomy is unavailable', () => {
    const onChange = jest.fn();
    render(<CompanyDiscoveryShortcuts categories={[]} selectedIds={[]} onChange={onChange} onOpenAll={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Instaladores' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Ver todas' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Instaladores' }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('prevents overlapping filter updates during a route transition', () => {
    render(<CompanyDiscoveryShortcuts categories={categories} selectedIds={[]} onChange={jest.fn()} onOpenAll={jest.fn()} pending />);
    expect(screen.getByRole('button', { name: 'Painéis solares' })).toBeDisabled();
  });
});
