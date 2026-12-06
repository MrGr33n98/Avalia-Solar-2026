import { cleanCityName } from '@/lib/seo/company-location';

export interface CompanyMetadataInput {
  name: string;
  city?: string | null;
  state?: string | null;
  description?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  meta_description?: string | null;
  rating_avg?: number | string | null;
  rating_count?: number | string | null;
  reviews_count?: number | string | null;
}

/**
 * Monta <title> voltado a CTR para páginas de empresa, destacando localidade,
 * avaliações, telefone e orçamento (quick win para queries "avaliações sobre ...").
 */
export function buildCompanySeoTitle(company: CompanyMetadataInput): string {
  const customTitle = company.seo_title?.trim();
  if (customTitle && /avalia[çc][õo]es|telefone|or[çc]amento/i.test(customTitle)) {
    return customTitle;
  }

  const city = cleanCityName(company.city);
  const state = company.state?.trim().toUpperCase();
  const location = [city, state].filter(Boolean).join('-');

  if (location) {
    return `${company.name} em ${location}: Avaliações, Telefone e Orçamento | Avalia Solar`;
  }

  return `${company.name}: Avaliações, Telefone e Orçamento | Avalia Solar`;
}

/**
 * Monta meta description orientada a clique usando nota/avaliações reais quando disponíveis.
 */
export function buildCompanySeoDescription(company: CompanyMetadataInput): string {
  const customDescription = (company.seo_description || company.meta_description)?.trim();
  const count = Number(company.rating_count ?? company.reviews_count ?? 0);
  const avg = Number(company.rating_avg ?? 0);
  const hasRealReviews = Number.isFinite(count) && count > 0 && Number.isFinite(avg) && avg > 0;

  if (customDescription && (!hasRealReviews || /nota|avalia[çc]/i.test(customDescription))) {
    return customDescription.slice(0, 160);
  }

  const city = cleanCityName(company.city);
  const state = company.state?.trim().toUpperCase();
  const location = [city, state].filter(Boolean).join('/');
  const locSuffix = location ? ` em ${location}` : '';

  if (hasRealReviews) {
    const formattedAvg = avg.toFixed(1).replace('.', ',');
    const reviewLabel = count === 1 ? 'avaliação real' : 'avaliações reais';
    return `Nota ${formattedAvg}/5 (${count} ${reviewLabel}) de ${company.name}${locSuffix}. Veja opiniões de clientes, telefone e peça orçamento grátis no Avalia Solar.`.slice(
      0,
      160
    );
  }

  const fallback = `Confira avaliações de clientes, telefone, CNPJ e solicite orçamento grátis com ${company.name}${locSuffix} no Avalia Solar.`;
  return fallback.slice(0, 160);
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
