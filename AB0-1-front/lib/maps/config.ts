/**
 * Centralized map provider configuration for Avalia Geo Engine.
 * Reads NEXT_PUBLIC_* environment variables baked at build time.
 */

export type CartoBasemapStyle = 'voyager' | 'dark_all';

export const CARTO_ATTRIBUTION =
  '&copy; <a href="https://carto.com/attributions">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export const ARCGIS_SATELLITE_TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

export const ARCGIS_SATELLITE_ATTRIBUTION =
  'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community';

export function getCartoApiKey(overrideKey?: string | null): string | null {
  const raw = overrideKey !== undefined ? overrideKey : process.env.NEXT_PUBLIC_CARTO_BASEMAP_API_KEY;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : null;
}

export function getFallbackTileUrl(overrideFallbackUrl?: string | null): string | null {
  const raw =
    overrideFallbackUrl !== undefined
      ? overrideFallbackUrl
      : process.env.NEXT_PUBLIC_MAP_FALLBACK_TILE_URL;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : null;
}

export function buildCartoTileUrl(
  style: CartoBasemapStyle,
  overrideKey?: string | null
): string | null {
  const key = getCartoApiKey(overrideKey);
  if (!key) {
    return null;
  }

  const encodedKey = encodeURIComponent(key);
  if (style === 'dark_all') {
    return `https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?key=${encodedKey}`;
  }

  return `https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=${encodedKey}`;
}

