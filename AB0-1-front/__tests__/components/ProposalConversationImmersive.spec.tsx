import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ProposalConversation } from '@/components/reviewer/proposals/ProposalConversation';
import { conversationsApi, type MarketplaceProposal } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  conversationsApi: {
    create: jest.fn(),
    getMessages: jest.fn(),
    sendMessage: jest.fn(),
  },
}));

jest.mock('@/lib/cable', () => ({
  isRealtimeEnabled: jest.fn(() => false),
  resolveCableUrl: jest.fn(() => 'ws://localhost:3001/cable'),
}));

jest.setTimeout(15000);

const proposal: MarketplaceProposal = {
  id: 1,
  reference: 'AS-2026-D00000001',
  status: 'sent',
  total_cents: 2500000,
  currency: 'BRL',
  created_at: '2026-10-06T12:00:00Z',
  company: { id: 10, name: 'Solar Top SC' },
  version: {
    id: 100,
    number: 1,
    status: 'published',
    title: 'Sistema 8kWp',
    total_cents: 2500000,
    currency: 'BRL',
    items: [],
    terms: [],
  },
};

const create = conversationsApi.create as jest.Mock;
const getMessages = conversationsApi.getMessages as jest.Mock;
const sendMessage = conversationsApi.sendMessage as jest.Mock;

async function renderReady(props: Partial<React.ComponentProps<typeof ProposalConversation>> = {}) {
  render(
    <ProposalConversation proposal={proposal} onBack={jest.fn()} onViewProposal={jest.fn()} {...props} />
  );
  await waitFor(() => expect(screen.getByPlaceholderText('Digite sua mensagem...')).toBeEnabled());
  return screen.getByPlaceholderText('Digite sua mensagem...') as HTMLTextAreaElement;
}

// Spec 034 — W3 (G-CHAT-01/02/04/05)
describe('ProposalConversation imersivo', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    create.mockResolvedValue({ id: 42, company_id: 10 });
    getMessages.mockResolvedValue([]);
  });

  it('usa textarea de 16 px no mobile e não tem altura fixa de 650 px', async () => {
    const composer = await renderReady();
    expect(composer.tagName).toBe('TEXTAREA');
    expect(composer).toHaveClass('text-base');
    const shell = screen.getByRole('region', { name: 'Conversa com Solar Top SC' });
    expect(shell.className).not.toMatch(/650px/);
    expect(screen.getByRole('log', { name: 'Histórico da conversa' })).toBeInTheDocument();
  });

  it('sugestões preenchem o rascunho e não enviam mensagem', async () => {
    const composer = await renderReady();
    fireEvent.click(screen.getByRole('button', { name: 'Tem desconto à vista?' }));
    expect(composer).toHaveValue('Tem desconto à vista?');
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it('não envia mensagens automáticas nem exibe selo de verificação sem dado real', async () => {
    await renderReady();
    expect(screen.queryByRole('button', { name: /Nova mensagem/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Empresa verificada|Verificada/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Ligar para empresa/ })).not.toBeInTheDocument();
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it('todo botão tem nome acessível (sem CTA decorativo)', async () => {
    await renderReady();
    for (const button of screen.getAllByRole('button')) {
      expect(button).toHaveAccessibleName();
    }
  });

  it('Enter envia no desktop; Shift+Enter e composição IME não enviam', async () => {
    sendMessage.mockResolvedValue({
      id: 7,
      body: 'Olá',
      created_at: new Date().toISOString(),
      sender_type: 'User',
      read_at: null,
    });
    const composer = await renderReady();

    fireEvent.change(composer, { target: { value: 'Olá' } });
    fireEvent.keyDown(composer, { key: 'Enter', shiftKey: true });
    fireEvent.keyDown(composer, { key: 'Enter', isComposing: true });
    expect(sendMessage).not.toHaveBeenCalled();

    fireEvent.keyDown(composer, { key: 'Enter' });
    await waitFor(() => expect(sendMessage).toHaveBeenCalledTimes(1));
    expect(sendMessage).toHaveBeenCalledWith(
      42,
      'Olá',
      expect.objectContaining({ client_message_id: expect.stringMatching(/^msg-/) })
    );
  });

  it('mantém a mensagem pendente quando a aba volta ao foco', async () => {
    let resolveSend: (value: unknown) => void = () => {};
    sendMessage.mockReturnValue(new Promise((resolve) => (resolveSend = resolve)));
    const composer = await renderReady();

    fireEvent.change(composer, { target: { value: 'Mensagem pendente' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar mensagem' }));
    expect(await screen.findByText('Mensagem pendente')).toBeInTheDocument();

    getMessages.mockResolvedValueOnce([
      { id: 1, body: 'Resposta da empresa', created_at: new Date().toISOString(), sender_type: 'Company', read_at: null },
    ]);
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(await screen.findByText('Resposta da empresa')).toBeInTheDocument();
    expect(screen.getByText('Mensagem pendente')).toBeInTheDocument();

    await act(async () => {
      resolveSend({
        id: 2,
        body: 'Mensagem pendente',
        created_at: new Date().toISOString(),
        sender_type: 'User',
        read_at: null,
      });
    });
    expect(screen.getAllByText('Mensagem pendente')).toHaveLength(1);
  });

  it('recusa anexos em formato não aceito pelo backend', async () => {
    await renderReady();
    const input = screen.getByTestId('proposal-chat-file-input');
    const file = new File(['x'], 'planilha.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    await act(async () => {
      fireEvent.change(input, { target: { files: [file] } });
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(/Formato não suportado/);
  });

  it('envia anexos aceitos com o mesmo client_message_id da mensagem', async () => {
    sendMessage.mockResolvedValue({
      id: 9,
      body: '',
      created_at: new Date().toISOString(),
      sender_type: 'User',
      read_at: null,
      attachments: [],
    });
    await renderReady();
    const file = new File(['%PDF'], 'conta-luz.pdf', { type: 'application/pdf' });
    await act(async () => {
      fireEvent.change(screen.getByTestId('proposal-chat-file-input'), { target: { files: [file] } });
    });
    expect(await screen.findByText('conta-luz.pdf')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Enviar mensagem' }));
    await waitFor(() => expect(sendMessage).toHaveBeenCalledTimes(1));
    const [, , options] = sendMessage.mock.calls[0];
    expect(options.attachments).toEqual([
      expect.objectContaining({ filename: 'conta-luz.pdf', content_type: 'application/pdf' }),
    ]);
  });
});
