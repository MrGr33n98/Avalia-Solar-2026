// Spec 034 — G-NAV-01/03/04: capability comercial e estado ativo sensível à query.
describe('Buyer commerce capability (Spec 034)', () => {
  const params = (query: string) => new URLSearchParams(query);

  function loadWith(flags: { REVIEWS_ONLY_MVP: boolean; BUYER_PROPOSALS_ENABLED: boolean }) {
    let mod: typeof import('./reviewerNavigation') | undefined;
    jest.isolateModules(() => {
      jest.doMock('@/lib/mvp-reviews', () => flags);
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      mod = require('./reviewerNavigation');
    });
    return mod!;
  }

  it('mantém o registry MVP (com Chat, sem Propostas) quando a capability está OFF', () => {
    const nav = loadWith({ REVIEWS_ONLY_MVP: true, BUYER_PROPOSALS_ENABLED: false });
    expect(nav.reviewerNavItems.map((item) => item.id)).toEqual([
      'dashboard',
      'reviews',
      'favorites',
      'chat',
      'solutions',
      'achievements',
      'profile',
    ]);
    expect(nav.reviewerNavItems.some((item) => item.id === 'proposals')).toBe(false);
  });

  it('inclui Propostas e Chat sem reativar Creator/Social quando a capability está ON', () => {
    const nav = loadWith({ REVIEWS_ONLY_MVP: true, BUYER_PROPOSALS_ENABLED: true });
    expect(nav.reviewerNavItems.map((item) => item.id)).toEqual([
      'dashboard',
      'proposals',
      'chat',
      'reviews',
      'favorites',
      'solutions',
      'achievements',
      'profile',
    ]);
    expect(nav.mobileBottomNavItems.map((item) => item.id)).toEqual(['dashboard', 'chat']);
    expect(nav.mobileDrawerItems.map((item) => item.id)).toEqual(['proposals', 'reviews', 'favorites', 'solutions', 'achievements', 'profile']);
    expect([...nav.mobileBottomNavItems, ...nav.mobileDrawerItems].map(item => item.id).sort()).toEqual(nav.reviewerNavItems.map(item => item.id).sort());
  });

  it('resolve o item ativo pela query, não só pelo pathname', () => {
    const nav = loadWith({ REVIEWS_ONLY_MVP: true, BUYER_PROPOSALS_ENABLED: true });
    const proposals = '/review-dashboard/proposals';
    expect(nav.resolveActiveNavId(proposals, params('proposal=7'))).toBe('proposals');
    expect(nav.resolveActiveNavId(proposals, params('proposal=7&view=conversation'))).toBe('chat');
    expect(nav.resolveActiveNavId('/chat', params(''))).toBe('chat');
    expect(nav.resolveActiveNavId('/review-dashboard', params(''))).toBe('dashboard');
    expect(nav.resolveActiveNavId('/review-dashboard/reviews/12', params(''))).toBe('reviews');
  });

  it('não ativa Chat quando a capability está OFF', () => {
    const nav = loadWith({ REVIEWS_ONLY_MVP: true, BUYER_PROPOSALS_ENABLED: false });
    expect(
      nav.resolveActiveNavId('/review-dashboard/proposals', params('view=conversation'))
    ).toBeNull();
  });

  it('leva o Chat de volta à conversa da proposta aberta, só com ID numérico', () => {
    const nav = loadWith({ REVIEWS_ONLY_MVP: true, BUYER_PROPOSALS_ENABLED: true });
    const chat = nav.reviewerNavItems.find((item) => item.id === 'chat')!;
    expect(nav.resolveNavHref(chat, params('proposal=42'))).toBe(
      '/review-dashboard/proposals?proposal=42&view=conversation'
    );
    expect(nav.resolveNavHref(chat, params('proposal=42%26x%3D1'))).toBe('/chat');
    expect(nav.resolveNavHref(chat, params(''))).toBe('/chat');
  });
});
