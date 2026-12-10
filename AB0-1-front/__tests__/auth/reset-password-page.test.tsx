import { StrictMode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import ResetPasswordPage from '@/app/reset-password/page';

// O Next 14.1+ sincroniza window.history.replaceState com o router e entrega um novo
// URLSearchParams após a limpeza do fragmento; o mock reproduz essa troca de identidade.
let currentParams = new URLSearchParams();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => currentParams,
}));
jest.mock('@/components/i18n/useAuthCopy', () => {
  const t = (source: string) => source;
  return { useAuthCopy: () => ({ locale: 'pt-BR', t }) };
});
jest.mock('@/lib/api-config', () => ({
  buildApiUrl: (path: string) => `https://api.test/${path}`,
}));
jest.mock('@/lib/api', () => ({ setAuthSessionHint: jest.fn() }));
jest.mock('@/lib/realtime-auth', () => ({ setRealtimeAuthToken: jest.fn() }));

const TOKEN = 'Ab1_-xYz9';

function visit(url: string) {
  window.history.replaceState({}, '', url);
  currentParams = new URLSearchParams(window.location.search);
}

describe('ResetPasswordPage — token no fragmento', () => {
  beforeEach(() => {
    (global as unknown as { fetch: jest.Mock }).fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ message: 'ok' }),
    });
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('mantém o token extraído quando o efeito roda de novo (StrictMode) e remove o fragmento', async () => {
    visit(`/reset-password#token=${TOKEN}`);
    render(
      <StrictMode>
        <ResetPasswordPage />
      </StrictMode>
    );

    expect(await screen.findByLabelText('Nova Senha')).toBeInTheDocument();
    expect(
      screen.queryByText('Token não encontrado. Verifique o link no email.')
    ).not.toBeInTheDocument();
    expect(window.location.hash).toBe('');
  });

  it('mantém o token quando searchParams muda de identidade após a limpeza da URL', async () => {
    visit(`/reset-password#token=${TOKEN}`);
    const { rerender } = render(<ResetPasswordPage />);
    await screen.findByLabelText('Nova Senha');

    currentParams = new URLSearchParams(window.location.search);
    rerender(<ResetPasswordPage />);

    expect(screen.getByLabelText('Nova Senha')).toBeInTheDocument();
    expect(
      screen.queryByText('Token não encontrado. Verifique o link no email.')
    ).not.toBeInTheDocument();
  });

  it('envia o token decodificado no header Authorization', async () => {
    visit(`/reset-password#token=${encodeURIComponent(TOKEN)}`);
    render(<ResetPasswordPage />);

    fireEvent.change(await screen.findByLabelText('Nova Senha'), {
      target: { value: 'NovaSenha123' },
    });
    fireEvent.change(screen.getByLabelText('Confirmar Nova Senha'), {
      target: { value: 'NovaSenha123' },
    });
    fireEvent.submit(screen.getByLabelText('Nova Senha').closest('form') as HTMLFormElement);

    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    const [, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(init.headers.Authorization).toBe(`Bearer ${TOKEN}`);
  });

  it('bloqueia token na query string e limpa a URL', async () => {
    visit(`/reset-password?token=${TOKEN}`);
    render(<ResetPasswordPage />);

    expect(
      await screen.findByText('Link inválido. Por favor, use o link enviado por email.')
    ).toBeInTheDocument();
    expect(window.location.search).toBe('');
  });

  it('sem fragmento mostra erro de token ausente', async () => {
    visit('/reset-password');
    render(<ResetPasswordPage />);

    expect(
      await screen.findByText('Token não encontrado. Verifique o link no email.')
    ).toBeInTheDocument();
  });
});
