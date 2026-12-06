'use client';

import * as React from 'react';
import { LockKeyhole, Search } from 'lucide-react';
import { useDashboardCopy } from '@/components/i18n/useDashboardCopy';

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import { getFlatNavigationByContext } from '@/config/navigation';

interface CommandMenuProps {
  onSelectTab: (tabId: string) => void;
  visibleTabIds?: readonly string[];
  lockedTabIds?: ReadonlySet<string>;
  onLockedTabClick?: (tabId: string) => void;
  responsive?: boolean;
  compact?: boolean;
  mobile?: boolean;
}

export function CommandMenu({
  onSelectTab,
  visibleTabIds,
  lockedTabIds,
  onLockedTabClick,
  responsive = false,
  compact = false,
  mobile = false,
}: CommandMenuProps) {
  const { t } = useDashboardCopy();
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((open) => !open);
      }
    };

    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  React.useEffect(() => {
    const handleOpen = () => setOpen(true);
    window.addEventListener('open-command-menu', handleOpen);
    return () => window.removeEventListener('open-command-menu', handleOpen);
  }, []);

  const runCommand = React.useCallback((command: () => void) => {
    setOpen(false);
    command();
  }, []);

  const menuItems = React.useMemo(() => {
    return getFlatNavigationByContext('operational')
      .filter((item) => !visibleTabIds || visibleTabIds.includes(item.id))
      .map((item) => ({
        id: item.id,
        label: item.label,
        icon: item.icon,
        group: item.parentLabel || item.group || 'Geral',
      }));
  }, [visibleTabIds]);

  const groups = Array.from(new Set(menuItems.map((item) => item.group)));

  return (
    <>
      <button
        type="button"
        aria-label={t('Buscar no dashboard')}
        onClick={() => setOpen(true)}
        className={
          responsive ? 'inline-flex min-h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[hsl(var(--dashboard-border))] text-[hsl(var(--dashboard-ink))] focus-visible:ring-2 focus-visible:ring-ring dashboard:w-52 dashboard:justify-start dashboard:gap-2 dashboard:px-3' : compact
            ? 'grid h-10 w-10 place-items-center rounded-lg border border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-panel))] text-[hsl(var(--dashboard-ink))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--dashboard-ring))]'
            : mobile
              ? 'relative inline-flex h-10 min-w-0 w-full items-center justify-start rounded-xl border border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-panel))] px-3 text-sm font-medium text-[hsl(var(--dashboard-muted))] shadow-sm transition-colors hover:bg-[hsl(var(--dashboard-surface))] hover:text-[hsl(var(--dashboard-ink))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--dashboard-ring))]'
              : 'relative inline-flex w-full items-center justify-start rounded-md border border-input bg-background px-4 py-2 text-sm font-medium shadow-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring sm:w-64 lg:w-80'
        }
      >
        <Search
          className={
            responsive ? 'h-[18px] w-[18px] shrink-0' : compact
              ? 'h-[18px] w-[18px]'
              : 'mr-2 h-[18px] w-[18px] shrink-0 text-[hsl(var(--dashboard-muted))]'
          }
          aria-hidden="true"
        />
        {responsive ? <span className="hidden truncate text-xs dashboard:inline">{t('Buscar no dashboard')}</span> : compact ? (
          <span className="sr-only">Buscar no dashboard</span>
        ) : (
          <span className="min-w-0 truncate">Buscar no dashboard...</span>
        )}
        {!responsive && !compact && !mobile && (
          <kbd className="pointer-events-none absolute right-1.5 top-2 hidden h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium opacity-100 sm:flex">
            <span className="text-xs">⌘</span>K
          </kbd>
        )}
      </button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder={t('Digite um comando ou pesquise...')} />
        <CommandList>
          <CommandEmpty>{t('Nenhum resultado encontrado.')}</CommandEmpty>
          {groups.map((group) => (
            <React.Fragment key={group}>
              <CommandGroup heading={t(group)}>
                {menuItems
                  .filter((item) => item.group === group)
                  .map((item) => {
                    const Icon = item.icon;
                    return (
                      <CommandItem
                        key={item.id}
                        value={`${item.id} ${item.label} ${t(item.label)}`}
                        disabled={lockedTabIds?.has(item.id) && !onLockedTabClick}
                        onSelect={() => runCommand(() => lockedTabIds?.has(item.id) ? onLockedTabClick?.(item.id) : onSelectTab(item.id))}
                      >
                        <Icon className="mr-2 h-[18px] w-[18px]" />
                        <span>{t(item.label)}</span>
                        {lockedTabIds?.has(item.id) && <LockKeyhole className="ml-auto h-4 w-4" aria-hidden="true" />}
                      </CommandItem>
                    );
                  })}
              </CommandGroup>
              <CommandSeparator />
            </React.Fragment>
          ))}
        </CommandList>
      </CommandDialog>
    </>
  );
}
