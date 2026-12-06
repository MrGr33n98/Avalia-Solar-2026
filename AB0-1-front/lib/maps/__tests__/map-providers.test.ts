import { buildCartoTileUrl, getCartoApiKey } from '../config';
import { resolveMapTileProvider } from '../providers';
import { resetMapTileIssueTelemetry, trackMapTileIssue } from '../telemetry';

describe('Avalia Geo Engine - Map Providers', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.NEXT_PUBLIC_CARTO_BASEMAP_API_KEY;
    delete process.env.NEXT_PUBLIC_MAP_FALLBACK_TILE_URL;
    resetMapTileIssueTelemetry();
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('builds authenticated voyager and dark_all CARTO URLs when API key is configured', () => {
    process.env.NEXT_PUBLIC_CARTO_BASEMAP_API_KEY = 'cb1_test_key+123';

    expect(getCartoApiKey()).toBe('cb1_test_key+123');
    expect(buildCartoTileUrl('voyager')).toBe(
      'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=cb1_test_key%2B123'
    );
    expect(buildCartoTileUrl('dark_all')).toBe(
      'https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?key=cb1_test_key%2B123'
    );
  });

  it('never returns unauthenticated CARTO URLs when API key is missing', () => {
    const provider = resolveMapTileProvider({ isDark: false });

    expect(provider.id).toBe('unavailable');
    expect(provider.url).toBeNull();
    expect(provider.isAuthenticated).toBe(false);
  });

  it('uses custom fallback tile URL when CARTO API key is missing and fallback is configured', () => {
    process.env.NEXT_PUBLIC_MAP_FALLBACK_TILE_URL = 'https://tiles.avaliasolar.com.br/{z}/{x}/{y}.png';

    const provider = resolveMapTileProvider({ isDark: true });

    expect(provider.id).toBe('custom_fallback');
    expect(provider.url).toBe('https://tiles.avaliasolar.com.br/{z}/{x}/{y}.png');
    expect(provider.isAuthenticated).toBe(true);
  });

  it('uses ArcGIS World Imagery in satellite mode without requiring a CARTO key', () => {
    const provider = resolveMapTileProvider({ mapType: 'satellite' });

    expect(provider.id).toBe('arcgis_satellite');
    expect(provider.url).toContain('server.arcgisonline.com');
    expect(provider.requiresApiKey).toBe(false);
  });

  it('deduplicates telemetry warnings per component and reason', () => {
    const capture = jest.fn();
    (window as unknown as { posthog?: { capture: jest.Mock } }).posthog = { capture };

    trackMapTileIssue('MapProvider', 'missing_api_key');
    trackMapTileIssue('MapProvider', 'missing_api_key');

    expect(capture).toHaveBeenCalledTimes(1);
    expect(capture).toHaveBeenCalledWith('map_tile_issue', {
      component: 'MapProvider',
      reason: 'missing_api_key',
    });
  });
});

