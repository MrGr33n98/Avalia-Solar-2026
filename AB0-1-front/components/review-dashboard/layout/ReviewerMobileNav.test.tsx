import { render, screen } from '@testing-library/react';
import { ReviewerMobileNav } from './ReviewerMobileNav';

let mockPathname = '/review-dashboard/proposals';
let mockSearch = new URLSearchParams('proposal=7');

jest.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  useSearchParams: () => mockSearch,
}));

jest.mock('@/lib/mvp-reviews', () => ({
  REVIEWS_ONLY_MVP: true,
  BUYER_PROPOSALS_ENABLED: true,
}));

// Spec 034 — G-NAV-03: mudar só a query deve atualizar o item ativo.
describe('ReviewerMobileNav', () => {
  it('atualiza o item ativo quando apenas a query string muda', () => {
    const { rerender } = render(<ReviewerMobileNav />);
    expect(screen.getByRole('button', { name: /^Menu$/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('link', { name: /Perfil/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Avaliações/ })).not.toBeInTheDocument();
    expect(screen.getByTestId('reviewer-glass-nav').querySelectorAll('a')).toHaveLength(2);
    expect(screen.queryByRole('link', { name: /Propostas/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Chat/ })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: /Chat/ })).toHaveAttribute(
      'href',
      '/review-dashboard/proposals?proposal=7&view=conversation'
    );

    mockSearch = new URLSearchParams('proposal=7&view=conversation');
    rerender(<ReviewerMobileNav />);

    expect(screen.getByRole('link', { name: /Chat/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: /^Menu$/ })).not.toHaveAttribute('aria-current');
  });

  it('preserva o glass e a lente ativa na lista de mensagens', () => {
    mockPathname = '/chat';
    mockSearch = new URLSearchParams('');
    render(<ReviewerMobileNav />);
    expect(screen.getByTestId('reviewer-glass-nav')).toHaveClass('glass-surface', 'rounded-full');
    expect(screen.getByTestId('reviewer-nav-lens')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Chat/ })).toHaveAttribute('aria-current', 'page');
  });

  it('usa /chat quando não há proposta aberta', () => {
    mockPathname = '/review-dashboard';
    mockSearch = new URLSearchParams('');
    render(<ReviewerMobileNav />);
    expect(screen.getByRole('link', { name: /Chat/ })).toHaveAttribute('href', '/chat');
    expect(screen.getByRole('link', { name: /Início/ })).toHaveAttribute('aria-current', 'page');
  });
});
