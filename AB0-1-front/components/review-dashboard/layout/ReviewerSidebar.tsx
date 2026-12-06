'use client';

import { useDashboardCopy } from '@/components/i18n/useDashboardCopy';
import LanguageSwitcher from '@/components/i18n/LanguageSwitcher';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { cn } from '@/lib/utils';
import { ChevronLeft } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Separator } from '@/components/ui/separator';
import {
  reviewerNavItems,
  resolveActiveNavId,
  resolveNavHref,
  type ReviewerNavItem,
} from '../reviewerNavigation';
import { layout } from '../tokens';
import { ReviewerIdentityCard } from './ReviewerIdentityCard';

const STORAGE_KEY = 'reviewer_sidebar_collapsed';

export function ReviewerSidebar() {
  const { t } = useDashboardCopy();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeId = resolveActiveNavId(pathname, searchParams);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'true') setCollapsed(true);
  }, []);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem(STORAGE_KEY, String(next));
  };

  const mainItems = reviewerNavItems.filter((i) => i.section === 'main');
  const systemItems = reviewerNavItems.filter((i) => i.section === 'system');

  return (
    <TooltipProvider delayDuration={200}>
      <aside
        className={cn(
          'hidden lg:flex flex-col border-r border-border/70 bg-card/95 backdrop-blur-sm transition-[width] duration-200 ease-in-out motion-reduce:transition-none',
          'sticky top-[var(--app-navbar-height)] h-[calc(100dvh-var(--app-navbar-height))] shrink-0 z-20'
        )}
        style={{ width: collapsed ? layout.sidebarCollapsed : layout.sidebarExpanded }}
        aria-label={t('Navegação do painel')}
      >
        {/* Header */}
        {!collapsed && (
          <div className="flex items-center justify-between gap-2 px-5 pt-5 pb-2">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t('MEU PAINEL')}
            </span>
            {process.env.NEXT_PUBLIC_I18N_DASHBOARD_PREVIEW === 'true' && (
              <LanguageSwitcher compact />
            )}
          </div>
        )}
        {collapsed && (
          <div className="flex flex-col items-center gap-2 pt-4">
            {process.env.NEXT_PUBLIC_I18N_DASHBOARD_PREVIEW === 'true' && (
              <LanguageSwitcher compact />
            )}
          </div>
        )}
        {!collapsed && <ReviewerIdentityCard />}

        {/* Main nav */}
        <nav className="flex-1 overflow-y-auto px-3 py-1">
          <ul className="space-y-0.5">
            {mainItems.map((item) => (
              <SidebarItem
                key={item.id}
                item={item}
                active={activeId === item.id}
                href={resolveNavHref(item, searchParams)}
                collapsed={collapsed}
              />
            ))}
          </ul>

          {/* Hide the divider when account links live only in the avatar menu. */}
          {systemItems.length > 0 && <Separator className="my-3 bg-border/60" />}

          {/* System nav */}
          <ul className="space-y-0.5">
            {systemItems.map((item) => (
              <SidebarItem
                key={item.id}
                item={item}
                active={activeId === item.id}
                href={resolveNavHref(item, searchParams)}
                collapsed={collapsed}
              />
            ))}
          </ul>
        </nav>

        {/* Collapse toggle */}
        <div className="border-t border-border/60 p-3">
          <button
            onClick={toggleCollapsed}
            className={cn(
              'flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground',
              'transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
            )}
            aria-label={collapsed ? t('Expandir menu') : t('Recolher menu')}
          >
            <ChevronLeft
              className={cn(
                'h-5 w-5 shrink-0 transition-transform duration-200',
                collapsed && 'rotate-180'
              )}
            />
            {!collapsed && <span>{t('Recolher menu')}</span>}
          </button>
        </div>
      </aside>
    </TooltipProvider>
  );
}

function SidebarItem({
  item,
  active,
  collapsed,
  href,
}: {
  item: ReviewerNavItem;
  active: boolean;
  collapsed: boolean;
  href: string;
}) {
  const { t } = useDashboardCopy();
  const Icon = item.icon;

  const content = (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group relative flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        active
          ? 'bg-primary/10 font-semibold text-primary'
          : 'text-foreground/80 hover:bg-muted hover:text-foreground',
        collapsed && 'justify-center px-0'
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          'h-[18px] w-[18px] shrink-0',
          active ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'
        )}
      />

      {!collapsed && <span className="truncate">{t(item.label)}</span>}

      {/* Notification dot */}
      {item.badge === 'dot' && !collapsed && (
        <span className="ml-auto h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
      )}
      {item.badge === 'dot' && collapsed && (
        <span
          className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-primary"
          aria-hidden="true"
        />
      )}
    </Link>
  );

  if (collapsed) {
    return (
      <li>
        <Tooltip>
          <TooltipTrigger asChild>{content}</TooltipTrigger>
          <TooltipContent side="right" sideOffset={8}>
            {t(item.label)}
          </TooltipContent>
        </Tooltip>
      </li>
    );
  }

  return <li>{content}</li>;
}
