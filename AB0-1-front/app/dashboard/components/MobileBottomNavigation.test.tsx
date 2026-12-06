import { fireEvent, render, screen } from '@testing-library/react';
import MobileBottomNavigation from './MobileBottomNavigation';

let mockKeyboardOpen = false;
jest.mock('@/hooks/useVirtualKeyboard', () => ({
  useVirtualKeyboard: () => ({ isKeyboardOpen: mockKeyboardOpen }),
}));
jest.mock('@/components/i18n/useDashboardCopy', () => ({
  useDashboardCopy: () => ({ t: (value: string) => value }),
}));

describe('Enterprise mobile glass navigation', () => {
  const onTabChange = jest.fn();
  const onOpenNavigation = jest.fn();
  const onLockedTabClick = jest.fn();
  const props = { activeTab: 'overview', onTabChange, onOpenNavigation, onLockedTabClick };

  beforeEach(() => {
    jest.clearAllMocks();
    mockKeyboardOpen = false;
  });

  it('preserves the floating glass appearance and active lens', () => {
    const { rerender } = render(<MobileBottomNavigation {...props} />);
    expect(screen.getByTestId('enterprise-glass-nav')).toHaveClass('glass-surface', 'rounded-full');
    expect(screen.getByTestId('enterprise-glass-nav')).toHaveStyle({ height: '64px' });
    for (const button of screen.getByTestId('enterprise-glass-nav').querySelectorAll('button')) {
      expect(button).toHaveClass('min-h-[44px]');
    }
    expect(screen.getByTestId('enterprise-glass-nav').querySelectorAll('button')).toHaveLength(4);
    expect(screen.queryByRole('button', { name: 'Avaliações' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Leads' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Início' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Início' })).toHaveClass('text-[hsl(var(--dashboard-nav-active-ink))]');
    fireEvent.click(screen.getByRole('button', { name: 'Mensagens' }));
    expect(onTabChange).toHaveBeenCalledWith('live-inbox');
    rerender(<MobileBottomNavigation {...props} activeTab="live-inbox" />);
    expect(screen.getByRole('button', { name: 'Mensagens' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('enterprise-nav-lens')).toHaveStyle({ left: '50%', width: '25%' });
    fireEvent.click(screen.getByRole('button', { name: 'Abrir todas as áreas' }));
    expect(onOpenNavigation).toHaveBeenCalledTimes(1);
  });

  it('uses the same contrast-safe ink for the active menu destination', () => {
    render(<MobileBottomNavigation {...props} activeTab="reviews" />);
    expect(screen.getByRole('button', { name: 'Abrir todas as áreas' })).toHaveClass('text-[hsl(var(--dashboard-nav-active-ink))]');
    expect(screen.getByTestId('enterprise-nav-lens')).toHaveStyle({ left: '75%', width: '25%' });
  });

  it('does not expose hidden destinations and routes locked items to the existing upgrade action', () => {
    render(<MobileBottomNavigation {...props} visibleTabIds={['overview', 'leads']} lockedTabIds={new Set(['leads'])} />);
    expect(screen.queryByRole('button', { name: 'Mensagens' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Leads' }));
    expect(onLockedTabClick).toHaveBeenCalledWith('leads');
    expect(onTabChange).not.toHaveBeenCalled();
  });

  it('hides navigation from interaction when the virtual keyboard is open', () => {
    mockKeyboardOpen = true;
    render(<MobileBottomNavigation {...props} />);
    expect(screen.getByTestId('enterprise-glass-nav')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('enterprise-glass-nav')).toHaveClass('pointer-events-none');
  });
});
