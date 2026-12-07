import React from 'react';
import Link from 'next/link';
import { LOCAL_PAGE_MIN_COMPANIES } from '@/lib/seo/local-page-quality';
import type { LocalSolarMarketIntelligence } from '@/lib/api-client';

export interface LocalInsightCompany {
  founded_year?: number | null;
  rating_avg?: number | string | null;
  rating_count?: number | string | null;
  reviews_count?: number | string | null;
  services_offered?: string[] | null;
}

export interface LocalInsightNearbyCity {
  city: string;
  state: string;
  href: string;
  companies_count: number;
  distance_km?: number | null;
}

export interface ComputedLocalMarketInsights {
  topServices: Array<{ name: string; count: number }>;
  oldestFoundedYear: number | null;
  averageYearsActive: number | null;
  approvedReviewsCount: number;
  weightedAverageRating: number | null;
  eligibleNearbyCities: LocalInsightNearbyCity[];
}

export function computeLocalMarketInsights(
  companies: LocalInsightCompany[],
  nearbyLocations: LocalInsightNearbyCity[] = [],
  currentYear = new Date().getFullYear()
): ComputedLocalMarketInsights {
  const serviceCounts = new Map<string, number>();
  const validYears: number[] = [];
  let approvedReviewsCount = 0;
  let weightedSum = 0;

  for (const company of companies) {
    if (Array.isArray(company.services_offered)) {
      for (const raw of company.services_offered) {
        const name = String(raw || '').trim();
        if (name) {
          serviceCounts.set(name, (serviceCounts.get(name) || 0) + 1);
        }
      }
    }

    const year = Number(company.founded_year);
    if (Number.isInteger(year) && year >= 1980 && year <= currentYear) {
      validYears.push(year);
    }

    const count = Number(company.rating_count ?? company.reviews_count ?? 0);
    const avg = Number(company.rating_avg ?? 0);
    if (Number.isFinite(count) && count > 0) {
      approvedReviewsCount += count;
      if (Number.isFinite(avg) && avg > 0) {
        weightedSum += avg * count;
      }
    }
  }

  const topServices = Array.from(serviceCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 4)
    .map(([name, count]) => ({ name, count }));

  const oldestFoundedYear = validYears.length >= 2 ? Math.min(...validYears) : null;
  const averageYearsActive =
    validYears.length >= 2
      ? Math.max(
          1,
          Math.round(
            validYears.reduce((sum, y) => sum + (currentYear - y), 0) / validYears.length
          )
        )
      : null;

  const weightedAverageRating =
    approvedReviewsCount > 0 && weightedSum > 0
      ? Number((weightedSum / approvedReviewsCount).toFixed(1))
      : null;

  const eligibleNearbyCities = nearbyLocations.filter(
    (item) => item.companies_count >= LOCAL_PAGE_MIN_COMPANIES
  );

  return {
    topServices,
    oldestFoundedYear,
    averageYearsActive,
    approvedReviewsCount,
    weightedAverageRating,
    eligibleNearbyCities,
  };
}

export interface LocalMarketInsightsBlockProps {
  locality: string;
  verticalLabel: string;
  totalCompanies: number;
  verifiedCompanies: number;
  companies: LocalInsightCompany[];
  nearbyLocations?: LocalInsightNearbyCity[];
  marketIntelligence?: LocalSolarMarketIntelligence | null;
  rankingPath?: string | null;
}

/**
 * Bloco de dados proprietários reais do mercado local para diferenciar páginas
 * programáticas e reduzir "Rastreada, mas não indexada no momento".
 */
export default function LocalMarketInsightsBlock({
  locality,
  verticalLabel,
  totalCompanies,
  verifiedCompanies,
  companies,
  nearbyLocations = [],
  marketIntelligence = null,
  rankingPath = null,
}: LocalMarketInsightsBlockProps) {
  if (companies.length === 0 || totalCompanies <= 0) {
    return null;
  }

  const computed = computeLocalMarketInsights(companies, nearbyLocations);
  const insights: ComputedLocalMarketInsights = marketIntelligence
    ? {
        topServices:
          marketIntelligence.top_services?.length > 0
            ? marketIntelligence.top_services.slice(0, 4)
            : computed.topServices,
        oldestFoundedYear:
          marketIntelligence.oldest_founded_year ?? computed.oldestFoundedYear,
        averageYearsActive:
          marketIntelligence.avg_years_active ?? computed.averageYearsActive,
        approvedReviewsCount:
          marketIntelligence.approved_reviews_count > 0
            ? marketIntelligence.approved_reviews_count
            : computed.approvedReviewsCount,
        weightedAverageRating:
          marketIntelligence.weighted_avg_rating ?? computed.weightedAverageRating,
        eligibleNearbyCities: computed.eligibleNearbyCities,
      }
    : computed;

  const hasInsights =
    insights.topServices.length > 0 ||
    insights.oldestFoundedYear !== null ||
    insights.weightedAverageRating !== null ||
    insights.eligibleNearbyCities.length > 0 ||
    Boolean(marketIntelligence && marketIntelligence.installers_count > 0);

  if (!hasInsights) {
    return null;
  }

  return (
    <section
      aria-label={`Panorama do mercado de ${verticalLabel} em ${locality}`}
      data-testid="local-market-insights-block"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-bold text-slate-950 sm:text-lg">
          Panorama local de {verticalLabel} em {locality}
        </h2>
        <span className="text-xs font-medium text-slate-500">
          Base verificada: {totalCompanies} {totalCompanies === 1 ? 'empresa' : 'empresas'}
          {verifiedCompanies > 0 ? ` · ${verifiedCompanies} verificadas` : ''}
        </span>
      </div>

      <dl className="grid gap-3 sm:grid-cols-3">
        {marketIntelligence && marketIntelligence.installers_count > 0 && (
          <div className="rounded-lg bg-slate-50 p-3">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Cobertura local de instaladores
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              {marketIntelligence.installers_count}{' '}
              {marketIntelligence.installers_count === 1 ? 'instalador' : 'instaladores'} ·{' '}
              {marketIntelligence.local_hq_count} com sede local
              {marketIntelligence.regional_coverage_count > 0
                ? ` · ${marketIntelligence.regional_coverage_count} por cobertura regional`
                : ''}
            </dd>
          </div>
        )}

        {insights.weightedAverageRating !== null && (
          <div className="rounded-lg bg-slate-50 p-3">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Nota média local
            </dt>
            <dd className="mt-1 text-lg font-bold text-slate-950">
              {insights.weightedAverageRating.toFixed(1).replace('.', ',')} / 5,0
              <span className="ml-1 text-xs font-normal text-slate-600">
                ({insights.approvedReviewsCount}{' '}
                {insights.approvedReviewsCount === 1 ? 'avaliação' : 'avaliações'})
              </span>
            </dd>
          </div>
        )}

        {insights.oldestFoundedYear !== null && insights.averageYearsActive !== null && (
          <div className="rounded-lg bg-slate-50 p-3">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Maturidade na região
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              Atuação desde {insights.oldestFoundedYear} (média de {insights.averageYearsActive}{' '}
              {insights.averageYearsActive === 1 ? 'ano' : 'anos'} de mercado)
            </dd>
          </div>
        )}

        {insights.topServices.length > 0 && (
          <div className="rounded-lg bg-slate-50 p-3 sm:col-span-1">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Serviços mais ofertados
            </dt>
            <dd className="mt-1 flex flex-wrap gap-1.5">
              {insights.topServices.map((service) => (
                <span
                  key={service.name}
                  className="inline-flex items-center rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700"
                >
                  {service.name} ({service.count})
                </span>
              ))}
            </dd>
          </div>
        )}
      </dl>

      {insights.eligibleNearbyCities.length > 0 && (
        <div className="border-t border-slate-100 pt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Polos vizinhos com empresas avaliadas
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {insights.eligibleNearbyCities.slice(0, 6).map((city) => (
              <Link
                key={city.href}
                href={city.href}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700"
              >
                <span>
                  {city.city}/{city.state}
                </span>
                <span className="text-slate-400">
                  ({city.companies_count}
                  {typeof city.distance_km === 'number' ? ` · ~${Math.round(city.distance_km)} km` : ''})
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {(marketIntelligence?.provenance || rankingPath) && (
        <div
          data-testid="local-data-provenance"
          className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500"
        >
          <span>
            {marketIntelligence?.provenance
              ? `Fonte: ${marketIntelligence.provenance.source} · ${marketIntelligence.provenance.organic_ranking_policy}.`
              : 'Dados verificados no Avalia Solar com ordenação orgânica transparente.'}
          </span>
          {rankingPath && (
            <Link
              href={rankingPath}
              className="font-semibold text-blue-700 hover:text-blue-800"
            >
              Ver ranking de reputação em {locality} →
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
