'use client';

import { useDashboardCopy } from '@/components/i18n/useDashboardCopy';
import { BriefcaseBusiness, Home, Menu, MessageCircle } from 'lucide-react';
import { useVirtualKeyboard } from '@/hooks/useVirtualKeyboard';
import { cn } from '@/lib/utils';
import { MOBILE_NAV_HEIGHT } from '@/components/navigation/mobileNavTokens';

interface MobileBottomNavigationProps {
  activeTab: string;
  onTabChange: (tabId: string) => void;
  onOpenNavigation: () => void;
  pendingReviewsCount?: number;
  visibleTabIds?: readonly string[];
  lockedTabIds?: ReadonlySet<string>;
  onLockedTabClick?: (tabId: string) => void;
}

const items = [
  { id: 'overview', label: 'Início', icon: Home, tabs: ['overview'] },
  { id: 'leads', label: 'Leads', icon: BriefcaseBusiness, tabs: ['leads'] },
  { id: 'live-inbox', label: 'Mensagens', icon: MessageCircle, tabs: ['live-inbox'] },
] as const;

export default function MobileBottomNavigation({
  activeTab,
  onTabChange,
  onOpenNavigation,
  pendingReviewsCount = 0,
  visibleTabIds,
  lockedTabIds,
  onLockedTabClick,
}: MobileBottomNavigationProps) {
  const { t } = useDashboardCopy();
  const { isKeyboardOpen } = useVirtualKeyboard();
  const visibleItems = items.filter(item => !visibleTabIds || visibleTabIds.includes(item.id));
  const currentIndex = visibleItems.findIndex(item => (item.tabs as readonly string[]).includes(activeTab));
  const activeIndex = currentIndex < 0 ? visibleItems.length : currentIndex;
  const itemCount = visibleItems.length + 1;

  return (
    <nav
      aria-label={t('Navegação do painel')}
      data-testid="enterprise-glass-nav"
      aria-hidden={isKeyboardOpen || undefined}
      style={{ height: `${MOBILE_NAV_HEIGHT}px` }}
      className={cn(
        'glass-surface fixed inset-x-3 bottom-[calc(12px+var(--safe-area-inset-bottom,0px))] z-50 mx-auto box-border max-w-md rounded-full p-1.5 md:hidden',
        'border border-[hsl(var(--dashboard-border)/0.85)] bg-[hsl(var(--dashboard-panel)/0.82)] backdrop-blur-[18px] backdrop-saturate-[1.8]',
        'shadow-[inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-1px_0_rgba(15,23,42,0.06),0_10px_30px_rgba(15,23,42,0.16)]',
        'transition-[transform,opacity] duration-200 motion-reduce:transition-none',
        isKeyboardOpen && 'translate-y-full opacity-0 pointer-events-none'
      )}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-5 top-px h-5 rounded-full bg-[hsl(var(--dashboard-ink)/0.035)]" />
      <div className="relative grid h-full" style={{ gridTemplateColumns: `repeat(${itemCount}, minmax(0, 1fr))` }}>
        <span aria-hidden="true" data-testid="enterprise-nav-lens"
          className="pointer-events-none absolute inset-y-0 rounded-full border border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-accent)/0.14)] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_8px_rgba(15,23,42,0.08)] transition-[left] duration-300 ease-out motion-reduce:transition-none"
          style={{ width: `${100 / itemCount}%`, left: `${activeIndex * 100 / itemCount}%` }}
        />
        {visibleItems.map((item, index) => {
          const isActive = index === currentIndex;
          const Icon = item.icon;
          const locked = lockedTabIds?.has(item.id) ?? false;
          return (
            <button
              key={item.id}
              type="button"
              tabIndex={isKeyboardOpen ? -1 : undefined}
              disabled={locked && !onLockedTabClick}
              onClick={() => locked ? onLockedTabClick?.(item.id) : onTabChange(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'relative z-10 flex min-w-0 min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-full px-0.5 text-[11px] leading-tight transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
                isActive ? 'font-semibold text-[hsl(var(--dashboard-nav-active-ink))]' : 'font-medium text-[hsl(var(--dashboard-ink))]'
              )}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="max-w-full text-center leading-tight">{t(item.label)}</span>
            </button>
          );
        })}
        <button
          type="button"
          tabIndex={isKeyboardOpen ? -1 : undefined}
          onClick={onOpenNavigation}
          aria-label={t('Abrir todas as áreas')}
          aria-describedby={pendingReviewsCount > 0 && (!visibleTabIds || visibleTabIds.includes('reviews')) ? 'enterprise-nav-pending-reviews' : undefined}
          className={cn('relative z-10 flex min-w-0 min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-full px-0.5 text-[11px] font-medium focus-visible:ring-2 focus-visible:ring-ring', currentIndex < 0 ? 'text-[hsl(var(--dashboard-nav-active-ink))] font-semibold' : 'text-[hsl(var(--dashboard-ink))]')}
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
          <span className="max-w-full text-center">{t('Mais')}</span>
          {pendingReviewsCount > 0 && (!visibleTabIds || visibleTabIds.includes('reviews')) && (
            <span id="enterprise-nav-pending-reviews" className="sr-only">{pendingReviewsCount} {t('Avaliações')}</span>
          )}
          {pendingReviewsCount > 0 && (!visibleTabIds || visibleTabIds.includes('reviews')) && (
            <span aria-hidden="true" className="absolute right-2 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-600 px-1 text-[10px] font-bold text-white">{pendingReviewsCount > 9 ? '9+' : pendingReviewsCount}</span>
          )}
        </button>
      </div>
    </nav>
  );
}
