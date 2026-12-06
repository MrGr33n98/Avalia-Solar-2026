'use client';

import { useDashboardCopy } from '@/components/i18n/useDashboardCopy';
import LanguageSwitcher from '@/components/i18n/LanguageSwitcher';
import { HelpCircle, PanelLeft, QrCode, Settings } from 'lucide-react';
import { AnimatedCompareIcon } from '@/components/icons/AnimatedCompareIcon';
import { CommandMenu } from './CommandMenu';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/contexts/AuthContext';
import { CompanySwitcher } from '@/components/company/CompanySwitcher';
import { CompanyPlanBadge } from './CompanyPlanBadge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface DashboardToolbarProps {
  company: { name?: string; plan_tier?: string | null } | null;
  onTabChange: (tabId: string) => void;
  onToggleNavigation?: () => void;
  navigationOpen?: boolean;
  themeToggle?: React.ReactNode;
  onHelpClick?: () => void;
  visibleTabIds?: readonly string[];
  lockedTabIds?: ReadonlySet<string>;
  onLockedTabClick?: (tabId: string) => void;
}

export default function DashboardToolbar({
  company,
  onTabChange,
  onToggleNavigation,
  navigationOpen = false,
  themeToggle,
  onHelpClick,
  visibleTabIds,
  lockedTabIds,
  onLockedTabClick,
}: DashboardToolbarProps) {
  const { t } = useDashboardCopy();
  const { user } = useAuth();
  const canCollect = !visibleTabIds || visibleTabIds.includes('review-forms');
  const collect = () => lockedTabIds?.has('review-forms') ? onLockedTabClick?.('review-forms') : onTabChange('review-forms');
  const userInitials =
    user?.name
      ?.split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'U';

  return (
    <header className="sticky top-0 z-30 mb-2 border-b border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-panel)/0.96)] pt-[var(--safe-area-inset-top)] backdrop-blur md:static md:mb-3 md:pt-0">
      <div className="flex min-h-[52px] min-w-0 items-center justify-between gap-2 px-3 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onToggleNavigation}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-[hsl(var(--dashboard-ink))] transition-colors hover:bg-[hsl(var(--dashboard-surface))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--dashboard-ring))] dashboard:hidden"
            aria-label={navigationOpen ? t('Fechar menu de navegação') : t('Abrir menu de navegação')}
            aria-expanded={navigationOpen}
          >
            <PanelLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="flex items-center gap-2 md:hidden">
            <BrandLogo className="h-6 w-auto max-w-[104px] min-[390px]:max-w-[132px]" />
            {company?.plan_tier ? <span className="hidden min-[430px]:inline-flex"><CompanyPlanBadge planTier={company.plan_tier} compact /></span> : null}
          </div>
          
          <CompanySwitcher className="hidden sm:flex" />


        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <CommandMenu onSelectTab={onTabChange} visibleTabIds={visibleTabIds} lockedTabIds={lockedTabIds} onLockedTabClick={onLockedTabClick} responsive />
          {process.env.NEXT_PUBLIC_I18N_DASHBOARD_PREVIEW === 'true' && <LanguageSwitcher />}
          {themeToggle && (
            <div className="hidden md:flex items-center mr-2">
              {themeToggle}
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              if (onHelpClick) {
                onHelpClick();
              } else {
                window.open('https://wa.me/5548991823908?text=Ol%C3%A1%2C%20preciso%20de%20ajuda%20com%20o%20Dashboard%20Avalia%20Solar', '_blank', 'noopener,noreferrer');
              }
            }}
            aria-label={t('Central de Ajuda e Suporte Avalia Solar')}
            title={t('Abrir Central de Ajuda e Suporte')}
            className="hidden h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-medium text-[hsl(var(--dashboard-muted))] hover:bg-[hsl(var(--dashboard-surface))] hover:text-[hsl(var(--dashboard-ink))] transition-colors md:inline-flex"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" /> {t('Ajuda')}
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="grid h-11 w-11 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--dashboard-ring))]"
                aria-label={t('Abrir perfil da conta')}
              >
                <Avatar className="h-9 w-9 ring-1 ring-[hsl(var(--dashboard-border))] ring-offset-0">
                  <AvatarImage src={user?.avatar_url || undefined} alt="" />
                  <AvatarFallback className="bg-[hsl(var(--dashboard-accent))] text-xs font-bold text-[hsl(var(--dashboard-accent-foreground))]">
                    {userInitials}
                  </AvatarFallback>
                </Avatar>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-64 bg-[hsl(var(--dashboard-panel))] text-[hsl(var(--dashboard-ink))]"
            >
              <DropdownMenuLabel className="normal-case tracking-normal">
                <span className="block truncate text-sm font-semibold">
                  {user?.name || t('Minha conta')}
                </span>
                {user?.email && (
                  <span className="block truncate text-xs font-normal text-[hsl(var(--dashboard-muted))]">
                    {user.email}
                  </span>
                )}
              </DropdownMenuLabel>
              {user && (
                <div className="grid gap-2 px-2 pb-2 text-xs text-[hsl(var(--dashboard-muted))]">
                  <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
                    <span>{t('Perfil')}</span>
                    <span className="truncate text-right font-medium text-[hsl(var(--dashboard-ink))]">
                      {user.role === 'admin' ? t('Administrador') : user.role === 'company' ? t('Empresa') : t('Avaliador')}
                    </span>
                    <span>ID</span>
                    <span className="truncate text-right font-medium text-[hsl(var(--dashboard-ink))]">{user.id}</span>
                    {company?.name && <><span>{t('Empresa')}</span><span className="truncate text-right font-medium text-[hsl(var(--dashboard-ink))]">{company.name}</span></>}
                    {user.phone && <><span>{t('Telefone')}</span><span className="truncate text-right font-medium text-[hsl(var(--dashboard-ink))]">{user.phone}</span></>}
                    {(user.city || user.state) && <><span>{t('Local')}</span><span className="truncate text-right font-medium text-[hsl(var(--dashboard-ink))]">{[user.city, user.state].filter(Boolean).join(' / ')}</span></>}
                    <span>{t('Status')}</span>
                    <span className="truncate text-right font-medium text-[hsl(var(--dashboard-ink))]">{user.approved_by_admin ? t('Aprovado') : t('Pendente')}</span>
                  </div>
                </div>
              )}
              <DropdownMenuSeparator />
              {canCollect && <DropdownMenuItem onSelect={collect}><QrCode className="mr-2 h-4 w-4" aria-hidden="true" />{t('Coletar QR')}</DropdownMenuItem>}
              {themeToggle && (
                <div className="flex min-h-11 items-center justify-between rounded-xl px-3 py-1.5 text-sm font-medium">
                  <span>{t('Aparência')}</span>
                  {themeToggle}
                </div>
              )}
              <DropdownMenuItem onSelect={() => onTabChange('settings')}>
                <Settings className="mr-2 h-4 w-4" aria-hidden="true" />
                {t('Configurações')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => window.location.href = '/select-company?mode=add'}>
                <AnimatedCompareIcon className="mr-2" size={16} aria-hidden="true" />
                {t('Adicionar empresa')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

    </header>
  );
}
