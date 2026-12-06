import React from 'react';
import FAQSection, { type FAQItem } from './FAQSection';

export interface LocalAggregateStats {
  companiesCount: number;
  approvedReviewsCount: number;
  averageRating: number | null;
}

export interface CompanyRatingInput {
  rating_avg?: number | string | null;
  rating_count?: number | string | null;
  reviews_count?: number | string | null;
}

/**
 * Calcula estatísticas agregadas reais a partir das empresas listadas,
 * ponderando a média de avaliações pela quantidade de avaliações aprovadas.
 */
export function computeLocalAggregateStats(
  companies: CompanyRatingInput[],
  totalCompaniesCount?: number
): LocalAggregateStats {
  const companiesCount =
    typeof totalCompaniesCount === 'number' && totalCompaniesCount > 0
      ? totalCompaniesCount
      : companies.length;

  let approvedReviewsCount = 0;
  let weightedRatingSum = 0;

  for (const company of companies) {
    const rawCount = company.rating_count ?? company.reviews_count ?? 0;
    const count = Number(rawCount);
    const avg = Number(company.rating_avg ?? 0);

    if (Number.isFinite(count) && count > 0) {
      approvedReviewsCount += count;
      if (Number.isFinite(avg) && avg > 0) {
        weightedRatingSum += avg * count;
      }
    }
  }

  const averageRating =
    approvedReviewsCount > 0 && weightedRatingSum > 0
      ? Number((weightedRatingSum / approvedReviewsCount).toFixed(1))
      : null;

  return {
    companiesCount,
    approvedReviewsCount,
    averageRating,
  };
}

export interface LocalDirectAnswerBlockProps {
  city: string;
  state: string;
  categoryName: string;
  companiesCount: number;
  approvedReviewsCount: number;
  averageRating: number | null;
  referenceDate?: string;
  faqItems?: FAQItem[];
  className?: string;
  variant?: 'dark' | 'light';
}

function formatReferenceDate(referenceDate?: string): string {
  if (referenceDate) {
    const parsed = new Date(referenceDate);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    }
    return referenceDate;
  }
  return new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

/**
 * Bloco factual de resposta direta para AEO/GEO em páginas locais e rankings.
 * Não renderiza quando não há empresas ou avaliações aprovadas reais.
 */
export default function LocalDirectAnswerBlock({
  city,
  state,
  categoryName,
  companiesCount,
  approvedReviewsCount,
  averageRating,
  referenceDate,
  faqItems,
  className = '',
  variant = 'light',
}: LocalDirectAnswerBlockProps) {
  if (
    companiesCount <= 0 ||
    approvedReviewsCount <= 0 ||
    averageRating === null ||
    !Number.isFinite(averageRating) ||
    averageRating <= 0
  ) {
    return null;
  }

  const formattedRating = averageRating.toFixed(1).replace('.', ',');
  const formattedDate = formatReferenceDate(referenceDate);
  const companyLabel = companiesCount === 1 ? 'empresa' : 'empresas';
  const evaluatedLabel = companiesCount === 1 ? 'avaliada' : 'avaliadas';
  const reviewLabel = approvedReviewsCount === 1 ? 'avaliação aprovada' : 'avaliações aprovadas';

  const summaryText = `Em ${city}/${state}, ${companiesCount} ${companyLabel} de ${categoryName} ${evaluatedLabel}; nota média ${formattedRating} (${approvedReviewsCount} ${reviewLabel}) — atualizado em ${formattedDate}.`;

  const resolvedFaqItems: FAQItem[] =
    faqItems && faqItems.length > 0
      ? faqItems
      : [
          {
            question: `Quantas empresas de ${categoryName} em ${city}/${state} possuem avaliações no Avalia Solar?`,
            answer: summaryText,
          },
          {
            question: `Como é calculada a nota média em ${city}/${state}?`,
            answer: `A nota média (${formattedRating} de 5,0) considera exclusivamente as ${approvedReviewsCount} ${reviewLabel} registradas para ${categoryName} em ${city}/${state} até ${formattedDate}.`,
          },
        ];

  const boxClasses =
    variant === 'dark'
      ? 'rounded-xl border border-slate-700/80 bg-slate-800/70 p-4 text-left text-slate-100'
      : 'rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-slate-800';

  const labelClasses =
    variant === 'dark'
      ? 'text-xs font-semibold uppercase tracking-wider text-amber-400'
      : 'text-xs font-semibold uppercase tracking-wider text-amber-700';

  return (
    <div className={`space-y-6 ${className}`.trim()} data-testid="local-direct-answer-block">
      <aside className={boxClasses} aria-label="Resumo factual da região">
        <p className={labelClasses}>Resumo verificado</p>
        <p className="mt-1 text-sm md:text-base font-medium leading-relaxed">{summaryText}</p>
      </aside>

      <FAQSection
        title={`Perguntas frequentes sobre ${categoryName} em ${city}/${state}`}
        items={resolvedFaqItems}
        className="py-6 px-0"
      />
    </div>
  );
}
