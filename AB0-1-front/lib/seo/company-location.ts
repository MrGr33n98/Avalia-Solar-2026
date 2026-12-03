export const BR_UFS = new Set([
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
]);

const LEGACY_FOREIGN_ISO: Record<string, string> = {
  HO: 'NL',
  FI: 'FI',
  SU: 'CH',
  EU: 'US',
  TA: 'TW',
  CH: 'CN',
  IT: 'IT',
  DI: 'DK',
};

const COUNTRY_NAMES_PT: Record<string, string> = {
  BR: 'Brasil',
  NL: 'Holanda',
  DE: 'Alemanha',
  US: 'Estados Unidos',
  CN: 'China',
  CH: 'Suíça',
  DK: 'Dinamarca',
  IT: 'Itália',
  ES: 'Espanha',
  FR: 'França',
  GB: 'Reino Unido',
  JP: 'Japão',
  KR: 'Coreia do Sul',
  AT: 'Áustria',
  BE: 'Bélgica',
  CA: 'Canadá',
  AU: 'Austrália',
  IN: 'Índia',
  IL: 'Israel',
  NO: 'Noruega',
  PL: 'Polônia',
  PT: 'Portugal',
  SG: 'Singapura',
  SE: 'Suécia',
  TW: 'Taiwan',
  FI: 'Finlândia',
  RS: 'Sérvia',
  TR: 'Turquia',
  PK: 'Paquistão',
  PH: 'Filipinas',
  MX: 'México',
  CL: 'Chile',
  AR: 'Argentina',
  CO: 'Colômbia',
};

const cleanString = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const toFiniteNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

export function cleanCityName(city: unknown): string | undefined {
  const raw = cleanString(city);
  if (!raw) return undefined;
  return raw.replace(/\s*\([^()]+\)\s*$/, '').trim() || raw;
}

export function countryDisplayName(code: string | null | undefined): string | undefined {
  const normalized = cleanString(code)?.toUpperCase();
  if (!normalized) return undefined;
  return COUNTRY_NAMES_PT[normalized] || normalized;
}

export interface CompanyLocationInput {
  country_code?: string | null;
  state?: string | null;
  city?: string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
}

export function isCoordinatesOutsideBrazil(
  latitudeInput: unknown,
  longitudeInput: unknown
): boolean {
  const latitude = toFiniteNumber(latitudeInput);
  const longitude = toFiniteNumber(longitudeInput);
  if (latitude === null || longitude === null) return false;
  if (
    (Math.abs(latitude) < 0.0001 && Math.abs(longitude) < 0.0001) ||
    Math.abs(latitude - longitude) < 0.0001 ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return false;
  }
  return latitude < -34 || latitude > 5.5 || longitude < -74.5 || longitude > -32;
}

export function resolveCompanyCountryCode(
  input: CompanyLocationInput
): string | undefined {
  const explicitCountry = cleanString(input.country_code)?.toUpperCase();
  const rawState = cleanString(input.state)?.toUpperCase();
  const outsideBrazil = isCoordinatesOutsideBrazil(input.latitude, input.longitude);

  if (explicitCountry && /^[A-Z]{2}$/.test(explicitCountry)) {
    if (explicitCountry !== 'BR') return explicitCountry;
    if (!outsideBrazil && (!rawState || BR_UFS.has(rawState))) return 'BR';
  }

  if (rawState && BR_UFS.has(rawState) && !outsideBrazil) {
    return 'BR';
  }

  if (rawState && LEGACY_FOREIGN_ISO[rawState]) {
    return LEGACY_FOREIGN_ISO[rawState];
  }

  if (outsideBrazil || (rawState && !BR_UFS.has(rawState))) {
    return undefined;
  }

  return rawState ? 'BR' : undefined;
}

export function formatCompanyLocation(input: CompanyLocationInput): string {
  const city = cleanCityName(input.city);
  const state = cleanString(input.state)?.toUpperCase();
  const countryCode = resolveCompanyCountryCode(input);

  if (countryCode && countryCode !== 'BR') {
    const countryName = countryDisplayName(countryCode);
    if (city && countryName) return `${city}, ${countryName}`;
    return city || countryName || '';
  }

  if (city && state && BR_UFS.has(state)) {
    return `${city}, ${state}`;
  }
  if (city) return city;
  if (state) return state;
  return '';
}
