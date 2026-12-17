'use client';

import { useLocale } from '@/components/i18n/LocaleProvider';
import { PRODUCT_LABELS } from '@/lib/i18n/product-labels';
import { useLocalizedContent } from '@/hooks/useLocalizedContent';
import type { ReactNode } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  ExternalLink,
  Maximize2,
  Star,
} from 'lucide-react';
import type {
  CampaignReviewProject,
  Category,
  Company,
  Product,
  ProductReviewSummary,
  ProductReviewsResponse,
  Review,
} from '@/lib/api';
import { buildCategoryPath, buildCompanyPath, buildProductPath } from '@/lib/slug';
import { openQuoteWizard } from '@/lib/quote-wizard';
import { formatProductSpecificationValue } from '@/lib/product-specifications';
import { getAuthorizedProductSuppliers } from '@/lib/product-suppliers';
import { QuoteCTA } from '@/components/quote/QuoteCTA';
import { FavoriteButton } from '@/components/favorites/FavoriteButton';
import { keySpecifications, technicalProximity } from '@/lib/products/decision-specs';
import { productImageCandidates, needsDirectProductImage } from '@/hooks/useProductImage';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { CommunicationSurfaceManager } from '@/lib/communication-surface-manager';
import { readCatalogReturn, type CatalogReturn } from '@/lib/products/catalog-return';
import { technicalAttributeHref } from '@/lib/products/technical-discovery';
import { MARKETPLACE_UI } from '@/lib/products/marketplace-ui';
import { ProductBrandIdentity, ProductThumbnail } from '@/components/products/ProductVisualIdentity';
import { useCompareCopy } from '@/components/i18n/useCompareCopy';
import { ProductComparisonToggle } from '@/components/products/ProductComparisonToggle';
import { cn } from '@/lib/utils';
import { canUsePaidConversion } from '@/lib/feature-access';
import { normalizeReviewList } from '@/lib/reviews/normalizeReviewList';
import { useProductTracking } from './useProductTracking';
import VerificationBadge from '@/components/company/VerificationBadge';
import { ProductReviewModal } from './components/ProductReviewModal';
import ProjectsGallery from '@/app/companies/[id]/components/ProjectsGallery';
import {
  useCopyIntent,
  useHoverIntent,
  useIntersectionDwellTime,
} from '@/lib/analytics/hooks/useIntentTracking';

interface ProductDetailClientProps {
  product: Product;
  company: Company | null;
  category: Category | null;
  reviewsData: ProductReviewsResponse | null;
  projects: CampaignReviewProject[];
  relatedProducts: Product[];
}

type ProductTab = 'description' | 'specifications' | 'reviews' | 'projects';

const AMBER = '#f5a623';
const surfaceClass =
  'rounded-[var(--border-radius-lg)] border-[0.5px] border-[var(--color-border-tertiary)] bg-[var(--color-background-primary)]';

const labelClass = 'text-[13px] leading-[1.6] text-[var(--color-text-secondary)]';
const hintClass = 'text-[11px] leading-[1.6] text-[var(--color-text-tertiary)]';

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  }).format(value || 0);
}

function formatNumber(value: number) {
  return new Intl.NumberFormat('pt-BR').format(value || 0);
}

function formatDate(value?: string | null) {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;

  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

function getInitials(value?: string | null) {
  return (value || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'AS';
}

function normalizePrice(price: Product['price']) {
  if (typeof price === 'number') return price;
  const parsed = Number(price || 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getCompanyAggregate(
  company: Company | null,
  categoryId?: number | null
): ProductReviewSummary | null {
  if (!company?.review_aggregates) return null;

  const fromCategory =
    company.review_aggregates.by_category?.find((entry) => entry.category_id === categoryId) || null;
  const fallback = fromCategory || company.review_aggregates.global;

  if (!fallback) return null;

  return {
    average_rating: fallback.average_rating,
    total_reviews: fallback.total_reviews,
    scores_distribution: fallback.scores_distribution || {},
    criteria_breakdown: fallback.criteria_breakdown || {},
  };
}

function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: 5 }).map((_, index) => {
        const filled = rating >= index + 1;
        const partial = !filled && rating > index && rating < index + 1;

        return (
          <span key={index} className="relative inline-flex" style={{ width: size, height: size }}>
            <Star
              className="absolute inset-0"
              style={{
                width: size,
                height: size,
                stroke: AMBER,
                fill: 'transparent',
                strokeWidth: 1.5,
              }}
            />
            <span
              className="absolute inset-0 overflow-hidden"
              style={{ width: filled ? size : partial ? `${(rating - index) * 100}%` : 0 }}
            >
              <Star
                style={{
                  width: size,
                  height: size,
                  stroke: AMBER,
                  fill: AMBER,
                  strokeWidth: 1.5,
                }}
              />
            </span>
          </span>
        );
      })}
    </div>
  );
}

function SemanticBadge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'success' | 'danger';
  className?: string;
}) {
  const toneClass =
    tone === 'success'
      ? 'bg-[var(--color-background-success)] text-[var(--color-text-success)]'
      : tone === 'danger'
        ? 'bg-[var(--color-background-danger)] text-[var(--color-text-danger)]'
        : 'bg-[var(--color-background-secondary)] text-[var(--color-text-secondary)]';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-[10px] py-[3px] text-[11px] font-medium leading-none',
        toneClass,
        className
      )}
    >
      {children}
    </span>
  );
}

function AvatarBadge({
  name,
  logoUrl,
}: {
  name?: string | null;
  logoUrl?: string | null;
}) {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--color-background-info)] text-[13px] font-medium text-[var(--color-text-info)]">
      {logoUrl ? (
        <img src={logoUrl} alt={name || 'Usuário'} width={40} height={40} className="h-10 w-10 object-cover" />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );
}

function SidebarCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className={cn(surfaceClass, 'p-3 sm:p-4')}>
      <div className="mb-4">
        <p className="text-[15px] font-medium leading-[1.4] text-[var(--color-text-primary)]">{title}</p>
      </div>
      {children}
    </section>
  );
}

function ReviewDistribution({
  summary,
}: {
  summary: ProductReviewSummary | null;
}) {
  const total = summary?.total_reviews || 0;

  return (
    <div className="space-y-2">
      {[5, 4, 3, 2, 1].map((score) => {
        const count = Number(summary?.scores_distribution?.[String(score)] || 0);
        const width = total > 0 ? (count / total) * 100 : 0;

        return (
          <div key={score} className="grid grid-cols-[20px_1fr_28px] items-center gap-2">
            <span className="text-[11px] text-[var(--color-text-secondary)]">{score}</span>
            <div className="h-[5px] overflow-hidden rounded-full bg-[var(--color-background-tertiary)]">
              <div className="h-full rounded-full" style={{ width: `${width}%`, backgroundColor: AMBER }} />
            </div>
            <span className="text-right text-[11px] text-[var(--color-text-tertiary)]">{count}</span>
          </div>
        );
      })}
    </div>
  );
}

function ReviewCard({ review }: { review: Review }) {
  const reviewDate = formatDate(review.created_at);
  const reviewScores = (review.granular_scores || review.review_criterion_scores || []).slice(0, 4);
  const pros = normalizeReviewList(review.pros);
  const cons = normalizeReviewList(review.cons);

  return (
    <article className={cn(surfaceClass, 'p-4')}>
      <div className="flex items-start gap-3">
        <AvatarBadge name={review.user?.name} logoUrl={review.user?.avatar_url} />
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[13px] font-medium text-[var(--color-text-primary)]">
              {review.user?.name || 'Consumidor Premium'}
            </p>
            {review.verified ? <SemanticBadge tone="success">Avaliação verificada</SemanticBadge> : null}
            {review.featured ? <SemanticBadge>Destaque</SemanticBadge> : null}
          </div>
          <div className="flex items-center gap-2">
            <Stars rating={review.rating || 0} size={12} />
            {reviewDate ? <span className={hintClass}>{reviewDate}</span> : null}
          </div>
        </div>
      </div>

      {typeof review.headline === 'string' && review.headline.trim() ? (
        <p className="mt-4 text-[15px] font-medium leading-[1.5] text-[var(--color-text-primary)]">{review.headline}</p>
      ) : null}

      {typeof review.comment === 'string' && review.comment.trim() ? (
        <p className="mt-3 whitespace-pre-wrap text-[13px] leading-[1.7] text-[var(--color-text-secondary)]">
          {review.comment}
        </p>
      ) : null}

      {typeof review.project_context === 'string' && review.project_context.trim() ? (
        <p className="mt-3 text-[13px] leading-[1.7] text-[var(--color-text-secondary)]">{review.project_context}</p>
      ) : null}

      {(pros.length > 0 || cons.length > 0 || (typeof review.buyer_tip === 'string' && review.buyer_tip.trim())) ? (
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {pros.length > 0 ? (
            <div className="rounded-[var(--border-radius-md)] bg-[var(--color-background-secondary)] p-3">
              <p className="text-[11px] font-medium text-[var(--color-text-primary)]">Pontos fortes</p>
              <ul className="mt-2 space-y-1 text-[13px] leading-[1.6] text-[var(--color-text-secondary)]">
                {pros.map((item, idx) => (
                  <li key={`${item}-${idx}`}>{typeof item === 'string' ? item : JSON.stringify(item)}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {cons.length > 0 ? (
            <div className="rounded-[var(--border-radius-md)] bg-[var(--color-background-secondary)] p-3">
              <p className="text-[11px] font-medium text-[var(--color-text-primary)]">Pontos de atenção</p>
              <ul className="mt-2 space-y-1 text-[13px] leading-[1.6] text-[var(--color-text-secondary)]">
                {cons.map((item, idx) => (
                  <li key={`${item}-${idx}`}>{typeof item === 'string' ? item : JSON.stringify(item)}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {typeof review.buyer_tip === 'string' && review.buyer_tip.trim() ? (
            <div className="rounded-[var(--border-radius-md)] bg-[var(--color-background-secondary)] p-3">
              <p className="text-[11px] font-medium text-[var(--color-text-primary)]">Dica do comprador</p>
              <p className="mt-2 text-[13px] leading-[1.6] text-[var(--color-text-secondary)]">{review.buyer_tip}</p>
            </div>
          ) : null}
        </div>
      ) : null}

      {reviewScores.length ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {reviewScores.map((score, index) => (
            <span
              key={`${score.title}-${index}`}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--color-background-secondary)] px-3 py-1.5 text-[11px] text-[var(--color-text-secondary)]"
            >
              <span>{score.title}</span>
              <span className="font-medium text-[var(--color-text-primary)]">
                {Number(score.score || 0).toFixed(1)}
              </span>
            </span>
          ))}
        </div>
      ) : null}
    </article>
  );
}

function ProjectCard({ project }: { project: CampaignReviewProject }) {
  const companyName = project.company?.name || 'Integrador parceiro';
  const period = [formatDate(project.start_at), formatDate(project.end_at)].filter(Boolean).join(' - ');

  return (
    <article className={cn(surfaceClass, 'p-4')}>
      <div className="flex items-start gap-3">
        <AvatarBadge name={companyName} logoUrl={project.company?.logo_url} />
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[15px] font-medium leading-[1.5] text-[var(--color-text-primary)]">
              {project.title || 'Projeto registrado'}
            </p>
            {project.sponsored ? <SemanticBadge>Patrocinado</SemanticBadge> : null}
          </div>
          <p className={labelClass}>{companyName}</p>
          {period ? <p className={hintClass}>{period}</p> : null}
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <div className="rounded-[var(--border-radius-md)] bg-[var(--color-background-secondary)] p-3">
          <p className="text-[11px] font-medium text-[var(--color-text-primary)]">Código</p>
          <p className="mt-2 text-[13px] leading-[1.6] text-[var(--color-text-secondary)]">{project.code || '-'}</p>
        </div>
        <div className="rounded-[var(--border-radius-md)] bg-[var(--color-background-secondary)] p-3">
          <p className="text-[11px] font-medium text-[var(--color-text-primary)]">Meta</p>
          <p className="mt-2 text-[13px] leading-[1.6] text-[var(--color-text-secondary)]">
            {project.goal ? formatNumber(project.goal) : '-'}
          </p>
        </div>
        <div className="rounded-[var(--border-radius-md)] bg-[var(--color-background-secondary)] p-3">
          <p className="text-[11px] font-medium text-[var(--color-text-primary)]">Resultado</p>
          <p className="mt-2 text-[13px] leading-[1.6] text-[var(--color-text-secondary)]">
            {project.achieved ? formatNumber(project.achieved) : '-'}
          </p>
        </div>
      </div>
    </article>
  );
}

export default function ProductDetailClient({
  product,
  company,
  category,
  reviewsData,
  projects,
  relatedProducts,
}: ProductDetailClientProps) {
  const { locale } = useLocale();
  const localizedFields = useLocalizedContent({ resource: 'products', id: product.id });
  const shortDescription = localizedFields?.short_description || product.short_description;
  const description = localizedFields?.description || product.description;
  const labels = PRODUCT_LABELS[process.env.NEXT_PUBLIC_I18N_CONTENT_PREVIEW === 'true' ? locale : 'pt-BR'];
  const searchParams = useSearchParams();
  const { t } = useCompareCopy();
  const router = useRouter();
  const pathname = usePathname();

  const [activeTab, setActiveTab] = useState<ProductTab>(
    (searchParams.get('tab') as ProductTab) || 'description'
  );
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [catalogReturn, setCatalogReturn] = useState<CatalogReturn | null>(null);
  const [imageZoomOpen, setImageZoomOpen] = useState(false);
  useEffect(() => {
    const saved = readCatalogReturn();
    setCatalogReturn(saved?.productId === product.id ? saved : null);
  }, [product.id]);
  useEffect(() => { if (imageZoomOpen) return CommunicationSurfaceManager.claim('product_media'); }, [imageZoomOpen]);
  const galleryImages = useMemo(() => {
    return productImageCandidates(product);
  }, [product.id, product.image_url, product.image_urls]);
  const [selectedImage, setSelectedImage] = useState<string | null>(galleryImages[0] || null);
  const primarySpecs = keySpecifications(product);
  const galleryTouchStart = useRef<number | null>(null);
  const reviewsSectionRef = useRef<HTMLDivElement | null>(null);

  const priceValue = normalizePrice(product.price);
  const priceAvailable = priceValue > 0 && product.price_mode !== 'hidden' && product.price_mode !== 'on_request';
  const resolvedCompany =
    company?.id || company?.slug
      ? company
      : product.company?.id || product.company?.slug
        ? product.company
        : null;
  const companyPath = resolvedCompany
    ? buildCompanyPath(resolvedCompany.slug, resolvedCompany.name, resolvedCompany.id)
    : null;
  const brandPortfolioPath = product.brand?.id ? `/products?brand_id=${product.brand.id}` : null;
  const categoryPath = category ? buildCategoryPath(category.seo_url, category.id) : '/products';
  const categoryName = category?.name || product.categories?.[0]?.name || product.category?.name || 'Produtos';
  const categoryId = category?.id || product.categories?.[0]?.id || product.category?.id || product.category_id;
  const quoteCompany = resolvedCompany;
  const canRequestQuote = quoteCompany ? canUsePaidConversion(quoteCompany, 'quote') : false;
  const summary = reviewsData?.summary || getCompanyAggregate(company, categoryId);
  const criteriaEntries = Object.entries(summary?.criteria_breakdown || {}).slice(0, 6);
  const authorizedSuppliers = useMemo(
    () => getAuthorizedProductSuppliers(product.company_relationships),
    [product.company_relationships]
  );
  const verifiedManufacturerName = useMemo(() => {
    const manufacturerRel = authorizedSuppliers.find(
      (relationship) => relationship.relationship_type === 'manufacturer'
    );
    if (manufacturerRel?.company_name) return manufacturerRel.company_name;
    if (
      resolvedCompany &&
      'segment' in resolvedCompany &&
      resolvedCompany.segment === 'manufacturer' &&
      resolvedCompany.name
    ) {
      return resolvedCompany.name;
    }
    return null;
  }, [authorizedSuppliers, resolvedCompany]);

  const compatibilityCompanies = useMemo(() => {
    const items = new Map<string, { label: string; path?: string; verified: boolean }>();

    if (resolvedCompany?.name) {
      items.set(resolvedCompany.name.toLowerCase(), {
        label: resolvedCompany.name,
        path: companyPath || undefined,
        verified: !!resolvedCompany.verified,
      });
    }

    projects.forEach((project) => {
      const label = project.company?.name;
      if (!label) return;

      items.set(label.toLowerCase(), {
        label,
        path: project.company?.slug
          ? buildCompanyPath(project.company.slug, label, project.company.id)
          : undefined,
        verified: !!project.company?.verified,
      });
    });

    return Array.from(items.values()).slice(0, 6);
  }, [resolvedCompany?.name, resolvedCompany?.verified, companyPath, projects]);

  const distinctIntegrators = useMemo(() => {
    const names = new Set(
      projects
        .map((project) => project.company?.name)
        .filter((value): value is string => Boolean(value))
    );
    return names.size;
  }, [projects]);

  const {
    trackCTA,
    trackCompanyProfile,
    trackCompatibilityChip,
    trackRelatedProduct,
    trackReviewsVisible,
    trackTabChange,
  } = useProductTracking({
    product,
    company,
    categoryId,
    categoryName,
    reviewsData,
  });

  const companyIdToTrack = company?.id || product.company?.id || product.company_id || 'unknown';
  const { onCopy: onCopySku } = useCopyIntent(companyIdToTrack, 'product_sku');
  const { onCopy: onCopyTitle } = useCopyIntent(companyIdToTrack, 'product_title');
  const { onMouseEnter: onSpecsEnter, onMouseLeave: onSpecsLeave } = useHoverIntent(companyIdToTrack, 'product_specs', 5000);
  const reviewsDwellRef = useIntersectionDwellTime(companyIdToTrack, 'review_deep_read', 8000) as React.MutableRefObject<HTMLDivElement | null>;

  useEffect(() => {
    setSelectedImage(galleryImages[0] || null);
  }, [galleryImages]);

  useEffect(() => {
    if (activeTab !== 'reviews' || !reviewsSectionRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            trackReviewsVisible();
          }
        });
      },
      { threshold: 0.35 }
    );

    observer.observe(reviewsSectionRef.current);
    return () => observer.disconnect();
  }, [activeTab, trackReviewsVisible]);

  const handleTabChange = (tab: ProductTab) => {
    setActiveTab(tab);
    trackTabChange(tab);

    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', tab);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleQuoteRequest = () => {
    if (!canRequestQuote) return;

    trackCTA('request_quote');
    openQuoteWizard({
      preferredCompanyId: company?.id || product.company?.id,
      source: 'product_page_sidebar',
    });
  };

  const isActive = product.status === 'active';

  return (
    <div className="min-h-screen bg-[var(--color-background-tertiary)]">
      <Dialog open={imageZoomOpen} onOpenChange={setImageZoomOpen}><DialogContent className="max-w-4xl p-3" aria-describedby={undefined}><DialogTitle className="pr-8 text-sm">{product.name}</DialogTitle>{selectedImage && <div className="relative h-[min(70dvh,640px)] w-full"><Image src={selectedImage} alt={product.name} fill sizes="(max-width:768px) 95vw, 880px" unoptimized={needsDirectProductImage(selectedImage)} className="object-contain" /></div>}</DialogContent></Dialog>
      <div className="border-b-[0.5px] border-[var(--color-border-tertiary)] bg-[var(--color-background-primary)]">
        <div className="mx-auto flex h-9 max-w-[1280px] items-center px-5">
          <nav className="flex min-w-0 items-center gap-2 text-[13px] text-[var(--color-text-secondary)]">
            <Link href="/" className="transition-colors hover:text-[var(--color-text-primary)]">
              Início
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link href={catalogReturn?.href || "/products"} className="transition-colors hover:text-[var(--color-text-primary)]">
              Produtos
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link href={categoryPath} className="truncate transition-colors hover:text-[var(--color-text-primary)]">
              {categoryName}
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="truncate text-[var(--color-text-primary)]">{product.name}</span>
          </nav>
        </div>
      </div>

      {/* Product Cover/Banner */}
      {(product.cover_url || product.banner_url || product.company?.banner_url) && (
        <div className="mx-auto max-w-[1335px] px-5 pt-4">
          <div className="relative w-full h-[230px] overflow-hidden rounded-xl border border-[var(--color-border-tertiary)] bg-slate-100">
            <Image
              src={product.cover_url || product.banner_url || product.company?.banner_url || ''}
              alt={`${product.name} cover`}
              fill
              className="object-cover"
            />
          </div>
        </div>
      )}

      <div className="mx-auto max-w-[1280px] px-3 py-3 pb-24 sm:px-5 lg:pb-4">
        <div className="mb-2">
          <Link
            href={catalogReturn?.href || "/products"}
            className="inline-flex min-h-[44px] items-center gap-2 text-[13px] text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
          >
            <ArrowLeft className="h-4 w-4" />
            {labels.back}
          </Link>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-4">
            <section className={cn(surfaceClass, 'p-4')}>
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
                <div className="space-y-4">
                  <div className="overflow-hidden rounded-[var(--border-radius-lg)] bg-[var(--color-background-secondary)]">
                    <div className="relative h-[200px] w-full touch-pan-y sm:h-[320px] lg:h-[360px]" onTouchStart={event => { galleryTouchStart.current = event.touches[0]?.clientX ?? null; }} onTouchEnd={event => { const start = galleryTouchStart.current; galleryTouchStart.current = null; const end = event.changedTouches[0]?.clientX; if (start === null || end === undefined || Math.abs(start - end) < 45 || galleryImages.length < 2) return; const index = Math.max(0, galleryImages.indexOf(selectedImage || "")); setSelectedImage(galleryImages[(index + (start > end ? 1 : -1) + galleryImages.length) % galleryImages.length]); }}>
                      <Image
                        src={selectedImage || '/images/product-placeholder.svg'}
                        alt={product.name}
                        fill
                        className="object-contain p-3 sm:p-6"
                        sizes="(max-width: 1024px) 100vw, 60vw"
                        onError={() => setSelectedImage('/images/product-placeholder.svg')}
                        unoptimized={selectedImage ? needsDirectProductImage(selectedImage) : undefined}
                        priority
                      />
                      {selectedImage && selectedImage !== '/images/product-placeholder.svg' && <button type="button" aria-label={t('Ampliar imagem')} onClick={() => setImageZoomOpen(true)} className="absolute right-2 top-2 flex h-[44px] w-[44px] items-center justify-center rounded-full border bg-white/95 text-slate-700"><Maximize2 size={18} aria-hidden="true" /></button>}
                    </div>
                  </div>

                  {galleryImages.length > 1 ? (
                    <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                      {galleryImages.map((image, index) => (
                        <button
                          key={`${image}-${index}`}
                          type="button"
                          onClick={() => setSelectedImage(image)}
                          aria-pressed={selectedImage === image}
                          aria-label={t("Imagem {count}", { count: index + 1 })}
                          className={cn(
                            'relative aspect-square overflow-hidden rounded-[var(--border-radius-md)] border-[0.5px] bg-[var(--color-background-secondary)]',
                            selectedImage === image
                              ? 'border-[1.5px] border-[#f5a623]'
                              : 'border-[var(--color-border-tertiary)]'
                          )}
                        >
                          <Image
                            src={image}
                            alt={`${product.name} ${index + 1}`}
                            fill
                            className="object-cover"
                            sizes="120px"
                            unoptimized={needsDirectProductImage(image)}
                          />
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <SemanticBadge tone={isActive ? 'success' : 'danger'}>
                      {isActive ? t('Produto ativo no catálogo') : 'Inativo'}
                    </SemanticBadge>
                    {product.sku ? <span onCopy={onCopySku}><SemanticBadge>SKU {product.sku}</SemanticBadge></span> : null}
                    {product.categories && product.categories.length > 0 ? (
                      product.categories.map((cat) => (
                        <Link key={cat.id} href={buildCategoryPath(cat.seo_url || (cat as any).slug || '', cat.id)}>
                          <SemanticBadge className="hover:bg-[var(--color-border-secondary)] transition-colors cursor-pointer">
                            {cat.name}
                          </SemanticBadge>
                        </Link>
                      ))
                    ) : category ? (
                      <Link href={categoryPath}>
                        <SemanticBadge className="hover:bg-[var(--color-border-secondary)] transition-colors cursor-pointer">
                          {category.name}
                        </SemanticBadge>
                      </Link>
                    ) : null}
                  </div>

                  <div className="space-y-2">
                    <ProductBrandIdentity brand={product.brand} />
                    <div className="flex items-start justify-between gap-3">
                      <h1
                        className={cn("flex-1 text-[var(--color-text-primary)]", MARKETPLACE_UI.productTitle)}
                        onCopy={onCopyTitle}
                      >
                        {product.name}
                      </h1>
                      <FavoriteButton
                        favoritableType="Product"
                        favoritableId={product.id}
                        loadStatusOnMount
                        source="product_detail"
                      />
                    </div>
                    <ProductComparisonToggle product={product} />
                    {authorizedSuppliers.length > 0 && <a href="#product-suppliers" className="flex min-h-11 items-center justify-center rounded-lg bg-blue-600 px-3 text-sm font-semibold text-white">{t('Encontrar fornecedores')}</a>}
                    {primarySpecs.length > 0 && <dl className="grid grid-cols-2 gap-2" aria-label={t('Características principais')}>{primarySpecs.map(spec => { const discoveryHref = technicalAttributeHref(spec, process.env.NEXT_PUBLIC_PRODUCT_TECHNICAL_FILTERS_V3 === 'true', process.env.NEXT_PUBLIC_SOLAR_PANEL_FILTER_V2 === 'true'); return <div key={spec.key} className="min-w-0 rounded-lg border p-2"><dt className={MARKETPLACE_UI.caption}>{spec.label}</dt><dd className="break-words text-sm font-semibold tabular-nums">{formatProductSpecificationValue(spec.value, locale, spec.type)}{spec.value_unit ? ' ' + spec.value_unit : ''}</dd>{discoveryHref && <Link className="inline-flex min-h-[44px] items-center text-xs text-blue-700 underline" href={discoveryHref}>{t('Explorar este atributo')}</Link>}</div>; })}</dl>}
                    {shortDescription ? <p className={labelClass}>{shortDescription}</p> : null}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-[var(--border-radius-md)] bg-[var(--color-background-secondary)] p-3">
                      <p className={hintClass}>{labels.basePrice}</p>
                      <p className="mt-2 text-[20px] font-medium leading-none text-[#f5a623]">
                        {priceAvailable ? formatCurrency(priceValue) : labels.askPrice}
                      </p>
                    </div>
                    <div className="rounded-[var(--border-radius-md)] bg-[var(--color-background-secondary)] p-3">
                      <p className={hintClass}>{labels.brand}</p>
                      <p className="mt-2 text-[15px] font-medium leading-[1.4] text-[var(--color-text-primary)]">
                        {product.brand?.name && brandPortfolioPath ? (
                          <Link href={brandPortfolioPath} className="hover:underline">
                            {product.brand.name}
                          </Link>
                        ) : (
                          product.brand?.name || labels.unknown
                        )}
                      </p>
                      {verifiedManufacturerName ? (
                        <p className={cn(hintClass, 'mt-1')}>
                          {labels.manufacturer}: {verifiedManufacturerName}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {summary ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="inline-flex items-center gap-2 rounded-full bg-[var(--color-background-secondary)] px-3 py-2">
                        <span className="text-[15px] font-medium text-[#f5a623]">
                          {summary.average_rating.toFixed(1)}
                        </span>
                        <Stars rating={summary.average_rating} />
                      </div>
                      <span className={labelClass}>
                        {formatNumber(summary.total_reviews)} avaliações verificadas
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>
            </section>

            <section className={cn(surfaceClass, 'p-4')}>
              <div className="sticky top-[var(--marketplace-header-height,64px)] z-20 flex gap-2 overflow-x-auto border-b-[0.5px] border-[var(--color-border-tertiary)] bg-[var(--color-background-primary)] pb-1">
                {[
                  { id: 'description', label: labels.description },
                  { id: 'specifications', label: labels.specifications },
                  { id: 'projects', label: labels.projects },
                ].map((tab) => {
                  const isSelected = activeTab === tab.id;

                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleTabChange(tab.id as ProductTab)}
                      aria-pressed={isSelected}
                      className={cn(
                        'min-h-[44px] shrink-0 border-b-2 px-2 text-[13px] font-medium transition-colors',
                        isSelected
                          ? 'border-[#f5a623] text-[var(--color-text-primary)]'
                          : 'border-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="pt-4">
                {activeTab === 'description' ? (
                  <div className="space-y-8">
                    <div className="space-y-4">
                      <p className="whitespace-pre-wrap text-[13px] leading-[1.8] text-[var(--color-text-secondary)]">
                          {description || labels.noDescription}
                        </p>

                        <div className="space-y-3">
                          <p className="text-[15px] font-medium text-[var(--color-text-primary)]">{t('Empresas relacionadas')}</p>
                          {compatibilityCompanies.length ? (
                            <div className="flex flex-wrap gap-2">
                              {compatibilityCompanies.map((chip) => {
                                const chipClass = chip.verified
                                  ? 'bg-[var(--color-background-success)] text-[var(--color-text-success)]'
                                  : 'bg-[var(--color-background-secondary)] text-[var(--color-text-secondary)]';

                                if (chip.path) {
                                  return (
                                    <Link
                                      key={chip.label}
                                      href={chip.path}
                                      onClick={() => trackCompatibilityChip(chip.label, chip.verified)}
                                      className={cn(
                                        'inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] transition-opacity hover:opacity-85',
                                        chipClass
                                      )}
                                    >
                                      {chip.verified ? <Check className="h-3.5 w-3.5" /> : null}
                                      {chip.label}
                                    </Link>
                                  );
                                }

                                return (
                                  <button
                                    key={chip.label}
                                    type="button"
                                    onClick={() => trackCompatibilityChip(chip.label, chip.verified)}
                                    className={cn('inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px]', chipClass)}
                                  >
                                    {chip.verified ? <Check className="h-3.5 w-3.5" /> : null}
                                    {chip.label}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <p className={labelClass}>{t('Nenhuma empresa relacionada informada.')}</p>
                          )}
                        </div>
                      </div>

                    <div 
                      ref={(node) => {
                        reviewsSectionRef.current = node;
                        if (reviewsDwellRef) reviewsDwellRef.current = node;
                      }} 
                      className="space-y-4 pt-8 border-t border-[var(--color-border-tertiary)]"
                    >
                      <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
                        <div className={cn(surfaceClass, 'p-4')}>
                          <div className="space-y-3">
                          <div className="flex justify-between items-start">
                              <p className="text-[15px] font-medium text-[var(--color-text-primary)]">Resumo das avaliações</p>
                              <button
                                type="button"
                                onClick={() => setIsReviewModalOpen(true)}
                                className="text-[13px] font-medium text-blue-600 hover:text-blue-700 hover:underline"
                              >
                                Avaliar produto
                              </button>
                            </div>
                            <div className="flex items-end gap-3">
                              <span className="text-[28px] font-medium leading-none text-[#f5a623]">
                                {(summary?.average_rating || 0).toFixed(1)}
                              </span>
                              <div className="space-y-1">
                                <Stars rating={summary?.average_rating || 0} size={14} />
                                <p className={hintClass}>{formatNumber(summary?.total_reviews || 0)} avaliações</p>
                              </div>
                            </div>
                            <ReviewDistribution summary={summary} />
                          </div>
                        </div>

                        <div className={cn(surfaceClass, 'p-4')}>
                          <p className="text-[15px] font-medium text-[var(--color-text-primary)]">Critérios avaliados</p>
                          {criteriaEntries.length ? (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {criteriaEntries.map(([criterion, value]) => (
                                <span
                                  key={criterion}
                                  className="inline-flex items-center gap-2 rounded-full bg-[var(--color-background-secondary)] px-3 py-1.5 text-[11px] text-[var(--color-text-secondary)]"
                                >
                                  <span>{criterion}</span>
                                  <span className="font-medium text-[var(--color-text-primary)]">
                                    {Number(value).toFixed(1)}
                                  </span>
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className={cn(labelClass, 'mt-3')}>Os critérios detalhados ainda não foram consolidados.</p>
                          )}
                        </div>
                      </div>

                      {reviewsData?.reviews?.length ? (
                        <div className="space-y-4">
                          {reviewsData.reviews.map((review) => (
                            <ReviewCard key={review.id} review={review} />
                          ))}
                        </div>
                      ) : (
                        <div className={cn(surfaceClass, 'p-6')}>
                          <p className="text-[15px] font-medium text-[var(--color-text-primary)]">
                            Seja o primeiro a avaliar este produto
                          </p>
                          <p className={cn(labelClass, 'mt-2')}>
                            Ainda não existem avaliações públicas vinculadas a este item.
                          </p>
                          <div className="mt-4 flex flex-wrap gap-3">
                            {companyPath ? (
                              <Link
                                href={companyPath}
                                onClick={trackCompanyProfile}
                                className="inline-flex items-center gap-2 rounded-[var(--border-radius-md)] border-[0.5px] border-[var(--color-border-secondary)] px-4 py-[11px] text-[13px] font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-background-secondary)]"
                              >
                                Ver perfil da empresa
                              </Link>
                            ) : brandPortfolioPath ? (
                              <Link
                                href={brandPortfolioPath}
                                className="inline-flex items-center gap-2 rounded-[var(--border-radius-md)] border-[0.5px] border-[var(--color-border-secondary)] px-4 py-[11px] text-[13px] font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-background-secondary)]"
                              >
                                Ver catálogo da marca
                              </Link>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => setIsReviewModalOpen(true)}
                              className="inline-flex items-center gap-2 rounded-[var(--border-radius-md)] bg-blue-600 px-4 py-[11px] text-[13px] font-medium text-white transition-colors hover:bg-blue-700"
                            >
                              Avaliar este produto
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : null}

                {activeTab === 'projects' ? (
                  <div className="space-y-6">
                    {projects.length > 0 && (
                      <div className="space-y-4">
                        <p className="text-[15px] font-medium text-[var(--color-text-primary)]">
                          {labels.projectsWithProduct}
                        </p>
                        {projects.map((project) => (
                          <ProjectCard key={project.id} project={project} />
                        ))}
                      </div>
                    )}

                    {company ? (
                      <div className={cn(surfaceClass, 'p-6')}>
                        <ProjectsGallery companyId={company.id} companyName={company.name} />
                      </div>
                    ) : !projects.length ? (
                      <div className={cn(surfaceClass, 'p-6')}>
                        <p className="text-[15px] font-medium text-[var(--color-text-primary)]">
                          Nenhum projeto registrado ainda
                        </p>
                        <p className={cn(labelClass, 'mt-2')}>
                          Assim que integradores registrarem campanhas ou projetos com este produto, eles aparecerão aqui.
                        </p>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {activeTab === 'specifications' ? (
                  product.specs?.length ? (
                    <div className="space-y-3">
                      <h3 className="text-[15px] font-medium text-[var(--color-text-primary)]">
                        {labels.specifications}
                      </h3>
                      <dl
                        className="grid grid-cols-2 gap-2 lg:grid-cols-3"
                        onMouseEnter={onSpecsEnter}
                        onMouseLeave={onSpecsLeave}
                      >
                        {product.specs.map((specification) => (
                          <div
                            key={specification.key}
                            className="min-w-0 rounded-[var(--border-radius-md)] bg-[var(--color-background-secondary)] p-2.5"
                          >
                            <dt className={hintClass}>{specification.label}</dt>
                            <dd className="mt-1 break-words text-[16px] font-semibold tabular-nums text-[var(--color-text-primary)]">
                              {formatProductSpecificationValue(specification.value, locale, specification.type)}
                              {(specification.value_unit || specification.unit) ? ` ${specification.value_unit || specification.unit}` : ''}
                            </dd>
                          </div>
                        ))}
                      </dl>
                      <p className={hintClass}>{labels.specificationsNoSource}</p>
                    </div>
                  ) : (
                    <p className={labelClass}>{labels.noSpecifications}</p>
                  )
                ) : null}
              </div>
            </section>

            {relatedProducts.length ? (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-[15px] font-medium text-[var(--color-text-primary)]">{labels.related}</p>
                  <Link
                    href="/products"
                    className="inline-flex items-center gap-2 text-[13px] text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
                  >
                    Ver todos
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>

                <p className="text-xs text-slate-500">{t("Produtos da mesma categoria, marca ou empresa. A compatibilidade não foi confirmada.")}</p>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3">
                  {relatedProducts.map((item, index) => {
                    const itemPath = buildProductPath(item.id, item.name);
                    const itemPrice = normalizePrice(item.price);
                    const itemPriceAvailable = itemPrice > 0 && item.price_mode !== 'hidden' && item.price_mode !== 'on_request';

                    return (
                      <div
                        key={item.id}
                        className={cn(surfaceClass, 'overflow-hidden transition-colors hover:border-[var(--color-border-secondary)] flex flex-col')}
                      >
                        <Link 
                          href={itemPath}
                          onClick={() => trackRelatedProduct(item.id, index)}
                          className="relative block bg-[var(--color-background-secondary)]"
                        >
                          <ProductThumbnail product={item} className="h-28 w-full sm:h-36" />
                        </Link>
                        <div className="flex min-w-0 flex-1 flex-col gap-2 p-2 sm:p-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <ProductBrandIdentity brand={item.brand} />
                            {technicalProximity(product, item) !== null && <p className="text-[11px] text-slate-500">{t('Atributos declarados em comum')}</p>}
                            <Link href={itemPath} onClick={() => trackRelatedProduct(item.id, index)} className="block group">
                              <p className="line-clamp-2 text-sm font-semibold leading-5 text-[var(--color-text-primary)] group-hover:text-blue-600 transition-colors">
                                {item.name}
                              </p>
                            </Link>
                            <Link 
                              href={item.categories?.[0] ? buildCategoryPath(item.categories[0].seo_url || (item.categories[0] as any).slug || '', item.categories[0].id) : categoryPath}
                              className={cn(labelClass, "hover:text-blue-600 transition-colors inline-block")}
                            >
                              {item.categories?.[0]?.name || item.category?.name || categoryName}
                            </Link>
                          </div>
                          <p className="text-[15px] font-medium text-[#f5a623]">
                            {itemPriceAvailable ? formatCurrency(itemPrice) : labels.askPrice}
                          </p>
                          <ProductComparisonToggle product={item} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ) : <section className="rounded-xl border bg-white p-3"><p className="text-sm font-semibold">{labels.related}</p><p className="mt-1 text-xs text-slate-500">{t("Nenhum outro produto retornado nesta consulta.")}</p><Link className="mt-2 inline-flex min-h-[44px] items-center text-sm text-blue-700" href={"/products" + (categoryId ? "?category_id=" + categoryId : "")}>{t("Explorar produtos")}</Link></section>}
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <SidebarCard title="Preço e disponibilidade">
              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="text-[28px] font-medium leading-none text-[#f5a623]">
                    {priceAvailable ? formatCurrency(priceValue) : labels.askPrice}
                  </p>
                  <p className={labelClass}>
                    {isActive ? 'Produto ativo para orçamento e comparação.' : 'Produto indisponível no momento.'}
                  </p>
                </div>

                {distinctIntegrators > 0 ? (
                  <div className="rounded-[var(--border-radius-md)] bg-[var(--color-background-secondary)] p-3">
                    <p className="text-[13px] leading-[1.6] text-[var(--color-text-secondary)]">
                      {formatNumber(distinctIntegrators)} integradores já usaram este produto em projetos registrados.
                    </p>
                  </div>
                ) : null}

                {canRequestQuote && (
                  <>
                    <QuoteCTA context="card" source="product-detail" onRequest={handleQuoteRequest} />
                    <p className={hintClass}>O contato é iniciado no fluxo de lead do marketplace.</p>
                  </>
                )}
              </div>
            </SidebarCard>

            <SidebarCard title={resolvedCompany && companyPath ? t('Empresa associada ao produto') : t('Marca e catálogo')}>
              {resolvedCompany && companyPath ? (
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <AvatarBadge name={resolvedCompany.name} logoUrl={resolvedCompany.logo_url} />
                    <div className="min-w-0 space-y-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <p className="text-[14px] font-medium leading-[1.5] text-[var(--color-text-primary)]">
                          {resolvedCompany.name}
                        </p>
                        {resolvedCompany.verified ? (
                          <VerificationBadge verified={resolvedCompany.verified} size="sm" />
                        ) : null}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {resolvedCompany.badges?.map((badge, idx) => (
                          <span
                            key={badge.id || idx}
                            className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 border border-blue-200/60"
                          >
                            {badge.image_url ? (
                              <img src={badge.image_url} alt={badge.name} className="h-3.5 w-3.5 object-contain" />
                            ) : null}
                            {badge.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-[var(--border-radius-md)] bg-[var(--color-background-secondary)] p-3">
                      <p className={hintClass}>Avaliação</p>
                      <p className="mt-2 text-[15px] font-medium text-[var(--color-text-primary)]">
                        {resolvedCompany.rating_avg ? Number(resolvedCompany.rating_avg).toFixed(1) : '-'}
                      </p>
                    </div>
                    <div className="rounded-[var(--border-radius-md)] bg-[var(--color-background-secondary)] p-3">
                      <p className={hintClass}>{labels.projects}</p>
                      <p className="mt-2 text-[15px] font-medium text-[var(--color-text-primary)]">
                        {formatNumber(projects.length)}
                      </p>
                    </div>
                  </div>

                  {resolvedCompany.description ? (
                    <p className={labelClass}>
                      {resolvedCompany.description.length > 180
                        ? `${resolvedCompany.description.slice(0, 177)}...`
                        : resolvedCompany.description}
                    </p>
                  ) : null}

                  <Link
                    href={companyPath}
                    onClick={trackCompanyProfile}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-[var(--border-radius-md)] border-[0.5px] border-[var(--color-border-secondary)] px-4 py-[11px] text-[13px] font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-background-secondary)]"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Ver perfil da empresa
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  <ProductBrandIdentity
                    brand={product.brand}
                    showFallback
                    fallbackLabel={t('Marca não informada')}
                  />
                  <p className={labelClass}>
                    {verifiedManufacturerName
                      ? `${labels.manufacturer}: ${verifiedManufacturerName}.`
                      : 'Empresa institucional ainda não vinculada publicamente a este produto.'}
                  </p>
                  {brandPortfolioPath ? (
                    <Link
                      href={brandPortfolioPath}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-[var(--border-radius-md)] border-[0.5px] border-[var(--color-border-secondary)] px-4 py-[11px] text-[13px] font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-background-secondary)]"
                    >
                      <ExternalLink className="h-4 w-4" />
                      {`Ver catálogo da marca ${product.brand?.name || ''}`.trim()}
                    </Link>
                  ) : null}
                </div>
              )}
            </SidebarCard>

            <div id="product-suppliers" className="scroll-mt-24">
            {authorizedSuppliers.length > 0 ? (
              <SidebarCard title={labels.suppliers}>
                <ul className="space-y-3">
                  {authorizedSuppliers.map((relationship) => (
                    <li
                      key={relationship.company_id}
                      className="rounded-[var(--border-radius-md)] bg-[var(--color-background-secondary)] p-3"
                    >
                      <Link
                        href={buildCompanyPath(
                          relationship.company_slug,
                          relationship.company_name,
                          relationship.company_id
                        )}
                        className="text-[13px] font-medium text-[var(--color-text-primary)] hover:underline"
                      >
                        <span className="flex items-center gap-2"><AvatarBadge name={relationship.company_name} logoUrl={relationship.company_logo_url} />{relationship.company_name}</span>
                      </Link>
                      <p className={hintClass}>
                        {relationship.relationship_type === 'distributor'
                          ? labels.distributor
                          : relationship.relationship_type === 'reseller'
                            ? labels.reseller
                            : labels.authorizedPartner}
                      </p>
                      {relationship.offers.length > 0 ? (
                        <ul className="mt-2 space-y-1" aria-label={`${labels.offerPrice}: ${relationship.company_name}`}>
                          {relationship.offers.map((offer) => (
                            <li
                              key={offer.id}
                              className="flex items-center justify-between gap-2 text-[12px]"
                            >
                              <span className={labelClass}>{labels.offerPrice}</span>
                              <span className="font-medium text-[var(--color-text-primary)]">
                                {typeof offer.price === 'number' && Number.isFinite(offer.price)
                                  ? formatCurrency(offer.price)
                                  : labels.askPrice}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className={cn(hintClass, 'mt-2')}>{labels.noActiveOffers}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </SidebarCard>
            ) : <SidebarCard title={labels.suppliers}><p className={hintClass}>{t('Fornecedores autorizados ainda não informados.')}</p></SidebarCard>}

            </div>
            <SidebarCard title={labels.reviews}>
              <div className="space-y-4">
                <div className="flex items-end gap-3">
                  <span className="text-[28px] font-medium leading-none text-[#f5a623]">
                    {(summary?.average_rating || 0).toFixed(1)}
                  </span>
                  <div className="space-y-1">
                    <Stars rating={summary?.average_rating || 0} />
                    <p className={hintClass}>{formatNumber(summary?.total_reviews || 0)} avaliações</p>
                  </div>
                </div>

                <ReviewDistribution summary={summary} />

                {criteriaEntries.length ? (
                  <div className="flex flex-wrap gap-2">
                    {criteriaEntries.slice(0, 4).map(([criterion, value]) => (
                      <span
                        key={criterion}
                        className="inline-flex items-center gap-2 rounded-full bg-[var(--color-background-secondary)] px-3 py-1.5 text-[11px] text-[var(--color-text-secondary)]"
                      >
                        <span>{criterion}</span>
                        <span className="font-medium text-[var(--color-text-primary)]">
                          {Number(value).toFixed(1)}
                        </span>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </SidebarCard>
          </aside>
        </div>
      </div>

      {canRequestQuote && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t-[0.5px] border-[var(--color-border-tertiary)] bg-[var(--color-background-primary)] p-4 lg:hidden">
          <div className="mx-auto flex max-w-[1280px] items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] text-[var(--color-text-secondary)]">{product.name}</p>
              <p className="text-[15px] font-medium text-[#f5a623]">
                {priceAvailable ? formatCurrency(priceValue) : labels.askPrice}
              </p>
            </div>
            <QuoteCTA context="sticky" source="product-detail-sticky" onRequest={handleQuoteRequest} />
          </div>
        </div>
      )}

      <ProductReviewModal
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        product={product}
        categoryId={categoryId}
        companyId={company?.id || product.company?.id || product.company_id}
      />
    </div>
  );
}
