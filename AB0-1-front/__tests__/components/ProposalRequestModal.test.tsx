import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ProposalRequestModal } from '@/components/reviewer/proposals/ProposalRequestModal';
import { leadsApiSafe } from '@/lib/api-client';

jest.mock('@/lib/api-client', () => ({
  leadsApiSafe: { create: jest.fn() },
}));

const create = leadsApiSafe.create as jest.Mock;

// Spec 034 — G-REQ-01/G-REQ-02
describe('ProposalRequestModal', () => {
  beforeEach(() => create.mockReset());

  const renderModal = (props: Partial<React.ComponentProps<typeof ProposalRequestModal>> = {}) =>
    render(<ProposalRequestModal isOpen onClose={jest.fn()} {...props} />);

  const send = () => fireEvent.click(screen.getByRole('button', { name: 'Enviar solicitação' }));

  it('não pré-seleciona potência, tipo, financiamento nem observações', () => {
    renderModal();
    expect(screen.queryAllByRole('button', { pressed: true })).toHaveLength(0);
    expect(screen.getByPlaceholderText(/Descreva detalhes adicionais/)).toHaveValue('');
  });

  it('bloqueia o envio até o comprador escolher cada campo obrigatório', () => {
    renderModal();
    send();
    expect(screen.getByRole('alert')).toHaveTextContent('Informe a potência desejada.');

    fireEvent.click(screen.getByRole('button', { name: '10' }));
    send();
    expect(screen.getByRole('alert')).toHaveTextContent('Escolha o tipo de instalação.');

    fireEvent.click(screen.getByRole('button', { name: /Solo/ }));
    send();
    expect(screen.getByRole('alert')).toHaveTextContent('Informe se precisa de financiamento.');
    expect(create).not.toHaveBeenCalled();
  });

  it('envia exatamente o que o comprador escolheu', async () => {
    create.mockResolvedValueOnce({ id: 1 });
    renderModal({ targetCompanyId: 7, targetSupplier: 'Solar X' });

    fireEvent.click(screen.getByRole('button', { name: '5' }));
    fireEvent.click(screen.getByRole('button', { name: /Carport/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Não' }));
    send();

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        company_id: 7,
        system_power: '5',
        property_type: 'Carport',
        needs_financing: false,
        message: '',
      })
    );
  });

  it('mantém a confirmação quando só o refresh pós-envio falha', async () => {
    create.mockResolvedValueOnce({ id: 1 });
    const onSubmitted = jest.fn().mockRejectedValueOnce(new Error('refresh falhou'));
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    renderModal({ onSubmitted });

    fireEvent.click(screen.getByRole('button', { name: '15' }));
    fireEvent.click(screen.getByRole('button', { name: /Telhado/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Sim' }));
    send();

    expect(await screen.findByText('Solicitação enviada!')).toBeInTheDocument();
    expect(onSubmitted).toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(create).toHaveBeenCalledTimes(1);
    consoleError.mockRestore();
  });
});
