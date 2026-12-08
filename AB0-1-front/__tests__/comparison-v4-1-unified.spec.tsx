import { fireEvent, render, screen } from '@testing-library/react';
import {
  INITIAL_COMPARISON_SNAPSHOT,
  transitionComparisonState,
} from '@/components/compare/core/comparison-state-machine';
import {
  comparisonModalWidthClass,
  getComparisonDockCopy,
} from '@/components/compare/core/comparison-tokens';
import { ComparisonDock } from '@/components/compare/dock/ComparisonDock';

const t = (key: string) => key;

describe('Unified Comparison V4.1 — State Machine (AC01–AC11, M14)', () => {
  it('separates minimize (visible restore pill) from close/dismiss (hidden without losing selection)', () => {
    let snap = transitionComparisonState(INITIAL_COMPARISON_SNAPSHOT, {
      type: 'SELECT_ITEM',
      count: 1,
    });
    expect(snap.state).toBe('compact');

    snap = transitionComparisonState(snap, { type: 'OPEN_MODAL', count: 2 });
    expect(snap.state).toBe('modal_open');

    const minimized = transitionComparisonState(snap, { type: 'MINIMIZE_MODAL' });
    expect(minimized.state).toBe('minimized');

    const dismissed = transitionComparisonState(snap, { type: 'CLOSE_MODAL' });
    expect(dismissed.state).toBe('dismissed');

    const restored = transitionComparisonState(minimized, { type: 'RESTORE', count: 2 });
    expect(restored.state).toBe('compact');
  });

  it('suspends and restores prior state when a competing surface opens', () => {
    let snap = transitionComparisonState(INITIAL_COMPARISON_SNAPSHOT, {
      type: 'SELECT_ITEM',
      count: 2,
    });
    snap = transitionComparisonState(snap, { type: 'EXPAND_DOCK' });
    expect(snap.state).toBe('expanded');

    snap = transitionComparisonState(snap, { type: 'SUSPEND' });
    expect(snap.state).toBe('suspended');

    snap = transitionComparisonState(snap, { type: 'RESUME', count: 2 });
    expect(snap.state).toBe('expanded');
  });
});

describe('Unified Comparison V4.1 — Tokens & Dynamic Copy', () => {
  it('computes adaptive WebApp modal widths by selection count (M13)', () => {
    expect(comparisonModalWidthClass(1)).toBe('sm:max-w-[440px]');
    expect(comparisonModalWidthClass(2)).toBe('sm:max-w-[880px]');
    expect(comparisonModalWidthClass(3)).toBe('sm:max-w-[1040px]');
    expect(comparisonModalWidthClass(4)).toBe('sm:max-w-[1200px]');
  });

  it('adapts dock copy by domain, count, and technical family', () => {
    expect(getComparisonDockCopy({ domain: 'product', count: 1 })).toMatchObject({
      title: '1 produto selecionado',
      ctaLabel: 'Adicionar',
    });
    expect(
      getComparisonDockCopy({ domain: 'product', count: 2, family: 'solar.inversor' })
    ).toMatchObject({
      title: '2 produtos selecionados',
      subtitle: 'Compare potência, MPPT e tecnologia',
      ctaLabel: 'Comparar agora',
    });
    expect(
      getComparisonDockCopy({ domain: 'product', count: 2, heterogeneous: true }).subtitle
    ).toBe('Consulte as características de cada equipamento');
    expect(getComparisonDockCopy({ domain: 'company', count: 2 })).toMatchObject({
      title: '2 empresas selecionadas',
      subtitle: 'Compare avaliações e serviços',
      ctaLabel: 'Comparar agora',
    });
  });
});

describe('Unified Comparison V4.1 — ComparisonDock', () => {
  const items = [
    { id: 1, name: 'Painel 550W', imageUrl: 'https://example.com/1.png', brandName: 'Marca A' },
    { id: 2, name: 'Inversor 5kW', imageUrl: 'https://example.com/2.png', brandName: 'Marca B' },
  ];

  it('renders contextual title, subtitle, primary CTA, and fires qualified impression once', () => {
    const originalIO = global.IntersectionObserver;
    let observerCallback: IntersectionObserverCallback | null = null;
    global.IntersectionObserver = jest.fn((cb: IntersectionObserverCallback) => {
      observerCallback = cb;
      return {
        observe: jest.fn(),
        unobserve: jest.fn(),
        disconnect: jest.fn(),
        takeRecords: jest.fn(() => []),
        root: null,
        rootMargin: '',
        thresholds: [0.5],
      } as unknown as IntersectionObserver;
    }) as unknown as typeof IntersectionObserver;

    try {
      const onCompare = jest.fn();
      const onImpression = jest.fn();
      render(
        <ComparisonDock
          domain="product"
          items={items}
          uiState="compact"
          catalogHref="/products"
          onCompare={onCompare}
          onExpandToggle={jest.fn()}
          onMinimize={jest.fn()}
          onRestore={jest.fn()}
          onDismiss={jest.fn()}
          onRemove={jest.fn()}
          onClear={jest.fn()}
          onImpression={onImpression}
          t={t}
        />
      );

      expect(screen.getByText('2 produtos selecionados')).toBeInTheDocument();
      expect(screen.getByText('Analise lado a lado')).toBeInTheDocument();
      expect(onImpression).toHaveBeenCalledTimes(0);

      // Simulate qualified visibility (>= 0.5)
      observerCallback?.(
        [{ isIntersecting: true, intersectionRatio: 0.8 } as IntersectionObserverEntry],
        {} as IntersectionObserver
      );
      expect(onImpression).toHaveBeenCalledTimes(1);

      const cta = screen.getByRole('button', { name: 'Comparar agora' });
      fireEvent.click(cta);
      expect(onCompare).toHaveBeenCalledTimes(1);
    } finally {
      global.IntersectionObserver = originalIO;
    }
  });

  it('renders minimized restore pill and hides completely when dismissed', () => {
    const onRestore = jest.fn();
    const { rerender } = render(
      <ComparisonDock
        domain="product"
        items={items}
        uiState="minimized"
        catalogHref="/products"
        onCompare={jest.fn()}
        onExpandToggle={jest.fn()}
        onMinimize={jest.fn()}
        onRestore={onRestore}
        onDismiss={jest.fn()}
        onRemove={jest.fn()}
        onClear={jest.fn()}
        t={t}
      />
    );

    const restoreBtn = screen.getByRole('button', { name: 'Restaurar comparação' });
    fireEvent.click(restoreBtn);
    expect(onRestore).toHaveBeenCalledTimes(1);

    rerender(
      <ComparisonDock
        domain="product"
        items={items}
        uiState="dismissed"
        catalogHref="/products"
        onCompare={jest.fn()}
        onExpandToggle={jest.fn()}
        onMinimize={jest.fn()}
        onRestore={onRestore}
        onDismiss={jest.fn()}
        onRemove={jest.fn()}
        onClear={jest.fn()}
        t={t}
      />
    );
    expect(screen.queryByTestId('product-comparison-dock')).not.toBeInTheDocument();
  });
});

