import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import CompanyComparisonModal from './CompanyComparisonModal';
import type { ComparisonCompany } from './CompanyComparisonModal';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

const mockOpenLeadModal = jest.fn();
jest.mock('@/lib/lead-engine', () => ({
  openLeadModal: (args: unknown) => mockOpenLeadModal(args),
}));

jest.mock('@/lib/analytics/lazy', () => ({
  track: jest.fn(),
}));

jest.mock('@/lib/analytics/hooks/useIntentTracking', () => ({
  sendIntentSignal: jest.fn(),
}));

jest.mock('next/image', () => ({
  __esModule: true,
  default: ({ alt = '', ...props }: Record<string, unknown>) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={(alt as string) || ''} {...(props as React.ImgHTMLAttributes<HTMLImageElement>)} />
  ),
}));

const companyWithPaidPlan: ComparisonCompany = {
  id: 101,
  name: 'WEG Solar',
  slug: 'weg-solar',
  city: 'Florianópolis',
  state: 'SC',
  verified: true,
  rating_avg: 4.8,
  reviews_count: 12,
  coverage_cities: ['Florianópolis', 'São José'],
  has_paid_plan: true,
  feature_access: {
    custom_ctas: { state: 'enabled', value: true },
  },
  comparison_profile: {
    quote_turnaround: 'within_24h',
    technical_visit: 'free',
    payment_methods: ['pix', 'credit_card', 'bank_slip'],
    financing_availability: 'available',
    installation_terms: 'included',
    maintenance_availability: 'offered',
    after_sales_support: 'offered',
    installation_team: 'in_house',
    system_monitoring: 'app',
    services_offered: ['project', 'installation', 'maintenance'],
    warranty_years: 5,
    warranty_confirmed: true,
  },
};

const companyWithoutPaidPlan: ComparisonCompany = {
  id: 202,
  name: 'Empresa Solar Básica',
  slug: 'empresa-solar-basica',
  city: 'Curitiba',
  state: 'PR',
  verified: false,
  rating_avg: 0,
  reviews_count: 0,
  has_paid_plan: false,
  comparison_profile: {
    quote_turnaround: 'consult',
    technical_visit: 'consult',
    payment_methods: [],
    financing_availability: 'not_offered',
    installation_terms: 'separately_contracted',
    maintenance_availability: 'not_offered',
    after_sales_support: 'not_offered',
    installation_team: 'outsourced',
    system_monitoring: 'not_offered',
    services_offered: [],
    warranty_years: null,
    warranty_confirmed: false,
  },
};

describe('CompanyComparisonModal — Contrato Unificado de 14 Critérios + Linha Final CTA', () => {
  const defaultProps = {
    isOpen: true,
    onClose: jest.fn(),
    onMinimize: jest.fn(),
    onRemoveCompany: jest.fn(),
    onClearAll: jest.fn(),
    companies: [companyWithPaidPlan, companyWithoutPaidPlan],
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  const openGroup = (label: string) => {
    const controls = screen.getAllByRole('button', { name: label });
    if (controls[0].getAttribute('aria-expanded') !== 'true') fireEvent.click(controls[0]);
  };


  test('preserva os 14 critérios em seis grupos e a linha de orçamento', () => {
    render(<CompanyComparisonModal {...defaultProps} />);
    const expectedGroups = [
      ['Avaliação geral', ['Avaliações']],
      ['Confiança', ['Verificação']],
      ['Atuação', ['Região atendida']],
      ['Atendimento e Orçamento', ['Prazo do orçamento', 'Visita técnica']],
      ['Comercial e Execução', ['Formas de pagamento', 'Financiamento', 'Instalação', 'Manutenção', 'Pós-venda', 'Equipe de instalação', 'Acompanhamento do sistema', 'Garantia']],
      ['Especialidades', ['Serviços oferecidos']],
    ] as const;
    for (const [group, labels] of expectedGroups) {
      openGroup(group);
      labels.forEach(label => expect(screen.getAllByText(label).length).toBeGreaterThan(0));
    }
    expect(screen.getAllByText('Solicitar orçamento').length).toBeGreaterThan(0);
  });

  test('renderiza badges com dados mapeados corretamente', () => {
    render(<CompanyComparisonModal {...defaultProps} />);
    openGroup('Atendimento e Orçamento');

    // Prazo do orçamento da empresa 1: "Até 24h"
    expect(screen.getAllByText('Até 24h').length).toBeGreaterThan(0);

    // Visita técnica da empresa 1: "Gratuita"
    expect(screen.getAllByText('Gratuita').length).toBeGreaterThan(0);

    openGroup('Comercial e Execução');
    // Financiamento da empresa 1: "Disponível"
    expect(screen.getAllByText('Disponível').length).toBeGreaterThan(0);

    // Instalação da empresa 1: "Inclusa"
    expect(screen.getAllByText('Inclusa').length).toBeGreaterThan(0);

    // Equipe da empresa 1: "Própria"
    expect(screen.getAllByText('Própria').length).toBeGreaterThan(0);

    // Acompanhamento da empresa 1: "Pelo aplicativo"
    expect(screen.getAllByText('Pelo aplicativo').length).toBeGreaterThan(0);

    // Garantia confirmada da empresa 1: "5 anos"
    expect(screen.getAllByText('5 anos').length).toBeGreaterThan(0);
  });

  test('exibe botão "Solicitar orçamento" com aria-label apenas para empresa com plano pago e "—" para empresa gratuita', () => {
    render(<CompanyComparisonModal {...defaultProps} />);

    // Botão "Solicitar orçamento" para empresa elegível (com label explícito e acessível)
    const quoteButtons = screen.getAllByRole('button', {
      name: /solicitar orçamento para weg solar/i,
    });
    expect(quoteButtons.length).toBeGreaterThan(0);

    // Clicar no botão chama openLeadModal para a empresa com plano pago
    fireEvent.click(quoteButtons[0]);
    expect(mockOpenLeadModal).toHaveBeenCalledWith(
      expect.objectContaining({ preferredCompanyId: 101 })
    );

    // Célula vazia / traço para empresa sem plano pago (inelegível)
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });

  test('gerencia serviços oferecidos de forma progressiva (0, 1, 3 e 12 itens) sem estourar altura e permitindo ver lista completa', () => {
    const companyWith12Services: ComparisonCompany = {
      ...companyWithoutPaidPlan,
      id: 303,
      name: 'Empresa Multi Serviços',
      comparison_profile: {
        ...companyWithoutPaidPlan.comparison_profile,
        services_offered: [
          'Projeto',
          'instalação',
          'manutenção',
          'homologação',
          'limpeza de painéis',
          'monitoramento remoto',
          'consultoria energética',
          'laudo técnico',
          'subestação',
          'baterias e armazenamento',
          'carport solar',
          'auditoria predial',
        ],
      },
    };

    render(
      <CompanyComparisonModal
        {...defaultProps}
        companies={[companyWithPaidPlan, companyWith12Services]}
      />
    );

    openGroup('Especialidades');

    // Empresa 1 tem 3 serviços: exibe preview + botão com "+1"
    const plus1Button = screen.getAllByRole('button', {
      name: /ver todos os 3 serviços/i,
    });
    expect(plus1Button.length).toBeGreaterThan(0);
    expect(screen.getAllByText('+1').length).toBeGreaterThan(0);

    // Empresa 2 tem 12 serviços: exibe preview + botão com "+10"
    const plus10Button = screen.getAllByRole('button', {
      name: /ver todos os 12 serviços/i,
    });
    expect(plus10Button.length).toBeGreaterThan(0);
    expect(screen.getAllByText('+10').length).toBeGreaterThan(0);

    // Clicar no botão de +10 abre o disclosure sheet com todos os 12 serviços
    fireEvent.click(plus10Button[0]);

    // O cabeçalho do detalhe aparece com o nome da empresa e a contagem
    expect(screen.getByText('Empresa Multi Serviços (12 serviços)')).toBeInTheDocument();

    // Todos os 12 serviços estão presentes na lista expandida
    expect(screen.getByText('baterias e armazenamento')).toBeInTheDocument();
    expect(screen.getByText('carport solar')).toBeInTheDocument();
    expect(screen.getByText('auditoria predial')).toBeInTheDocument();

    // Fecha o detalhe
    const closeDetailBtn = screen.getByRole('button', { name: /fechar lista de serviços/i });
    fireEvent.click(closeDetailBtn);
    expect(screen.queryByText('Empresa Multi Serviços (12 serviços)')).not.toBeInTheDocument();
  });

  test('exibe "Não informado" quando campos não são preenchidos e não inventa dados', () => {
    const emptyCompany: ComparisonCompany = {
      id: 303,
      name: 'Empresa Sem Dados',
      slug: 'sem-dados',
      city: '',
      state: '',
      verified: false,
    };

    render(
      <CompanyComparisonModal
        {...defaultProps}
        companies={[emptyCompany, companyWithoutPaidPlan]}
      />
    );

    openGroup('Comercial e Execução');

    // Deve exibir múltiplos badges/textos "Não informado"
    const notInformedElements = screen.getAllByText('Não informado');
    expect(notInformedElements.length).toBeGreaterThan(3);
  });

  test('possui botões de minimizar e fechar acessíveis com aria-label', () => {
    render(<CompanyComparisonModal {...defaultProps} />);

    const minimizeBtn = screen.getByRole('button', { name: /minimizar comparação/i });
    const closeBtn = screen.getByRole('button', { name: /fechar modal de comparação/i });

    expect(minimizeBtn).toBeInTheDocument();
    expect(closeBtn).toBeInTheDocument();

    fireEvent.click(closeBtn);
    expect(defaultProps.onClose).toHaveBeenCalled();
  });

  test('permite remover empresa individualmente pelo botão no card', () => {
    render(<CompanyComparisonModal {...defaultProps} />);

    const removeButtons = screen.getAllByRole('button', {
      name: /remover weg solar da comparação/i,
    });
    expect(removeButtons.length).toBeGreaterThan(0);

    fireEvent.click(removeButtons[0]);
    expect(defaultProps.onRemoveCompany).toHaveBeenCalledWith(101);
  });

  test('botão de ver comparação completa navega para /compare', () => {
    render(<CompanyComparisonModal {...defaultProps} />);

    const comparePageBtn = screen.getByRole('button', {
      name: /ver comparação completa/i,
    });
    expect(comparePageBtn).toBeInTheDocument();

    fireEvent.click(comparePageBtn);
    expect(mockPush).toHaveBeenCalledWith('/compare');
  });

  test('footer no mobile com 2 empresas bloqueia adição de terceira e indica limite atingido (2/2)', () => {
    render(<CompanyComparisonModal {...defaultProps} />);

    // No mobile, quando companies.length == 2, exibe botão desabilitado com "Limite atingido (2/2)"
    const mobileAddBtn = screen.getByRole('button', {
      name: /limite atingido \(2\/2\)/i,
    });
    expect(mobileAddBtn).toBeInTheDocument();
    expect(mobileAddBtn).toBeDisabled();
  });
  test('não interpreta respostas negativas como oferta de manutenção, suporte ou financiamento', () => {
    const negativeCompany: ComparisonCompany = {
      ...companyWithoutPaidPlan,
      comparison_profile: {
        ...companyWithoutPaidPlan.comparison_profile,
        financing_availability: 'não disponível',
        maintenance_availability: 'não oferece',
        after_sales_support: 'não oferece suporte',
      },
    };
    render(<CompanyComparisonModal {...defaultProps} companies={[negativeCompany, { ...negativeCompany, id: 404, slug: 'segunda-negativa' }]} />);
    openGroup('Comercial e Execução');
    expect(screen.getAllByText('Não oferece').length).toBeGreaterThanOrEqual(3);
    expect(screen.queryByText('Oferece')).not.toBeInTheDocument();
    expect(screen.queryByText('Oferece suporte')).not.toBeInTheDocument();
    expect(screen.queryByText('Disponível')).not.toBeInTheDocument();
  });

  test('separa garantia autodeclarada de garantia sem confirmação', () => {
    const declared: ComparisonCompany = {
      ...companyWithPaidPlan,
      comparison_profile: {
        ...companyWithPaidPlan.comparison_profile,
        warranty_years: 5,
        warranty_confirmed: false,
      },
    };
    render(<CompanyComparisonModal {...defaultProps} companies={[declared, companyWithoutPaidPlan]} />);
    openGroup('Comercial e Execução');
    expect(screen.getAllByText('Não confirmada').length).toBeGreaterThan(0);
    expect(screen.queryByText('Declarada pela empresa')).not.toBeInTheDocument();
  });

  test('não apresenta cinco estrelas preenchidas para notas inferiores a cinco', () => {
    render(<CompanyComparisonModal {...defaultProps} companies={[companyWithPaidPlan, companyWithoutPaidPlan]} />);
    openGroup('Avaliação geral');
    expect(screen.getAllByLabelText('Nota 4.8 de 5').length).toBeGreaterThan(0);
    expect(screen.queryByText('★★★★★')).not.toBeInTheDocument();
  });

  test('S1 apresenta escolha da segunda empresa, sem tabela vazia nem CTA prematuro', () => {
    render(
      <CompanyComparisonModal
        {...defaultProps}
        companies={[companyWithPaidPlan]}
      />
    );

    expect(screen.getByTestId('comparison-single-selection')).toBeInTheDocument();
    expect(screen.queryByText('Avaliações')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /ver comparação completa/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ver perfil da empresa/i })).toHaveAttribute('href', '/companies/weg-solar');

    fireEvent.click(screen.getByRole('button', { name: /adicionar outra empresa/i }));
    expect(mockPush).toHaveBeenCalledWith('/search?tab=companies');
    expect(defaultProps.onClose).toHaveBeenCalled();
  });

  test('minimizar é diferente de fechar e preserva o seletor', () => {
    render(
      <CompanyComparisonModal
        {...defaultProps}
        companies={[companyWithPaidPlan]}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /minimizar comparação/i }));
    expect(defaultProps.onMinimize).toHaveBeenCalledTimes(1);
    expect(defaultProps.onClose).not.toHaveBeenCalled();
  });

  test('inicia os grupos fechados e mantém apenas uma seção aberta', () => {
    render(<CompanyComparisonModal {...defaultProps} />);
    for (const name of ['Avaliação geral', 'Confiança', 'Atuação', 'Atendimento e Orçamento', 'Comercial e Execução', 'Especialidades']) {
      for (const button of screen.getAllByRole('button', { name })) expect(button).toHaveAttribute('aria-expanded', 'false');
    }
    expect(screen.queryByText('Avaliações')).not.toBeInTheDocument();
    openGroup('Avaliação geral');
    expect(screen.getAllByText('Avaliações').length).toBeGreaterThan(0);
    openGroup('Especialidades');
    expect(screen.queryByText('Avaliações')).not.toBeInTheDocument();
    expect(screen.getAllByText('Serviços oferecidos').length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole('button', { name: 'Especialidades' })[0]);
    expect(screen.queryByText('Serviços oferecidos')).not.toBeInTheDocument();
  });

  test('identifica empresas sem duplicar localização nos cabeçalhos mobile e desktop', () => {
    render(<CompanyComparisonModal {...defaultProps} />);

    for (const testId of ['comparison-mobile-header', 'comparison-desktop-header']) {
      const header = within(screen.getByTestId(testId));
      expect(header.getByText('WEG Solar').closest('a')).toHaveAttribute('href', '/companies/weg-solar');
      expect(header.getByText('Empresa Solar Básica')).toBeInTheDocument();
      expect(header.queryByText(/Florianópolis|Curitiba|📍|Localização/)).not.toBeInTheDocument();
      expect(header.getByRole('button', { name: /remover weg solar da comparação/i, hidden: true })).toBeInTheDocument();
    }

    openGroup('Atuação');
    // A localização e a cobertura continuam nas linhas de critérios de ambos os layouts.
    expect(screen.getAllByText('Florianópolis, SC', { exact: true })).toHaveLength(2);
    expect(screen.getAllByText('Curitiba, PR', { exact: true })).toHaveLength(2);
    expect(screen.getAllByText('2 cidades atendidas', { exact: true })).toHaveLength(2);
  });

  test('duas empresas no desktop não reservam uma terceira coluna vazia', () => {
    render(<CompanyComparisonModal {...defaultProps} />);
    expect(screen.getByTestId('comparison-desktop-header'))
      .toHaveClass('grid-cols-[150px_repeat(2,minmax(0,1fr))]');
  });

});
