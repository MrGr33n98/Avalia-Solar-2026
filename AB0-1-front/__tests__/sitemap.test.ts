import sitemap from '@/app/sitemap';
import robots from '@/app/robots';
import {
  getCompanySitemapEntries,
  getSitemapEntriesBySection,
  getSitemapIndexEntries,
  serializeSitemapIndex,
} from '@/lib/seo/sitemap-builders';
import { STATIC_SITEMAP_LAST_MODIFIED } from '@/lib/site';

describe('sitemap', () => {
  beforeEach(() => {
    if (!global.fetch) {
      Object.defineProperty(global, 'fetch', {
        value: jest.fn(),
        writable: true,
      });
    }

    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ data: [] }),
    } as Response);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('includes trust pages and omits auth routes', async () => {
    const entries = await sitemap();
    const urls = entries.map((entry) => entry.url);

    expect(urls).toContain('https://www.avaliasolar.com.br/about');
    expect(urls).toContain('https://www.avaliasolar.com.br/contact');
    expect(urls).toContain('https://www.avaliasolar.com.br/help');
    expect(urls).toContain('https://www.avaliasolar.com.br/press');
    expect(urls).toContain('https://www.avaliasolar.com.br/careers');
    expect(urls).toContain('https://www.avaliasolar.com.br/privacy');
    expect(urls).toContain('https://www.avaliasolar.com.br/terms');
    expect(urls).toContain('https://www.avaliasolar.com.br/cookies');
    expect(urls).not.toContain('https://www.avaliasolar.com.br/login');
    expect(urls).not.toContain('https://www.avaliasolar.com.br/register');

    const staticEntries = entries.filter((entry) =>
      [
        'https://www.avaliasolar.com.br/',
        'https://www.avaliasolar.com.br/blog',
        'https://www.avaliasolar.com.br/companies',
        'https://www.avaliasolar.com.br/products',
        'https://www.avaliasolar.com.br/about',
        'https://www.avaliasolar.com.br/contact',
        'https://www.avaliasolar.com.br/help',
        'https://www.avaliasolar.com.br/press',
        'https://www.avaliasolar.com.br/careers',
        'https://www.avaliasolar.com.br/privacy',
        'https://www.avaliasolar.com.br/terms',
        'https://www.avaliasolar.com.br/cookies',
      ].includes(entry.url)
    );

    expect(new Set(staticEntries.map((entry) => entry.lastModified)).size).toBe(1);
    expect(staticEntries[0].lastModified).toBe(STATIC_SITEMAP_LAST_MODIFIED);
  });

  it('exposes a sitemap index with non-empty enabled sections and real lastmod', async () => {
    jest.spyOn(global, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('sitemaps/products')) {
        return {
          ok: true,
          json: async () => ({
            data: [
              {
                id: 10,
                slug: '10-inversor-5kw',
                name: 'Inversor 5kW',
                updated_at: '2026-12-01T10:00:00Z',
                image_url: 'https://cdn.avaliasolar.com.br/inv.png',
              },
            ],
          }),
        } as Response;
      }
      if (url.includes('sitemaps/companies')) {
        return {
          ok: true,
          json: async () => ({
            data: [
              {
                id: 1,
                slug: 'empresa-alpha',
                name: 'Empresa Alpha',
                updated_at: '2026-12-02T12:00:00Z',
                logo_url: 'https://cdn.avaliasolar.com.br/logo.png',
              },
            ],
          }),
        } as Response;
      }
      return { ok: true, json: async () => ({ data: [] }) } as Response;
    });

    const indexEntries = await getSitemapIndexEntries();
    const indexXml = await serializeSitemapIndex();

    const locs = indexEntries.map((e) => e.loc);
    expect(locs).toContain('https://www.avaliasolar.com.br/sitemaps/static/sitemap.xml');
    expect(locs).toContain('https://www.avaliasolar.com.br/sitemaps/products/sitemap.xml');
    expect(locs).toContain('https://www.avaliasolar.com.br/sitemaps/companies/sitemap.xml');
    expect(locs).not.toContain('https://www.avaliasolar.com.br/sitemaps/creators/sitemap.xml');
    expect(locs).not.toContain('https://www.avaliasolar.com.br/sitemaps/services/sitemap.xml');

    const productsEntry = indexEntries.find((e) => e.loc.endsWith('/sitemaps/products/sitemap.xml'));
    expect(productsEntry?.lastmod).toBe('2026-12-01T10:00:00.000Z');
    expect(indexXml).toContain('<lastmod>2026-12-01T10:00:00.000Z</lastmod>');
  });

  it('includes products and deduplicated HTTPS images in serialized XML', async () => {
    const { serializeSitemapUrlset } = await import('@/lib/seo/sitemap-builders');
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        data: [
          {
            id: 42,
            slug: '42-painel-550w',
            name: 'Painel 550W',
            updated_at: '2026-12-01T00:00:00Z',
            image_url: 'https://cdn.avaliasolar.com.br/painel.png',
          },
          {
            id: 43,
            slug: '43-inversor-http',
            name: 'Inversor HTTP',
            updated_at: '2026-12-01T00:00:00Z',
            image_url: 'http://insecure.example/bad.png',
          },
        ],
      }),
    } as Response);

    const entries = await getSitemapEntriesBySection('products');
    const xml = serializeSitemapUrlset(entries);

    expect(xml).toContain('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"');
    expect(xml).toContain('https://www.avaliasolar.com.br/products/42-painel-550w');
    expect(xml).toContain('<image:loc>https://cdn.avaliasolar.com.br/painel.png</image:loc>');
    expect(xml).not.toContain('http://insecure.example/bad.png');
  });

  it('includes real company service URLs in a dedicated indexable sitemap', async () => {
    jest.spyOn(global, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      return {
        ok: true,
        json: async () => ({
          data: url.includes('sitemaps/services')
            ? [
                {
                  company_slug: 'empresa-teste',
                  service_slug: 'instalacao-bess',
                  updated_at: '2026-11-05T00:00:00Z',
                },
              ]
            : [],
        }),
      } as Response;
    });

    const entries = await getSitemapEntriesBySection('services');
    expect(entries.map((entry) => entry.url)).toContain(
      'https://www.avaliasolar.com.br/companies/empresa-teste/services/instalacao-bess'
    );
    expect(entries).toHaveLength(1);
  });

  it('paginates the company feed beyond the API limit of 100 records', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      id: index + 1,
      name: `Empresa ${index + 1}`,
      slug: `empresa-${index + 1}`,
    }));
    const secondPage = [{ id: 101, name: 'Empresa 101', slug: 'empresa-101' }];

    const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async (input) => {
      const page = new URL(String(input), 'http://localhost').searchParams.get('page');
      return {
        ok: true,
        status: 200,
        json: async () =>
          page === '1'
            ? { data: firstPage, meta: { pagination: { total_pages: 2, next_page: 2 } } }
            : { data: secondPage, meta: { pagination: { total_pages: 2, next_page: null } } },
      } as Response;
    });
    fetchMock.mockClear();

    const entries = await getCompanySitemapEntries();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(entries).toHaveLength(101);
    expect(entries.map((entry) => entry.url)).toContain(
      'https://www.avaliasolar.com.br/companies/empresa-101'
    );
  });

  it('falha explicitamente quando o feed de empresas está indisponível', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({ error: 'unavailable' }),
    } as Response);

    await expect(getCompanySitemapEntries()).rejects.toThrow('HTTP 503');
  });

  it('gera o sitemap do blog com uma única chamada à listagem de artigos publicados', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        data: [
          { slug: 'guia-energia-solar', updated_at: '2026-11-01T00:00:00Z' },
          { slug: '', updated_at: '2026-11-02T00:00:00Z' },
        ],
      }),
    } as Response);

    fetchSpy.mockClear();
    const entries = await getSitemapEntriesBySection('blog');

    const urls = fetchSpy.mock.calls.map(([input]) => String(input));
    expect(urls.filter((url) => /\/articles\?/.test(url))).toHaveLength(1);
    expect(urls.filter((url) => /\/articles\/[^?]/.test(url))).toEqual([]);
    expect(entries.map((entry) => entry.url)).toEqual([
      'https://www.avaliasolar.com.br/blog/guia-energia-solar',
    ]);
  });

  it('keeps robots pointing to the sitemap index as the primary discovery source', () => {
    const robotsConfig = robots();

    expect(robotsConfig.sitemap).toEqual(['https://www.avaliasolar.com.br/sitemap-index.xml']);
  });

  it('generates the static segment without private or utility routes', async () => {
    const entries = await getSitemapEntriesBySection('static');
    const urls = entries.map((entry) => entry.url);

    expect(urls).toContain('https://www.avaliasolar.com.br/');
    expect(urls).toContain('https://www.avaliasolar.com.br/companies');
    expect(urls).toContain('https://www.avaliasolar.com.br/help');
    expect(urls).not.toContain('https://www.avaliasolar.com.br/search');
    expect(urls).not.toContain('https://www.avaliasolar.com.br/compare');
    expect(urls).not.toContain('https://www.avaliasolar.com.br/dashboard');
  });

  it('keeps weak local SEO pages out of the local sitemap segment', async () => {
    jest.spyOn(global, 'fetch').mockImplementation(async () => {
      return {
        ok: true,
        json: async () => ({
          data: [
            {
              path: '/companies/energia-solar/sc/florianopolis',
              priority: 0.72,
            },
          ],
        }),
      } as Response;
    });

    const entries = await getSitemapEntriesBySection('local-solar');
    const urls = entries.map((entry) => entry.url);

    expect(urls).toContain(
      'https://www.avaliasolar.com.br/companies/energia-solar/sc/florianopolis'
    );
    expect(urls).not.toContain('https://www.avaliasolar.com.br/companies/energia-solar/ac');
  });
});
