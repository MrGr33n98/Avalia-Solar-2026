// Sitemaps devem continuar servindo a última versão válida quando a API falha logo após
// um deploy, e o blog não pode buscar cada artigo de novo (N+1 que também somava views).

class TestResponse {
  status: number;
  headers: Map<string, string>;
  private readonly body: string;

  constructor(body: string, init?: { status?: number; headers?: Record<string, string> }) {
    this.body = body;
    this.status = init?.status ?? 200;
    this.headers = new Map(Object.entries(init?.headers ?? {}));
  }

  async text() {
    return this.body;
  }
}

if (typeof (globalThis as { Response?: unknown }).Response === 'undefined') {
  (globalThis as { Response?: unknown }).Response = TestResponse;
}

const mockGetEntries = jest.fn();

jest.mock('@/lib/seo/sitemap-builders', () => ({
  SITEMAP_SECTIONS: ['companies'],
  getSitemapEntriesBySection: (...args: unknown[]) => mockGetEntries(...args),
  serializeSitemapUrlset: (entries: Array<{ url: string }>) =>
    `<urlset>${entries.map((entry) => entry.url).join(',')}</urlset>`,
}));

describe('rota de seção do sitemap', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    mockGetEntries.mockReset();
  });

  it('serve a última versão válida quando a API falha depois', async () => {
    const { GET } = await import('@/app/sitemaps/[section]/sitemap.xml/route');
    mockGetEntries.mockResolvedValueOnce([{ url: 'https://www.avaliasolar.com.br/companies/a' }]);
    const ok = (await GET({} as never, { params: { section: 'companies' } })) as unknown as TestResponse;
    expect(ok.status).toBe(200);

    mockGetEntries.mockRejectedValueOnce(new Error('timeout'));
    const stale = (await GET({} as never, { params: { section: 'companies' } })) as unknown as TestResponse;
    expect(stale.status).toBe(200);
    expect(stale.headers.get('X-Sitemap-Stale')).toBe('1');
    expect(await stale.text()).toContain('/companies/a');
  });
});
