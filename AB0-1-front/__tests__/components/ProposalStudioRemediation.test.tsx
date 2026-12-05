import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { ProposalDetailsPane } from '@/components/company-dashboard/proposals/ProposalDetailsPane';
import { ProposalWizardEditor } from '@/components/company-dashboard/proposals/ProposalWizardEditor';
import { ProposalListPane } from '@/components/company-dashboard/proposals/ProposalListPane';
import { companyMarketplaceProposalsApi, type MarketplaceProposal } from '@/lib/api';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  usePathname: () => '/dashboard/proposals',
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock('@/context/CompanyContext', () => ({
  useCompanyContext: () => ({ activeCompany: { id: 101, name: 'Solar Pro' }, isLoading: false }),
}));

jest.mock('@/lib/api', () => ({
  companyMarketplaceProposalsApi: {
    update: jest.fn(),
    send: jest.fn(),
    newVersion: jest.fn(),
    withdraw: jest.fn(),
    uploadDocument: jest.fn(),
    removeDocument: jest.fn(),
    documentDownloadUrl: jest.fn(() => '#'),
  },
  companyProposalSettingsApi: {
    get: jest.fn().mockResolvedValue({ proposal_settings: {} }),
    update: jest.fn(),
  },
}));

jest.setTimeout(25000);

const baseProposal: MarketplaceProposal = {
  id: 7,
  reference: 'AS-2026-D00000007',
  status: 'draft',
  total_cents: 2_500_000,
  currency: 'BRL',
  created_at: '2026-10-06T12:00:00Z',
  lead_distribution_id: 50,
  company: { id: 101, name: 'Solar Pro' },
  lead: { id: 50, name: 'Ana', email: 'ana@example.com', city: 'Cuiabá', state: 'MT' },
  version: {
    id: 70,
    number: 1,
    status: 'draft',
    title: 'Sistema 8 kWp',
    total_cents: 2_500_000,
    currency: 'BRL',
    valid_until: '2027-01-31',
    items: [],
    terms: [],
    documents: [],
  },
};

const sentProposal: MarketplaceProposal = {
  ...baseProposal,
  status: 'sent',
  version: { ...baseProposal.version!, status: 'published' },
};

const paneProps = {
  companyId: 101,
  onOpenEditor: jest.fn(),
  onViewProposalModal: jest.fn(),
  onCreateNewVersion: jest.fn().mockResolvedValue(undefined),
  onProposalUpdated: jest.fn(),
};

describe('Proposal Studio — remediação da auditoria', () => {
  beforeEach(() => jest.clearAllMocks());

  it('abas usam role tab, sem badges numéricos fixos', () => {
    render(<ProposalDetailsPane proposal={baseProposal} {...paneProps} />);

    const tablist = screen.getByRole('tablist', { name: 'Seções da proposta' });
    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs).toHaveLength(8);
    expect(screen.getByRole('tab', { name: 'Formulário' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tab', { name: 'Resumo' })).toHaveAttribute('aria-selected', 'true');
  });

  it('abre na aba indicada pela URL e informa mudanças de aba', () => {
    const onTabChange = jest.fn();
    render(
      <ProposalDetailsPane
        proposal={baseProposal}
        {...paneProps}
        initialTab="docs"
        onTabChange={onTabChange}
      />
    );

    expect(screen.getByRole('tab', { name: 'Documentos' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: 'Histórico' }));
    expect(onTabChange).toHaveBeenCalledWith('historico');
  });

  it('bloqueia edição do Studio em proposta já enviada e explica o motivo', () => {
    render(<ProposalDetailsPane proposal={sentProposal} {...paneProps} />);

    fireEvent.click(screen.getByRole('tab', { name: 'Condições Comerciais' }));

    expect(screen.getByRole('note')).toHaveTextContent('Criar nova versão');
    expect(screen.getByRole('button', { name: /Salvar Condições/i })).toBeDisabled();
  });

  it('usa rail único e navegação por teclado nas oito seções', () => {
    render(<ProposalDetailsPane proposal={baseProposal} {...paneProps} />);
    const rail = screen.getByTestId('proposal-studio-tab-rail');
    expect(rail).toHaveClass('flex-nowrap', 'overflow-x-auto');
    fireEvent.keyDown(within(rail).getByRole('tab', { name: 'Resumo' }), { key: 'End' });
    expect(within(rail).getByRole('tab', { name: 'Histórico' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(rail, { key: 'Home' });
    expect(within(rail).getByRole('tab', { name: 'Resumo' })).toHaveAttribute('aria-selected', 'true');
  });

  it('usa trilhos compactos em todos os campos e não permite alterar versão publicada', () => {
    render(<ProposalDetailsPane proposal={sentProposal} {...paneProps} initialTab="formulario" />);
    const switches = screen.getAllByRole('switch');
    expect(switches.length).toBeGreaterThan(0);
    for (const toggle of switches) {
      expect(toggle).toBeDisabled();
      expect(toggle).toHaveClass('min-h-12', 'min-w-12');
      expect(toggle.querySelector('[data-testid="compact-switch-track"]')).toHaveClass('h-6', 'w-11');
    }
    fireEvent.click(screen.getByRole('tab', { name: 'Condições Comerciais' }));
    expect(screen.getByLabelText('Validade da Proposta')).toBeDisabled();
    expect(screen.getByLabelText('Formas de Pagamento Aceitas')).toHaveAttribute('readonly');
    expect(screen.getByLabelText('Notas internas (visíveis só para sua equipe)')).toHaveAttribute('readonly');
  });

  it('envia a proposta só depois de confirmar em diálogo (sem confirm nativo)', async () => {
    const confirmSpy = jest.spyOn(window, 'confirm');
    (companyMarketplaceProposalsApi.send as jest.Mock).mockResolvedValue({ proposal: sentProposal });
    render(<ProposalDetailsPane proposal={baseProposal} {...paneProps} />);

    fireEvent.click(screen.getByRole('button', { name: /Enviar proposta/i }));
    expect(companyMarketplaceProposalsApi.send).not.toHaveBeenCalled();

    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enviar proposta' }));

    await waitFor(() => expect(companyMarketplaceProposalsApi.send).toHaveBeenCalledWith(7, 101));
    expect(confirmSpy).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });

  it('mostra a mensagem do servidor quando o salvamento do Studio falha', async () => {
    (companyMarketplaceProposalsApi.update as jest.Mock).mockRejectedValue({
      status: 422,
      details: { errors: ['Value não pode ficar em branco'] },
    });
    render(<ProposalDetailsPane proposal={baseProposal} {...paneProps} />);

    fireEvent.click(screen.getByRole('tab', { name: 'Formulário' }));
    fireEvent.click(screen.getByRole('button', { name: /Salvar Formulário/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Value não pode ficar em branco');
    const payload = (companyMarketplaceProposalsApi.update as jest.Mock).mock.calls[0][1];
    payload.terms.forEach((term: { value: string }) => expect(term.value.trim()).not.toBe(''));
  });
});

describe('Wizard — guarda de saída e confirmações', () => {
  beforeEach(() => jest.clearAllMocks());

  const wizardProps = {
    companyId: 101,
    onSaved: jest.fn(),
    onBack: jest.fn(),
    onPublishedSuccess: jest.fn(),
  };

  it('envia PDF externo somente após revisão e confirmação, sem itens artificiais', async () => {
    const attached = { ...baseProposal, version: { ...baseProposal.version!, valid_until: '2099-01-01',
      documents: [{ id: 99, filename: 'proposta.pdf', byte_size: 1024, content_type: 'application/pdf', created_at: '2026-12-05' }] } };
    (companyMarketplaceProposalsApi.uploadDocument as jest.Mock).mockResolvedValue({ proposal: attached });
    (companyMarketplaceProposalsApi.update as jest.Mock).mockResolvedValue({ proposal: attached });
    (companyMarketplaceProposalsApi.send as jest.Mock).mockResolvedValue({ proposal: sentProposal });
    const { rerender } = render(<ProposalWizardEditor proposal={{ ...baseProposal, version: { ...baseProposal.version!, valid_until: '2099-01-01' } }} initialMode="pdf" {...wizardProps} />);
    expect(screen.getByTestId('external-pdf-editor')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Revisar proposta' })).toBeDisabled();
    const file = new File(['%PDF-1.4'], 'proposta.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText('Selecionar PDF externo'), { target: { files: [file] } });
    await waitFor(() => expect(companyMarketplaceProposalsApi.uploadDocument).toHaveBeenCalledWith(7, 70, file, 101));
    rerender(<ProposalWizardEditor proposal={attached} initialMode="pdf" {...wizardProps} />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Revisar proposta' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Revisar proposta' }));
    expect(screen.getByRole('region', { name: 'Revisão do PDF' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Enviar proposta', exact: true }));
    expect(companyMarketplaceProposalsApi.send).not.toHaveBeenCalled();
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Confirmar envio' }));
    await waitFor(() => expect(companyMarketplaceProposalsApi.send).toHaveBeenCalledWith(7, 101));
    expect(companyMarketplaceProposalsApi.update).toHaveBeenCalledWith(7, expect.objectContaining({ items: [], total_cents: 2500000 }), 101);
  });

  it('recusa arquivo não PDF sem fazer upload', () => {
    render(<ProposalWizardEditor proposal={baseProposal} initialMode="pdf" {...wizardProps} />);
    fireEvent.change(screen.getByLabelText('Selecionar PDF externo'), { target: { files: [new File(['test'], 'arquivo.txt')] } });
    expect(screen.getByRole('alert')).toHaveTextContent('Selecione um PDF válido');
    expect(companyMarketplaceProposalsApi.uploadDocument).not.toHaveBeenCalled();
  });

  it('pede confirmação antes de descartar alterações não salvas', async () => {
    render(<ProposalWizardEditor proposal={baseProposal} {...wizardProps} />);

    fireEvent.change(screen.getByLabelText(/Título da proposta/i), { target: { value: 'Novo título' } });
    fireEvent.click(screen.getByRole('button', { name: /Voltar para a lista de propostas/i }));

    expect(wizardProps.onBack).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Descartar alterações' }));
    expect(wizardProps.onBack).toHaveBeenCalled();
  });

  it('sai direto quando não há alterações', () => {
    render(<ProposalWizardEditor proposal={baseProposal} {...wizardProps} />);

    fireEvent.click(screen.getByRole('button', { name: /Voltar para a lista de propostas/i }));
    expect(wizardProps.onBack).toHaveBeenCalled();
  });

  it('retirar proposta exige confirmação', async () => {
    (companyMarketplaceProposalsApi.withdraw as jest.Mock).mockResolvedValue({
      proposal: { ...sentProposal, status: 'withdrawn' },
    });
    render(<ProposalWizardEditor proposal={sentProposal} {...wizardProps} />);

    fireEvent.click(screen.getByRole('button', { name: /Retirar proposta/i }));
    expect(companyMarketplaceProposalsApi.withdraw).not.toHaveBeenCalled();

    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Retirar proposta' }));
    await waitFor(() => expect(companyMarketplaceProposalsApi.withdraw).toHaveBeenCalledWith(7, 101));
  });

  it('persiste tipo de instalação e local da etapa Resumo', async () => {
    (companyMarketplaceProposalsApi.update as jest.Mock).mockResolvedValue({ proposal: baseProposal });
    render(<ProposalWizardEditor proposal={baseProposal} {...wizardProps} />);

    fireEvent.click(screen.getByRole('button', { name: /Passo 2: Resumo/i }));
    fireEvent.change(screen.getByLabelText(/Local de instalação/i), {
      target: { value: 'Várzea Grande - MT' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Salvar/i }));

    await waitFor(() => expect(companyMarketplaceProposalsApi.update).toHaveBeenCalled());
    const payload = (companyMarketplaceProposalsApi.update as jest.Mock).mock.calls[0][1];
    expect(payload.terms).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: 'installation_location', value: 'Várzea Grande - MT' }),
        expect.objectContaining({ key: 'project_type' }),
      ])
    );
  });
});

describe('Lista — estado vazio', () => {
  const listProps = {
    proposals: [],
    selectedProposalId: null,
    onSelectProposal: jest.fn(),
    groupedFilter: 'all' as const,
    onFilterChange: jest.fn(),
    counts: { all: 0, draft: 0, sent_or_review: 0, negotiating: 0, accepted: 0, closed: 0 },
    searchQuery: '',
    onSearchChange: jest.fn(),
    onOpenCreateDialog: jest.fn(),
  };

  it('explica como começar quando não há propostas nem oportunidades', () => {
    render(<ProposalListPane {...listProps} hasEligibleDistributions={false} />);

    expect(screen.getByText('Você ainda não tem propostas')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver leads recebidos' })).toHaveAttribute(
      'href',
      '/dashboard?tab=leads'
    );
  });

  it('oferece criar proposta quando há oportunidade elegível', () => {
    render(<ProposalListPane {...listProps} hasEligibleDistributions />);

    fireEvent.click(screen.getByRole('button', { name: 'Criar proposta' }));
    expect(listProps.onOpenCreateDialog).toHaveBeenCalled();
  });
});
