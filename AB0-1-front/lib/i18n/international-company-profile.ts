import type { InternationalLocale } from './routes';

export const PROFILE_COPY: Record<InternationalLocale, { reputation: string; rating: string; reviews: string; unavailable: string; verified: string; location: string }> = {
  en: { reputation: 'Company reputation', rating: 'Rating', reviews: 'Reviews', unavailable: 'Rating unavailable', verified: 'Verified company', location: 'Location' },
  es: { reputation: 'Reputación de la empresa', rating: 'Puntuación', reviews: 'Reseñas', unavailable: 'Puntuación no disponible', verified: 'Empresa verificada', location: 'Ubicación' },
  'pt-PT': { reputation: 'Reputação da empresa', rating: 'Classificação', reviews: 'Avaliações', unavailable: 'Classificação indisponível', verified: 'Empresa verificada', location: 'Localização' },
  'zh-CN': { reputation: '企业信誉', rating: '评分', reviews: '评价数量', unavailable: '暂无评分', verified: '已认证企业', location: '所在地' },
};

function locationText(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 120 && !/[<>]/.test(value) ? value.trim() : null;
}

export function readCompanyProfile(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const rating = record.rating;
  const count = record.rating_count;
  const valid = typeof rating === 'number' && Number.isFinite(rating) && rating > 0 && rating <= 5 &&
    typeof count === 'number' && Number.isSafeInteger(count) && count > 0;
  return {
    city: locationText(record.city),
    state: locationText(record.state),
    verified: record.verified === true,
    rating: valid ? rating : null,
    ratingCount: valid ? count : null,
  };
}
