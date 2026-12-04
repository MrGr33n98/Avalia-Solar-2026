import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { useAuth } from '@/contexts/AuthContext';
import { favoritesApi } from '@/lib/api/favorites';
import { FavoriteButton } from '@/components/favorites/FavoriteButton';

jest.mock('@/components/i18n/useSearchCopy', () => ({
  useSearchCopy: () => (value: string) => value,
}));

jest.mock('@/contexts/AuthContext', () => ({
  useAuth: jest.fn(),
}));

jest.mock('@/lib/api/favorites', () => ({
  favoritesApi: {
    status: jest.fn(),
    create: jest.fn(),
    removeByItem: jest.fn(),
  },
}));

jest.mock('@/lib/analytics/lazy', () => ({
  track: jest.fn(),
}));

jest.mock('sonner', () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

describe('FavoriteButton', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useAuth as jest.Mock).mockReturnValue({ isAuthenticated: true });
    (favoritesApi.status as jest.Mock).mockResolvedValue({ favorites: { '42': false } });
    (favoritesApi.create as jest.Mock).mockResolvedValue({ id: 7 });
    (favoritesApi.removeByItem as jest.Mock).mockResolvedValue(undefined);
  });

  it('carrega do backend se o detalhe solicita estado persistido', async () => {
    (favoritesApi.status as jest.Mock).mockResolvedValue({ favorites: { '42': true } });

    render(
      <FavoriteButton
        favoritableType="Product"
        favoritableId={42}
        loadStatusOnMount
      />
    );

    expect(await screen.findByRole('button', { name: 'Remover dos favoritos' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(favoritesApi.status).toHaveBeenCalledWith('Product', [42]);
  });

  it('persiste a alteração no endpoint autenticado antes de concluir a ação', async () => {
    render(
      <FavoriteButton
        favoritableType="Product"
        favoritableId={42}
        loadStatusOnMount
      />
    );

    const button = await screen.findByRole('button', { name: 'Adicionar aos favoritos' });
    await waitFor(() => expect(button).not.toBeDisabled());
    fireEvent.click(button);

    await waitFor(() => expect(favoritesApi.create).toHaveBeenCalledWith('Product', 42));
  });
  it('não remove o card se a API falhar', async () => {
    (favoritesApi.status as jest.Mock).mockResolvedValue({ favorites: { '42': true } });
    (favoritesApi.removeByItem as jest.Mock).mockRejectedValueOnce(new Error('offline'));
    const onChange = jest.fn();
    render(<FavoriteButton favoritableType="Product" favoritableId={42} initialFavorited onChange={onChange} />);
    const button = screen.getByRole('button', { name: 'Remover dos favoritos' });
    await waitFor(() => expect(button).not.toBeDisabled());
    fireEvent.click(button);
    await waitFor(() => expect(favoritesApi.removeByItem).toHaveBeenCalledWith('Product', 42));
    await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'true'));
    expect(onChange).not.toHaveBeenCalled();
  });
});
