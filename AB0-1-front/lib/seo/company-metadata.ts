import { cleanCityName } from '@/lib/seo/company-location';

export interface CompanyMetadataInput {
  name: string;
  city?: string | null;
  state?: string | null;
  country_code?: string | null;
  segment?: string | null;
  description?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  meta_description?: string | null;
  rating_avg?: number | string | null;
  rating_count?: number | string | null;
  reviews_count?: number | string | null;
}

const truncateAtWord = (text: string, maxLength = 160): string => {
  const normalized = text.trim().replace(/\s+/g, ' ');
  if (normalized.length <= maxLength) return normalized;

  const sliced = normalized.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace > Math.floor(maxLength * 0.6) ? sliced.slice(0, lastSpace) : sliced;
  return `${base.replace(/[.,;:\-–]+$/, '').trim()}…`;
};

const isB2bSupplierSegment = (segment?: string | null): boolean => {
  const normalized = segment?.trim().toLowerCase();
  return normalized === 'supplier' || normalized === 'manufacturer' || normalized === 'distributor';
};

/**
 * Monta <title> voltado a CTR para páginas de empresa, preservando títulos
 * editoriais cadastrados (`seo_title`) e adaptando o fallback por segmento.
 */
export function buildCompanySeoTitle(company: CompanyMetadataInput): string {
  const customTitle = company.seo_title?.trim();
  if (customTitle) {
    return customTitle;
  }

  const city = cleanCityName(company.city);
  const state = company.state?.trim().toUpperCase();
  const location = [city, state].filter(Boolean).join('-');
  const supplier = isB2bSupplierSegment(company.segment);

  if (supplier) {
    return location
      ? `${company.name} (${location}): Produtos, Avaliações e Orçamento | Avalia Solar`
      : `${company.name}: Produtos, Avaliações e Orçamento | Avalia Solar`;
  }

  if (location) {
    return `${company.name} em ${location}: Avaliações, Telefone e Orçamento | Avalia Solar`;
  }

  return `${company.name}: Avaliações, Telefone e Orçamento | Avalia Solar`;
}

/**
 * Monta meta description preservando `seo_description` / `meta_description`
 * cadastrados e usando truncamento seguro por palavra.
 */
export function buildCompanySeoDescription(company: CompanyMetadataInput): string {
  const customDescription = (company.seo_description || company.meta_description)?.trim();
  if (customDescription) {
    return truncateAtWord(customDescription, 160);
  }

  const count = Number(company.rating_count ?? company.reviews_count ?? 0);
  const avg = Number(company.rating_avg ?? 0);
  const hasRealReviews = Number.isFinite(count) && count > 0 && Number.isFinite(avg) && avg > 0;

  const city = cleanCityName(company.city);
  const state = company.state?.trim().toUpperCase();
  const location = [city, state].filter(Boolean).join('/');
  const locSuffix = location ? ` em ${location}` : '';

  if (hasRealReviews) {
    const formattedAvg = avg.toFixed(1).replace('.', ',');
    const reviewLabel = count === 1 ? 'avaliação publicada' : 'avaliações publicadas';
    return truncateAtWord(
      `Nota ${formattedAvg}/5 (${count} ${reviewLabel}) de ${company.name}${locSuffix}. Veja opiniões, soluções e solicite orçamento no Avalia Solar.`,
      160
    );
  }

  const supplier = isB2bSupplierSegment(company.segment);
  const fallback = supplier
    ? `Conheça ${company.name}${locSuffix} no Avalia Solar: catálogo técnico, soluções, informações comerciais e solicitação de cotação.`
    : `Confira informações, soluções e solicite orçamento com ${company.name}${locSuffix} no Avalia Solar.`;
  return truncateAtWord(fallback, 160);
}

/**
 * Garante formato hiperlocal no <title> de páginas de cidade/estado para evitar
 * canibalização com a página pilar nacional /companies ("empresas de energia solar").
 */
export function buildHyperlocalSeoTitle(params: {
  verticalLabel: string;
  city?: string | null;
  state?: string | null;
  stateName?: string | null;
  totalCompanies?: number;
  fallbackTitle?: string | null;
}): string {
  const city = cleanCityName(params.city);
  const state = params.state?.trim().toUpperCase();
  const stateName = params.stateName?.trim();
  const countPrefix =
    typeof params.totalCompanies === 'number' && params.totalCompanies >= 3
      ? `${params.totalCompanies} `
      : '';

  if (city && state) {
    return `${countPrefix}Empresas de ${params.verticalLabel} em ${city} (${state}) | Avalia Solar`;
  }

  if (stateName && state) {
    return `${countPrefix}Empresas de ${params.verticalLabel} em ${stateName} (${state}) | Avalia Solar`;
  }

  return params.fallbackTitle?.trim() || `Empresas de ${params.verticalLabel} | Avalia Solar`;
}
