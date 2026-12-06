import robots from '@/app/robots';
import { FOOTER_DISCOVERY_SECTIONS } from '@/lib/site';
import { publicNavigationText } from '@/lib/i18n/public-navigation-copy';
import manifest from '../../public/mcp-server.json';
import catalog from '../../public/mcp-tools.json';
import { MCP_ENDPOINT, MCP_SCOPE, MCP_TOOLS } from '@/lib/mcp/public-docs';

describe('public MCP discovery', () => {
  it('documents the same remote endpoint and read-only baseline', () => {
    expect(manifest.remotes).toEqual([{ type: 'streamable-http', url: catalog.endpoint }]);
    expect(catalog.scope).toBe('mcp:public:read');
    expect(catalog.availability).toBe('not_a_live_availability_check');
    expect(catalog.tools.map((tool) => tool.name)).toEqual([
      'list_integrators', 'show_integrator_profile', 'list_solar_categories',
      'get_integrator_reputation', 'compare_integrators',
    ]);
  });

  it('preserves private path exclusions and the single sitemap index', () => {
    const config = robots();
    const rules = Array.isArray(config.rules) ? config.rules[0] : config.rules;
    expect(rules.userAgent).toBe('*');
    expect(rules.disallow).toEqual(expect.arrayContaining(['/admin/', '/api/', '/dashboard/', '/review-dashboard/', '/company-dashboard/']));
    expect(config.sitemap).toEqual(['https://www.avaliasolar.com.br/sitemap-index.xml']);
  });

  it('exposes the documentation in the actual localized footer', () => {
    const link = FOOTER_DISCOVERY_SECTIONS.support.find((item) => item.href === '/mcp');
    expect(link).toBeDefined();
    expect(publicNavigationText('en', link!.label)).toBe('MCP integration for AI');
  });

  it('documents parameters and an example for every catalog tool on /mcp', () => {
    expect(MCP_ENDPOINT).toBe(catalog.endpoint);
    expect(MCP_SCOPE).toBe(catalog.scope);
    expect(MCP_TOOLS.map((tool) => tool.name)).toEqual(catalog.tools.map((tool) => tool.name));
    for (const tool of MCP_TOOLS) {
      expect(tool.params.length).toBeGreaterThan(0);
      expect(tool.examplePrompt.length).toBeGreaterThan(10);
    }
    const compare = MCP_TOOLS.find((tool) => tool.name === 'compare_integrators');
    expect(compare?.params.find((param) => param.required)?.name).toBe('company_ids');
  });
});
