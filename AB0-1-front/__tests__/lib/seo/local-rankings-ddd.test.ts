import {
  groupLocalRankings,
  normalizeLocalRankingRecord,
  humanizeSlug,
  type RawLocalRankingRecord,
} from '@/lib/seo/local-rankings/domain';
import {
  fetchEligibleLocalRankings,
  fetchCategoryNameMap,
} from '@/lib/seo/local-rankings/repository';

describe('LocalRankingsDiscovery DDD Domain (INV-01 & INV-02)', () => {
  it('rejeita UFs inválidas, slugs malformados e campos vazios', () => {
    expect(
      normalizeLocalRankingRecord({
        category_slug: 'energia-solar',
        state: 'XX',
        city_slug: 'cuiaba',
      })
    ).toBeNull();

    expect(
      normalizeLocalRankingRecord({
        category_slug: 'energia solar invalida',
        state: 'MT',
        city_slug: 'cuiaba',
      })
    ).toBeNull();

    expect(
      normalizeLocalRankingRecord({
        category_slug: 'energia-solar',
        state: 'MT',
        city_slug: '',
      })
    ).toBeNull();
  });

  it('nunca faz produto cartesiano: gera exclusivamente os links presentes no payload real (INV-01)', () => {
    const rawEntries: RawLocalRankingRecord[] = [
      { category_slug: 'energia-solar', state: 'MT', city_slug: 'cuiaba', city_name: 'Cuiabá', companies_count: 15 },
      { category_slug: 'carregadores-residenciais', state: 'SP', city_slug: 'sao-paulo', companies_count: 8 },
      // duplicata com case diferente deve ser eliminada
      { category_slug: 'ENERGIA-SOLAR', state: 'mt', city_slug: 'cuiaba', city_name: 'Cuiabá', companies_count: 15 },
    ];

    const groups = groupLocalRankings(rawEntries, {
      'energia-solar': 'Energia Solar',
      'carregadores-residenciais': 'Carregadores Residenciais',
    });

    expect(groups).toHaveLength(2);
    const totalLinks = groups.reduce(
      (sum, cat) => sum + cat.states.reduce((s, st) => s + st.cities.length, 0),
      0
    );
    // 2 entradas únicas -> exatamente 2 links (nunca 2x2=4!)
    expect(totalLinks).toBe(2);

    const energiaSolar = groups.find((g) => g.slug === 'energia-solar')!;
    expect(energiaSolar.name).toBe('Energia Solar');
    expect(energiaSolar.states).toHaveLength(1);
    expect(energiaSolar.states[0].stateCode).toBe('MT');
    expect(energiaSolar.states[0].stateName).toBe('Mato Grosso');
    expect(energiaSolar.states[0].cities).toEqual([
      expect.objectContaining({
        slug: 'cuiaba',
        name: 'Cuiabá',
        href: '/melhores-empresas/energia-solar/mt/cuiaba',
        companiesCount: 15,
      }),
    ]);

    const carregadores = groups.find((g) => g.slug === 'carregadores-residenciais')!;
    expect(carregadores.states[0].cities[0].name).toBe('São Paulo');
    expect(carregadores.states[0].cities[0].href).toBe(
      '/melhores-empresas/carregadores-residenciais/sp/sao-paulo'
    );
  });

  it('ordena categorias por volume de rankings desc e desempate alfabético', () => {
    const groups = groupLocalRankings(
      [
        { category_slug: 'baterias', state: 'sp', city_slug: 'campinas' },
        { category_slug: 'energia-solar', state: 'mt', city_slug: 'cuiaba' },
        { category_slug: 'energia-solar', state: 'mt', city_slug: 'rondonopolis' },
      ],
      { baterias: 'Baterias', 'energia-solar': 'Energia Solar' }
    );

    expect(groups.map((g) => g.slug)).toEqual(['energia-solar', 'baterias']);
    expect(groups[0].totalRankings).toBe(2);
    expect(groups[0].states[0].cities.map((c) => c.slug)).toEqual(['cuiaba', 'rondonopolis']);
  });

  it('humaniza slugs quando o mapa de categorias não está disponível', () => {
    expect(humanizeSlug('sao-jose-do-rio-preto')).toBe('Sao Jose Do Rio Preto');
    const groups = groupLocalRankings([
      { category_slug: 'usinas-solares', state: 'go', city_slug: 'rio-verde' },
    ]);
    expect(groups[0].name).toBe('Usinas Solares');
  });
});

describe('LocalRankingsDiscovery Repository Resilience (INV-03)', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('retorna lista vazia (fail-closed) quando o backend responde 503 ou falha de rede', async () => {
    const errSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({ error: 'unavailable' }),
    } as unknown as Response);

    const result503 = await fetchEligibleLocalRankings();
    expect(result503).toEqual([]);

    global.fetch = jest.fn().mockRejectedValue(new Error('ETIMEDOUT'));
    const resultNetwork = await fetchEligibleLocalRankings();
    expect(resultNetwork).toEqual([]);

    expect(errSpy).toHaveBeenCalled();
  });

  it('degrada fetchCategoryNameMap para mapa vazio em erro sem lançar exceção', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    global.fetch = jest.fn().mockRejectedValue(new Error('network down'));
    const map = await fetchCategoryNameMap();
    expect(map).toEqual({});
  });
});

describe('Legacy 404 Redirects in next.config.js (INV-04)', () => {
  it('configura redirects 301 permanentes para rotas legadas encontradas no GSC', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const nextConfig = require('../../../next.config.js');
    const redirects = await nextConfig.redirects();

    const findRedirect = (source: string) =>
      redirects.find((r: { source: string; destination: string; permanent: boolean }) => r.source === source);

    expect(findRedirect('/advertise')).toMatchObject({ destination: '/pricing', permanent: true });
    expect(findRedirect('/categories/:slug/reviews')).toMatchObject({
      destination: '/categories/:slug',
      permanent: true,
    });
    expect(findRedirect('/categories/:slug/guides')).toMatchObject({
      destination: '/categories/:slug',
      permanent: true,
    });
    expect(findRedirect('/categories/:slug/about')).toMatchObject({
      destination: '/categories/:slug',
      permanent: true,
    });
    expect(findRedirect('/companies/:slug/reviews')).toMatchObject({
      destination: '/companies/:slug',
      permanent: true,
    });
    expect(findRedirect('/blog/www.avaliasolar.com.br')).toMatchObject({
      destination: '/',
      permanent: true,
    });
  });
});
