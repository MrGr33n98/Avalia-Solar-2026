import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ProductComparisonProvider, useProductComparison } from '@/contexts/ProductComparisonContext';
import { ProductComparisonToggle } from '@/components/products/ProductComparisonToggle';
import { PRODUCT_COMPARISON_STORAGE_KEY } from '@/lib/products/comparison-selection';

let mockPathname = '/products/1-a';
jest.mock('next/navigation', () => ({ usePathname: () => mockPathname }));
// The expensive dialog is a separate lazy surface; selection tests use the real provider and checkbox.
jest.mock('next/dynamic', () => ({ __esModule: true, default: () => () => null }));
jest.mock('@/components/i18n/useConversionUi', () => ({
  useConversionUi: () => ({ compare: 'Comparar', add: 'Adicionar {name}', remove: 'Remover {name}' })
}));

const products = [{ id: 1, name: 'A', status: 'active' }, { id: 2, name: 'B', status: 'active' },
  { id: 3, name: 'C', status: 'active' }, { id: 4, name: 'D', status: 'active' }, { id: 5, name: 'E', status: 'active' }];
function Probe() {
  const state = useProductComparison();
  return <>
    <output data-testid="dock">{state?.dockMode}</output>
    <button onClick={() => state?.setDockMode('minimized')}>Minimize</button>
    <button onClick={() => state?.setDockMode('expanded')}>Expand</button>
    <output data-testid="ids">{state?.items.map(item => item.id).join(',')}</output>
    <button onClick={() => state?.setOpen(true)}>Open modal</button>
    <output data-testid="open">{String(state?.open)}</output>
    <button onClick={() => state?.clear()}>Clear</button>
    <button onClick={() => state?.restoreIfEmpty([{ id: 1, name: "A" }])}>Undo</button>
  </>;
}

describe('product compare cross-surface', () => {
  beforeEach(() => { sessionStorage.clear(); mockPathname = '/products/1-a'; });

  it('selects on a direct product route, survives navigation, enables modal after two products, and restores on reload', async () => {
    const view = render(<ProductComparisonProvider enabled><ProductComparisonToggle product={products[0]} /><Probe /></ProductComparisonProvider>);
    const first = screen.getByRole('checkbox', { name: 'Adicionar A' });
    await waitFor(() => expect(first).toBeEnabled());
    fireEvent.click(first);
    expect(screen.getByTestId('ids')).toHaveTextContent('1');
    expect(screen.getByTestId('dock')).toHaveTextContent('compact');
    fireEvent.click(screen.getByRole('button', { name: 'Minimize' }));
    expect(screen.getByTestId('dock')).toHaveTextContent('minimized');
    expect(screen.getByTestId('ids')).toHaveTextContent('1');
    fireEvent.click(screen.getByRole('button', { name: 'Expand' }));
    expect(screen.getByTestId('dock')).toHaveTextContent('expanded');
    fireEvent.click(screen.getByRole('button', { name: 'Open modal' }));
    expect(screen.getByTestId('open')).toHaveTextContent('false');

    mockPathname = '/products/2-b';
    view.rerender(<ProductComparisonProvider enabled><ProductComparisonToggle product={products[1]} /><Probe /></ProductComparisonProvider>);
    expect(screen.getByTestId('ids')).toHaveTextContent('1');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Adicionar B' }));
    expect(screen.getByTestId('ids')).toHaveTextContent('1,2');
    fireEvent.click(screen.getByRole('button', { name: 'Open modal' }));
    expect(screen.getByTestId('open')).toHaveTextContent('true');
    await waitFor(() => expect(sessionStorage.getItem(PRODUCT_COMPARISON_STORAGE_KEY)).toContain('"id":2'));
    view.unmount();

    render(<ProductComparisonProvider enabled><ProductComparisonToggle product={products[0]} /><Probe /></ProductComparisonProvider>);
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Remover A' })).toBeChecked());
    expect(screen.getByTestId('ids')).toHaveTextContent('1,2');
    expect(screen.getByTestId('open')).toHaveTextContent('false');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Remover A' }));
    expect(screen.getByTestId('ids')).toHaveTextContent('2');
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByTestId('ids')).toBeEmptyDOMElement();
  });

  it('disables a fifth product and hides inactive products without checking company plan', async () => {
    render(<ProductComparisonProvider enabled>{products.map(product => <ProductComparisonToggle key={product.id} product={product} />)}
      <ProductComparisonToggle product={{ id: 6, name: 'Inactive', status: 'inactive' }} /><Probe /></ProductComparisonProvider>);
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Adicionar A' })).toBeEnabled());
    for (const name of ['A', 'B', 'C', 'D']) fireEvent.click(screen.getByRole('checkbox', { name: 'Adicionar ' + name }));
    expect(screen.getByRole('checkbox', { name: 'Adicionar E' })).toBeDisabled();
    expect(screen.queryByRole('checkbox', { name: 'Adicionar Inactive' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Remover A' }));
    expect(screen.getByRole('checkbox', { name: 'Adicionar E' })).toBeEnabled();
  });

  it('restores a cleared selection without overwriting a new selection', async () => {
    render(<ProductComparisonProvider enabled><ProductComparisonToggle product={products[1]} /><Probe /></ProductComparisonProvider>);
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Adicionar B' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByTestId('ids')).toHaveTextContent('1');
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Adicionar B' }));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByTestId('ids')).toHaveTextContent('2');
  });

  it('keeps the rollout flag off as a rollback path', () => {
    render(<ProductComparisonProvider enabled={false}><ProductComparisonToggle product={products[0]} /></ProductComparisonProvider>);
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });
});
