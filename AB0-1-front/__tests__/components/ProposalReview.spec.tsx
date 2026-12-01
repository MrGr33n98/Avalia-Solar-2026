import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ProposalReview } from '@/components/reviewer/proposals/ProposalReview';
import { reviewsApi, type MarketplaceProposal } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  reviewsApi: {
    create: jest.fn(),
  },
}));

// Renderização pesada (~3–5 s sob carga); o default de 5 s gerava timeouts intermitentes.
jest.setTimeout(15000);

describe('ProposalReview', () => {
  const mockProposal: MarketplaceProposal = {
    id: 99,
    reference: 'AS-2026-D00000099',
    status: 'completed',
    total_cents: 3500000,
    currency: 'BRL',
    created_at: '2026-10-10T12:00:00Z',
    company: {
      id: 15,
      name: 'SolarTech Brasil',
      city: 'Curitiba',
      state: 'PR',
    },
    project: {
      id: 501,
      status: 'completed',
      milestones: [],
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renderiza o formulário de avaliação da proposta com dados da empresa e referência', () => {
    render(<ProposalReview proposal={mockProposal} onBack={jest.fn()} />);

    expect(screen.getByText('SolarTech Brasil')).toBeInTheDocument();
    expect(screen.getByText('Proposta #AS-2026-D00000099')).toBeInTheDocument();
    expect(screen.getByText('Avaliação e feedback')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Enviar avaliação/i })).toBeInTheDocument();
  });

  it('envia a avaliação com sucesso chamando reviewsApi.create com content_metadata correto', async () => {
    (reviewsApi.create as jest.Mock).mockResolvedValueOnce({ id: 1, rating: 5 });
    const onSubmitted = jest.fn();

    render(
      <ProposalReview
        proposal={mockProposal}
        onBack={jest.fn()}
        onSubmitted={onSubmitted}
      />
    );

    // Spec 034 (G-REV-01): a nota é escolhida explicitamente pelo comprador.
    fireEvent.click(screen.getByRole('button', { name: 'Avaliação geral: 5 de 5' }));
    fireEvent.click(screen.getByRole('button', { name: 'Qualidade dos equipamentos: 4 de 5' }));

    const commentInput = screen.getByPlaceholderText(/Como foi o atendimento/i);
    fireEvent.change(commentInput, {
      target: { value: 'Excelente atendimento e instalação muito rápida!' },
    });

    const submitBtn = screen.getByRole('button', { name: /Enviar avaliação/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(reviewsApi.create).toHaveBeenCalledTimes(1);
      expect(reviewsApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          company_id: 15,
          rating: 5,
          comment: 'Excelente atendimento e instalação muito rápida!',
          content_metadata: expect.objectContaining({
            proposal_id: 99,
            project_id: 501,
            proposal_code: 'AS-2026-D00000099',
            equipment_rating: 4,
          }),
        })
      );
      expect(onSubmitted).toHaveBeenCalled();
    });

    expect(screen.getByText('Avaliação enviada com sucesso!')).toBeInTheDocument();
  });

  it('exibe mensagem de erro amigável quando reviewsApi.create falha', async () => {
    (reviewsApi.create as jest.Mock).mockRejectedValueOnce(
      new Error('Você já avaliou esta empresa nesta categoria.')
    );

    render(<ProposalReview proposal={mockProposal} onBack={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Avaliação geral: 3 de 5' }));
    const submitBtn = screen.getByRole('button', { name: /Enviar avaliação/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(
        screen.getByText('Você já avaliou esta empresa nesta categoria.')
      ).toBeInTheDocument();
    });
  });

  it('não pré-seleciona notas e bloqueia o envio sem avaliação geral', () => {
    render(<ProposalReview proposal={mockProposal} onBack={jest.fn()} />);

    expect(
      screen.queryAllByRole('button', { pressed: true, name: /de 5$/ })
    ).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: /Enviar avaliação/i }));

    expect(reviewsApi.create).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(/Selecione sua avaliação geral/);
  });

  it('não envia critérios que o comprador não avaliou', async () => {
    (reviewsApi.create as jest.Mock).mockResolvedValueOnce({ id: 2 });
    render(<ProposalReview proposal={mockProposal} onBack={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Avaliação geral: 2 de 5' }));
    fireEvent.click(screen.getByRole('button', { name: /Enviar avaliação/i }));

    await waitFor(() => expect(reviewsApi.create).toHaveBeenCalledTimes(1));
    const payload = (reviewsApi.create as jest.Mock).mock.calls[0][0];
    expect(payload.rating).toBe(2);
    expect(payload.content_metadata).not.toHaveProperty('equipment_rating');
    expect(payload.content_metadata).not.toHaveProperty('cost_benefit_rating');
  });

  it('não exibe controle de visibilidade sem contrato no backend', () => {
    render(<ProposalReview proposal={mockProposal} onBack={jest.fn()} />);
    expect(screen.queryByText(/Permitir que minha avaliação seja pública/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Adicionar fotos/ })).not.toBeInTheDocument();
  });
});
