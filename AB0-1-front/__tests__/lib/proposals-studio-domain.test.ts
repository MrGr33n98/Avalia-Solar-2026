import {
  DEFAULT_PROPOSAL_STUDIO_STATE,
  parseProposalStudioState,
  serializeProposalStudioToTerms,
} from '@/lib/proposals/domain';

describe('serializeProposalStudioToTerms', () => {
  it('não envia termos com valor vazio (o backend exige value presente)', () => {
    const terms = serializeProposalStudioToTerms({ ...DEFAULT_PROPOSAL_STUDIO_STATE });

    expect(terms.length).toBeGreaterThan(0);
    terms.forEach((term) => expect(term.value.trim()).not.toBe(''));
  });

  it('grava a condição de pagamento na chave canônica payment_terms lida pelo comprador', () => {
    const terms = serializeProposalStudioToTerms({
      ...DEFAULT_PROPOSAL_STUDIO_STATE,
      paymentCondition: 'Pix à vista',
    });

    expect(terms.find((term) => term.key === 'payment_terms')?.value).toBe('Pix à vista');
    expect(terms.some((term) => term.key === 'payment_conditions')).toBe(false);
  });

  it('remove chaves legadas duplicadas e preserva termos do wizard', () => {
    const terms = serializeProposalStudioToTerms(
      { ...DEFAULT_PROPOSAL_STUDIO_STATE, paymentCondition: 'Cartão em 12x' },
      [
        { key: 'payment_conditions', label: 'Condições de Pagamento', value: 'antigo' },
        { key: 'payment_terms', label: 'Condições de pagamento', value: 'wizard' },
        { key: 'studio_validity_date', label: 'Data de Validade Comercial', value: '2026-01-01' },
        { key: 'warranty', label: 'Garantia', value: '12 anos' },
      ]
    );

    expect(terms.filter((term) => term.key.startsWith('payment')).map((t) => t.value)).toEqual([
      'Cartão em 12x',
    ]);
    expect(terms.some((term) => term.key === 'studio_validity_date')).toBe(false);
    expect(terms.find((term) => term.key === 'warranty')?.value).toBe('12 anos');
    terms.forEach((term, index) => expect(term.position).toBe(index));
  });
});

describe('parseProposalStudioState', () => {
  it('lê a condição de pagamento da chave canônica e aceita a legada', () => {
    expect(
      parseProposalStudioState([{ key: 'payment_terms', label: 'x', value: 'Boleto' }])
        .paymentCondition
    ).toBe('Boleto');
    expect(
      parseProposalStudioState([{ key: 'payment_conditions', label: 'x', value: 'Pix' }])
        .paymentCondition
    ).toBe('Pix');
  });
});

describe('DEFAULT_PROPOSAL_STUDIO_STATE', () => {
  it('não traz afirmações comerciais pré-preenchidas sobre a empresa', () => {
    const text = [
      DEFAULT_PROPOSAL_STUDIO_STATE.sectionAboutCompanyContent,
      DEFAULT_PROPOSAL_STUDIO_STATE.sectionWarrantiesContent,
      DEFAULT_PROPOSAL_STUDIO_STATE.paymentCondition,
      DEFAULT_PROPOSAL_STUDIO_STATE.commercialNotes,
    ].join(' ');

    expect(text).not.toMatch(/\d+\s*anos/);
    expect(text).not.toMatch(/84x/);
  });
});

describe('getProposalApiErrorMessage', () => {
  const { getProposalApiErrorMessage } = jest.requireActual('@/lib/proposals/domain');

  it('usa a mensagem do Rails em erros 4xx', () => {
    expect(
      getProposalApiErrorMessage(
        { status: 422, details: { errors: ['Value não pode ficar em branco'] } },
        'x'
      )
    ).toBe('Value não pode ficar em branco');
    expect(
      getProposalApiErrorMessage(
        { status: 422, details: { error: 'A proposta publicada deve receber uma nova versão' } },
        'x'
      )
    ).toBe('A proposta publicada deve receber uma nova versão');
  });

  it('usa o fallback em erros de rede ou 5xx', () => {
    expect(getProposalApiErrorMessage(new Error('boom'), 'fallback')).toBe('fallback');
    expect(
      getProposalApiErrorMessage({ status: 500, details: { error: 'stack' } }, 'fallback')
    ).toBe('fallback');
  });
});

describe('rótulos pt-BR', () => {
  const domain = jest.requireActual('@/lib/proposals/domain');

  it('traduz eventos, status de versão e reuniões', () => {
    expect(domain.getProposalEventLabel('proposal.version_created')).toBe('Nova versão criada');
    expect(domain.getProposalEventLabel('desconhecido.x')).toBe('Atualização registrada');
    expect(domain.getProposalVersionStatusLabel('published')).toBe('Publicada');
    expect(domain.getMeetingTypeLabel('site_visit')).toBe('Visita técnica');
    expect(domain.getMeetingStatusLabel('requested')).toBe('Solicitada');
  });
});

describe('herança das configurações da empresa', () => {
  const domain = jest.requireActual('@/lib/proposals/domain');
  const settings = {
    pdf_colors: { primary: '#123456', secondary: '#000000', accent: '#ffffff' },
    pdf_sections: [
      {
        id: '1',
        key: 'sobre_empresa',
        label: 'Sobre a empresa',
        enabled: true,
        content: 'Somos a Solar Pro.',
      },
      { id: '4', key: 'garantias', label: 'Garantias', enabled: false, content: '' },
    ],
    payment_conditions: [
      { id: 'boleto', name: 'Boleto', enabled: true, installments: 1, discountPercent: 5 },
      {
        id: 'cartao',
        name: 'Cartão de crédito',
        enabled: true,
        installments: 12,
        discountPercent: 0,
      },
      { id: 'pix', name: 'Transferência', enabled: false },
    ],
  };

  it('proposta sem personalização herda cor, seções e pagamento da empresa', () => {
    const state = domain.buildProposalStudioState(
      { terms: [], valid_until: '2027-02-01' },
      settings
    );

    expect(state.mainColor).toBe('#123456');
    expect(state.sectionAboutCompany).toBe(true);
    expect(state.sectionAboutCompanyContent).toBe('Somos a Solar Pro.');
    expect(state.sectionWarranties).toBe(false);
    expect(state.paymentCondition).toBe('Boleto (5% de desconto) · Cartão de crédito (até 12x)');
    expect(state.validityDate).toBe('2027-02-01');
  });

  it('personalização própria da proposta prevalece sobre a empresa', () => {
    const state = domain.buildProposalStudioState(
      { terms: [{ key: 'studio_main_color', label: 'Cor', value: '#abcdef' }] },
      settings
    );

    expect(state.mainColor).toBe('#abcdef');
    expect(state.sectionAboutCompanyContent).toBe('');
  });

  it('sem configurações da empresa mantém o estado vazio (nada inventado)', () => {
    const state = domain.buildProposalStudioState({ terms: [] }, null);
    expect(state.paymentCondition).toBe('');
    expect(state.sectionAboutCompanyContent).toBe('');
  });
});
