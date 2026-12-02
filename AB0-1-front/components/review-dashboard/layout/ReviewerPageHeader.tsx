'use client';

import { useReviewerDashboardCopy } from '@/components/i18n/useReviewerDashboardCopy';

interface ReviewerPageHeaderProps {
  title: React.ReactNode;
  description?: string;
  breadcrumbs?: Array<{ label: string; href?: string }>;
  action?: React.ReactNode;
}

export function ReviewerPageHeader({
  title,
  description,
  breadcrumbs,
  action,
}: ReviewerPageHeaderProps) {
  const { t } = useReviewerDashboardCopy();
  const displayTitle = typeof title === 'string' ? t(title) : title;
  const displayDescription = description ? t(description) : undefined;

  return (
    <div className="mb-6">
      {/* Breadcrumbs */}
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav className="mb-1 flex items-center gap-1.5 text-sm text-slate-500">
          {breadcrumbs.map((crumb, index) => (
            <span key={index} className="flex items-center gap-1.5">
              {index > 0 && <span className="text-slate-300">›</span>}
              {crumb.href ? (
                <a
                  href={crumb.href}
                  className="hover:text-blue-600 transition-colors"
                >
                  {t(crumb.label)}
                </a>
              ) : (
                <span className="text-slate-700">{t(crumb.label)}</span>
              )}
            </span>
          ))}
        </nav>
      )}

      {/* Title row */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-black leading-9 tracking-[-0.03em] text-slate-950">
            {displayTitle}
          </h1>
          {displayDescription && (
            <p className="mt-1 text-sm text-slate-500">{displayDescription}</p>
          )}
        </div>

        {action && <div className="shrink-0">{action}</div>}
      </div>
    </div>
  );
}
