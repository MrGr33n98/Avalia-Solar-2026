import { legacyProposalsDestination } from './reviewer-legacy-routes';

describe('legacyProposalsDestination (Spec 034, G-NAV-02)', () => {
  it('redireciona para o workspace canônico sem query', () => {
    expect(legacyProposalsDestination()).toBe('/review-dashboard/proposals');
  });

  it('preserva deep links, inclusive parâmetros repetidos', () => {
    expect(
      legacyProposalsDestination({ proposal: '7', view: 'conversation', tag: ['a', 'b'] })
    ).toBe('/review-dashboard/proposals?proposal=7&view=conversation&tag=a&tag=b');
  });

  it('codifica valores para não injetar parâmetros extras', () => {
    expect(legacyProposalsDestination({ proposal: '7&view=choose' })).toBe(
      '/review-dashboard/proposals?proposal=7%26view%3Dchoose'
    );
  });
});
