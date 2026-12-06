'use client';

import { useReviewerDashboardCopy } from '@/components/i18n/useReviewerDashboardCopy';

interface ReviewerPageHeaderProps {
  title: React.ReactNode;
  description?: string;
  /** Linha curta acima do título (padrão "page-pretitle" do Tabler). */
  eyebrow?: string;
  breadcrumbs?: Array<{ label: string; href?: string }>;
  action?: React.ReactNode;
}

export function ReviewerPageHeader({
  title,
  description,
  eyebrow,
  breadcrumbs,
  action,
}: ReviewerPageHeaderProps) {
  const { t } = useReviewerDashboardCopy();
  const displayTitle = typeof title === 'string' ? t(title) : title;
  const displayDescription = description ? t(description) : undefined;

  return (
    <div className="mb-2 sm:mb-5">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav
          aria-label={t('Trilha de navegação')}
          className="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground"
        >
          {breadcrumbs.map((crumb, index) => (
            <span key={index} className="flex items-center gap-1.5">
              {index > 0 && (
                <span aria-hidden="true" className="text-border">
                  ›
                </span>
              )}
              {crumb.href ? (
                <a href={crumb.href} className="transition-colors hover:text-primary">
                  {t(crumb.label)}
                </a>
              ) : (
                <span className="text-foreground">{t(crumb.label)}</span>
              )}
            </span>
          ))}
        </nav>
      )}

      <div className="flex flex-wrap items-end justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t(eyebrow)}
            </p>
          )}
          <h1 className="mt-0.5 text-xl font-semibold leading-tight tracking-tight text-foreground sm:text-2xl">
            {displayTitle}
          </h1>
          {displayDescription && (
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{displayDescription}</p>
          )}
        </div>

        {action && <div className="flex min-w-0 max-w-full flex-wrap gap-2">{action}</div>}
      </div>
    </div>
  );
}
