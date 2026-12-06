import {
  ARCGIS_SATELLITE_ATTRIBUTION,
  ARCGIS_SATELLITE_TILE_URL,
  CARTO_ATTRIBUTION,
  buildCartoTileUrl,
  getFallbackTileUrl,
  type CartoBasemapStyle,
} from './config';

export type MapProviderId = 'carto' | 'arcgis_satellite' | 'custom_fallback' | 'unavailable';

export interface ResolveMapTileProviderOptions {
  isDark?: boolean;
  mapType?: 'streets' | 'satellite';
  apiKey?: string | null;
  fallbackTileUrl?: string | null;
}

export interface ResolvedMapTileProvider {
  id: MapProviderId;
  style: CartoBasemapStyle | 'satellite';
  url: string | null;
  attribution: string;
  requiresApiKey: boolean;
  isAuthenticated: boolean;
}

/**
 * Resolves the active tile provider for Leaflet maps without exposing
 * unauthenticated CARTO endpoints that return "API KEY REQUIRED".
 */
export function resolveMapTileProvider(
  options: ResolveMapTileProviderOptions = {}
): ResolvedMapTileProvider {
  const { isDark = false, mapType = 'streets', apiKey, fallbackTileUrl } = options;

  if (mapType === 'satellite') {
    return {
      id: 'arcgis_satellite',
      style: 'satellite',
      url: ARCGIS_SATELLITE_TILE_URL,
      attribution: ARCGIS_SATELLITE_ATTRIBUTION,
      requiresApiKey: false,
      isAuthenticated: true,
    };
  }

  const style: CartoBasemapStyle = isDark ? 'dark_all' : 'voyager';
  const cartoUrl = buildCartoTileUrl(style, apiKey);
  if (cartoUrl) {
    return {
      id: 'carto',
      style,
      url: cartoUrl,
      attribution: CARTO_ATTRIBUTION,
      requiresApiKey: true,
      isAuthenticated: true,
    };
  }

  const customFallback = getFallbackTileUrl(fallbackTileUrl);
  if (customFallback) {
    return {
      id: 'custom_fallback',
      style,
      url: customFallback,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      requiresApiKey: false,
      isAuthenticated: true,
    };
  }

  return {
    id: 'unavailable',
    style,
    url: null,
    attribution: CARTO_ATTRIBUTION,
    requiresApiKey: true,
    isAuthenticated: false,
  };
}

