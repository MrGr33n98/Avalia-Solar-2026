import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ProposalCompactCard } from '@/components/reviewer/proposals/ProposalCompactCard';
import type { MarketplaceProposal } from '@/lib/api';

describe('ProposalCompactCard', () => {
  const baseProposal: MarketplaceProposal = {
    id: 101,
    reference: 'AS-2026-D00000016',
    status: 'draft',
    total_cents: 0,
    currency: 'BRL',
    created_at: '2026-10-10T12:00:00Z',
    company: {
      id: 20,
      name: 'WEG',
      city: 'Florianópolis',
      state: 'SC',
    },
    version: null,
  };

  it('renderiza proposta em análise (draft) com CTA Acompanhar e sem prazo 24h falso', () => {
    const onOpen = jest.fn();
    render(<ProposalCompactCard proposal={baseProposal} onOpen={onOpen} />);

    expect(screen.getByText('WEG')).toBeInTheDocument();
    expect(screen.getByText(/Florianópolis, SC/i)).toBeInTheDocument();
    expect(screen.getByText('Em análise')).toBeInTheDocument();
    expect(screen.getByText('Aguardando resposta da empresa')).toBeInTheDocument();
    expect(screen.queryByText(/Ver proposta \(PDF\)/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Comparar proposta de WEG/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Prazo estimado: até 24h/i)).not.toBeInTheDocument();

    const cta = screen.getByRole('button', { name: /Acompanhar solicitação de WEG/i });
    expect(cta).toBeInTheDocument();
    fireEvent.click(cta);
    expect(onOpen).toHaveBeenCalledWith(baseProposal);
  });

  it('não exibe botão de comparação desabilitado no mobile para draft', () => {
    render(<ProposalCompactCard proposal={baseProposal} onOpen={jest.fn()} canCompare={false} />);
    expect(screen.queryByRole('button', { name: /Comparar/i })).not.toBeInTheDocument();
  });

  it('renderiza proposta publicada com métricas e botão de comparação', () => {
    const publishedProposal: MarketplaceProposal = {
      ...baseProposal,
      id: 102,
      status: 'sent',
      total_cents: 2990000,
      version: {
        id: 200,
        number: 1,
        status: 'published',
        title: 'Sistema Solar 7.5 kWp',
        total_cents: 2990000,
        currency: 'BRL',
        items: [],
        terms: [
          { id: 1, key: 'system_power', label: 'Potência', value: '7.5 kWp' },
          { id: 2, key: 'monthly_generation', label: 'Geração', value: '950 kWh/mês' },
        ],
      },
    };

    const onToggleCompare = jest.fn();
    render(
      <ProposalCompactCard
        proposal={publishedProposal}
        onOpen={jest.fn()}
        onToggleCompare={onToggleCompare}
        canCompare={true}
        isComparing={false}
      />
    );

    // O badge contém ✓ e a data de recebimento; a versão compacta não reduz o status a texto fixo.
    expect(screen.getByText(/^✓ Proposta recebida/)).toBeInTheDocument();
    // Potência aparece no resumo e na grade técnica; geração mensal não integra esse grid.
    expect(screen.getAllByText('7.5 kWp').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('A definir').length).toBe(2); // garantia e prazo não informados
    expect(screen.getByText(/29\.900/i)).toBeInTheDocument();

    const compareControl = screen.getByRole('checkbox', { name: /Comparar proposta de WEG/i });
    expect(compareControl).not.toBeChecked();
    fireEvent.click(compareControl);
    expect(onToggleCompare).toHaveBeenCalledTimes(1);
    expect(onToggleCompare).toHaveBeenCalledWith(102);
  });
  it('mantém nome longo e preço sem truncamento, com controles de toque compactos', () => {
    const longName = 'Empresa Integradora Solar e Mobilidade Elétrica com Nome Extenso Santa Catarina';
    const proposal = {
      ...baseProposal,
      company: { ...baseProposal.company, name: longName },
    };
    render(<ProposalCompactCard proposal={proposal} onOpen={jest.fn()} />);

    const card = screen.getByTestId('buyer-proposal-card');
    const name = screen.getByRole('heading', { name: longName });
    const action = screen.getByRole('button', { name: `Acompanhar solicitação de ${longName}` });

    expect(card).toHaveClass('rounded-lg', 'p-2.5', 'sm:p-3');
    expect(card).not.toHaveClass('rounded-xl');
    expect(name).not.toHaveClass('truncate');
    expect(action).toHaveClass('!min-h-11', 'h-11');
    expect(screen.getByText('Aguardando resposta da empresa')).toBeInTheDocument();
  });

});
