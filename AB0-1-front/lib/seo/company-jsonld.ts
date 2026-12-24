import type { Company, Review } from '@/lib/api';
import {
  BR_UFS,
  cleanCityName,
  isCoordinatesOutsideBrazil,
  resolveCompanyCountryCode,
} from '@/lib/seo/company-location';
import { toCrawlableImageUrl } from '@/lib/seo/crawlable-image';
import { absoluteUrl, SITE } from '@/lib/site';

type ReviewJsonLdSource = Pick<Review, 'created_at' | 'comment' | 'body' | 'rating'> & {
  user?: {
    name?: string | null;
  } | null;
};

type JsonLdRecord = Record<string, unknown>;

const cleanString = (value: unknown) => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const toFiniteNumber = (value: unknown) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const isValidRating = (value: unknown) => {
  const rating = toFiniteNumber(value);
  return rating !== null && rating >= 1 && rating <= 5;
};

const normalizeUrl = (value: unknown) => {
  const url = cleanString(value);
  if (!url) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/')) {
    return absoluteUrl(url);
  }
  return undefined;
};

const compactRecord = (record: JsonLdRecord) =>
  Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined));

const buildAggregateRating = (company: Company) => {
  const ratingValue = toFiniteNumber(company.rating_avg ?? company.average_rating ?? company.rating);
  const reviewCount = toFiniteNumber(
    company.rating_count ?? company.total_reviews ?? company.reviews_count
  );

  if (!ratingValue || !reviewCount || ratingValue < 1 || ratingValue > 5 || reviewCount < 1) {
    return undefined;
  }

  return {
    '@type': 'AggregateRating',
    ratingValue,
    reviewCount,
    bestRating: '5',
    worstRating: '1',
  };
};

const buildReviews = (reviews: ReviewJsonLdSource[] = []) => {
  const reviewItems = reviews
    .map((review) => {
      if (!isValidRating(review.rating)) return null;

      const reviewBody = cleanString(review.comment) || cleanString(review.body);
      if (!reviewBody) return null;

      // G14: Omitir marcacao individual quando nao houver autoria publicavel.
      const authorName = cleanString(review.user?.name);
      if (!authorName) return null;

      return compactRecord({
        '@type': 'Review',
        author: {
          '@type': 'Person',
          name: authorName,
        },
        datePublished: cleanString(review.created_at),
        reviewBody,
        reviewRating: {
          '@type': 'Rating',
          ratingValue: Number(review.rating),
          bestRating: '5',
          worstRating: '1',
        },
      });
    })
    .filter((review): review is JsonLdRecord => Boolean(review));

  return reviewItems.length > 0 ? reviewItems : undefined;
};

export function buildCompanyLocalBusinessJsonLd({
  company,
  reviews,
  canonicalUrl,
}: {
  company: Company;
  reviews?: ReviewJsonLdSource[];
  canonicalUrl: string;
}) {
  const latitude = toFiniteNumber(company.latitude);
  const longitude = toFiniteNumber(company.longitude);
  const coordsPresent = latitude !== null && longitude !== null;
  const coordsCorrupted =
    coordsPresent &&
    ((Math.abs(latitude) < 0.0001 && Math.abs(longitude) < 0.0001) ||
      Math.abs(latitude - longitude) < 0.0001 ||
      latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180);
  const coordsOutsideBrazil = isCoordinatesOutsideBrazil(latitude, longitude);

  const rawState = cleanString(company.state)?.toUpperCase();
  const addressCountry = resolveCompanyCountryCode(company);
  const isInternational = Boolean(
    (addressCountry && addressCountry !== 'BR') ||
      coordsOutsideBrazil ||
      (rawState && !BR_UFS.has(rawState))
  );
  const cleanLocality = cleanCityName(company.city);

  const address =
    company.address || cleanLocality || (!isInternational && rawState) || addressCountry
      ? compactRecord({
          '@type': 'PostalAddress',
          streetAddress: cleanString(company.address),
          addressLocality: cleanLocality,
          addressRegion: !isInternational ? rawState : undefined,
          addressCountry,
        })
      : undefined;

  const geocodingStatus = (company as unknown as { geocoding_status?: string }).geocoding_status;
  const allowGeoCoords =
    coordsPresent &&
    !coordsCorrupted &&
    geocodingStatus !== 'failed' &&
    Boolean(cleanString(company.address) || geocodingStatus === 'success');

  const geo = allowGeoCoords
    ? {
        '@type': 'GeoCoordinates',
        latitude,
        longitude,
      }
    : undefined;

  const sameAs = [
    normalizeUrl(company.website),
    normalizeUrl(company.instagram_url),
    normalizeUrl(company.facebook_url),
    normalizeUrl(company.linkedin_url),
    normalizeUrl(company.youtube_url),
  ].filter((url): url is string => Boolean(url && url !== canonicalUrl));

  const normalizedSegment = cleanString(company.segment)?.toLowerCase();
  const isOrganizationOnlySegment =
    normalizedSegment === 'supplier' ||
    normalizedSegment === 'manufacturer' ||
    normalizedSegment === 'distributor' ||
    normalizedSegment === 'finance' ||
    (isInternational && normalizedSegment !== 'installer');

  const schemaType = isOrganizationOnlySegment ? 'Organization' : 'LocalBusiness';
  const schemaIdSuffix = isOrganizationOnlySegment ? '#organization' : '#localbusiness';

  const coverageCities = Array.isArray(company.coverage_cities)
    ? company.coverage_cities.map((cityName) => cleanString(cityName)).filter((c): c is string => Boolean(c))
    : typeof company.coverage_cities === 'string'
    ? company.coverage_cities
        .split(/[,;]+/)
        .map((cityName) => cleanString(cityName))
        .filter((c): c is string => Boolean(c))
    : [];

  const areaServed =
    coverageCities.length > 0
      ? coverageCities.map((cityName) => ({
          '@type': 'City',
          name: cityName,
        }))
      : !isOrganizationOnlySegment && cleanLocality
      ? [{ '@type': 'City', name: cleanLocality }]
      : undefined;

  const parsedLanguages = cleanString(company.languages)
    ?.split(/[,;]+/)
    .map((lang) => cleanString(lang))
    .filter((lang): lang is string => Boolean(lang));

  const availableLanguage =
    parsedLanguages && parsedLanguages.length > 0
      ? parsedLanguages
      : !isInternational
      ? ['Portuguese']
      : undefined;

  const publicEmail = cleanString(company.email_public) || cleanString(company.email);
  const contactPoint =
    company.phone || publicEmail
      ? compactRecord({
          '@type': 'ContactPoint',
          telephone: cleanString(company.phone),
          email: publicEmail,
          contactType: 'customer service',
          availableLanguage,
        })
      : undefined;

  const rawCategories = Array.isArray(company.categories)
    ? company.categories.map((cat) => cleanString(cat?.name))
    : [];
  const knowsAbout = Array.from(
    new Set(
      [
        ...rawCategories,
        cleanString(company.category_name),
        cleanString(company.primary_category),
        cleanString(company.category),
      ].filter((item): item is string => Boolean(item))
    )
  );

  return compactRecord({
    '@context': 'https://schema.org',
    '@type': schemaType,
    '@id': `${canonicalUrl}${schemaIdSuffix}`,
    name: company.name,
    description: cleanString(company.description),
    url: canonicalUrl,
    telephone: cleanString(company.phone),
    email: publicEmail,
    logo: toCrawlableImageUrl(company.logo_url),
    image: toCrawlableImageUrl(company.banner_url) || toCrawlableImageUrl(company.logo_url),
    address,
    geo,
    areaServed,
    contactPoint,
    knowsAbout: knowsAbout.length > 0 ? knowsAbout : undefined,
    aggregateRating: buildAggregateRating(company),
    review: buildReviews(reviews),
    openingHours: cleanString(company.working_hours) || cleanString(company.business_hours),
    sameAs: sameAs.length > 0 ? sameAs : undefined,
    isPartOf: {
      '@type': 'WebSite',
      '@id': `${SITE.url}/#website`,
      name: SITE.name,
      url: SITE.url,
    },
  });
}

export function buildCompanyFaqJsonLd({
  company,
  canonicalUrl,
}: {
  company: Company;
  canonicalUrl: string;
}) {
  const ratingCount = Number(company.rating_count ?? company.total_reviews ?? company.reviews_count ?? 0);
  const rawRating = Number(company.rating_avg ?? company.average_rating ?? company.rating ?? 0);
  const hasReviews = ratingCount > 0 && rawRating > 0;
  const ratingAvg = hasReviews ? rawRating.toFixed(1) : null;
  const locationLabel = [cleanCityName(company.city), cleanString(company.state)].filter(Boolean).join(' - ');
  const isVerified = Boolean(
    company.verified ||
      company.identity?.verification?.verified ||
      company.business_verification_status === 'verified'
  );

  const categoryLabels = Array.isArray(company.categories)
    ? company.categories.map((cat) => cleanString(cat?.name)).filter((c): c is string => Boolean(c))
    : [];
  const fallbackScope =
    cleanString(company.description) ||
    (categoryLabels.length > 0 ? categoryLabels.join(', ') : cleanString(company.category_name)) ||
    'soluções apresentadas no seu perfil do Avalia Solar';

  // G01: Nunca afirmar selo de verificacao ou promessas operacionais nao comprovadas.
  const trustAnswer = isVerified
    ? hasReviews && ratingAvg
      ? `Sim. A empresa ${company.name} possui perfil verificado no Avalia Solar${locationLabel ? ` em ${locationLabel}` : ''}, com nota média de ${ratingAvg}/5.0 baseada em ${ratingCount} ${ratingCount === 1 ? 'avaliação publicada' : 'avaliações publicadas'}.`
      : `Sim. A empresa ${company.name} possui perfil verificado no Avalia Solar${locationLabel ? ` em ${locationLabel}` : ''}.`
    : hasReviews && ratingAvg
    ? `A empresa ${company.name} possui perfil público no Avalia Solar${locationLabel ? ` em ${locationLabel}` : ''}, com nota média de ${ratingAvg}/5.0 baseada em ${ratingCount} ${ratingCount === 1 ? 'avaliação publicada' : 'avaliações publicadas'}. A verificação cadastral é um processo independente e ainda não consta como concluída.`
    : `A empresa ${company.name} possui perfil público no Avalia Solar${locationLabel ? ` em ${locationLabel}` : ''}. O selo de verificação cadastral é concedido separadamente após validação documental.`;

  const mainQuestions = [
    {
      question: isVerified
        ? `A empresa ${company.name} é verificada no Avalia Solar?`
        : `A empresa ${company.name} possui perfil no Avalia Solar?`,
      answer: trustAnswer,
    },
    {
      question: `Quais serviços e produtos a ${company.name} oferece?`,
      answer: `${company.name} atua com ${fallbackScope}.`,
    },
    {
      question: `Como solicitar orçamento com a ${company.name}?`,
      answer: `Você pode consultar os canais disponíveis e solicitar contato ou orçamento diretamente pelo perfil de ${company.name} no portal Avalia Solar (${canonicalUrl}).`,
    },
  ];

  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${canonicalUrl}#faqpage`,
    mainEntity: mainQuestions.map((q) => ({
      '@type': 'Question',
      name: q.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: q.answer,
      },
    })),
  };
}
