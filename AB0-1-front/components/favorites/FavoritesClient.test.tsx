import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { FavoritesClient } from './FavoritesClient';
import { useAuth } from '@/contexts/AuthContext';
import { favoritesApi } from '@/lib/api/favorites';

jest.mock('@/contexts/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('@/lib/api/favorites', () => ({ favoritesApi: { list: jest.fn() } }));
jest.mock('@/lib/analytics/lazy', () => ({ track: jest.fn() }));
jest.mock('./FavoritesGrid', () => ({
  FavoritesGrid: ({ favorites, layout }: { favorites: { id: number; item: { name: string } }[]; layout: string }) =>
    <div data-testid="favorites-results" data-layout={layout}>{favorites.map(f => <span key={f.id}>{f.item.name}</span>)}</div>,
}));

const mockAuth = useAuth as jest.Mock;
const mockList = favoritesApi.list as jest.Mock;
const response = (name: string, page = 1, total = 21) => ({
  data: [{ id: page, favoritable_type: 'Company', favorited_at: '2026-01-01', item: { id: page, name } }],
  meta: { total, page, per_page: 20, total_pages: Math.ceil(total / 20), by_type: { Company: total } },
});

describe('Favorites workspace', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.history.replaceState({}, '', '/favorites');
    mockAuth.mockReturnValue({ isAuthenticated: true, loading: false, user: { id: 1 } });
    mockList.mockImplementation(({ page }) => Promise.resolve(response('Empresa página ' + page, page)));
  });

  it('lists real API data and navigates beyond the first page', async () => {
    render(<FavoritesClient />);
    expect(await screen.findByText('Empresa página 1')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Todos 21' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Próxima' }));
    expect(await screen.findByText('Empresa página 2')).toBeInTheDocument();
    expect(mockList).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2, per_page: 20 }));
  });

  it('filters on the server, changes layout and clears stale account data', async () => {
    const { rerender } = render(<FavoritesClient />);
    await screen.findByText('Empresa página 1');
    fireEvent.click(screen.getByRole('tab', { name: 'Empresas 21' }));
    await waitFor(() => expect(mockList).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'Company', page: 1 })));
    await screen.findByText('Empresa página 1');
    fireEvent.click(screen.getByRole('button', { name: 'Grade' }));
    expect(screen.getByTestId('favorites-results')).toHaveAttribute('data-layout', 'grid');
    mockAuth.mockReturnValue({ isAuthenticated: true, loading: false, user: { id: 2 } });
    mockList.mockResolvedValue(response('Outra conta', 1, 1));
    rerender(<FavoritesClient />);
    expect(screen.queryByText('Empresa página 1')).not.toBeInTheDocument();
    expect(await screen.findByText('Outra conta')).toBeInTheDocument();
  });

  it('does not fetch private data as a visitor', () => {
    mockAuth.mockReturnValue({ isAuthenticated: false, loading: false, user: null });
    render(<FavoritesClient />);
    expect(screen.getByRole('link', { name: 'Entrar para ver meus favoritos' })).toBeInTheDocument();
    expect(mockList).not.toHaveBeenCalled();
  });
});
