"use client";

import { DASHBOARD_TAB_FEATURE_KEYS, ALWAYS_VISIBLE_TABS } from '../lib/dashboard-access';

import { useDashboardCopy } from '@/components/i18n/useDashboardCopy';
import { ReactNode, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useCompanyContext } from "@/context/CompanyContext";
import { useCompanyDashboardData } from "../hooks/useCompanyDashboardData";
import { getFlatNavigationByContext } from "@/config/navigation";
import {
  getFeatureAccessEntry,
  isFeatureHiddenEntry,
  isFeatureLockedEntry,
} from "@/lib/feature-access";
import { resolveDashboardTab } from "../lib/dashboard-tabs";

// System Admin Layout Components
import DashboardSidebar from "./DashboardSidebar";
import DashboardHeader from "./DashboardHeader";

// Company Layout Components
import EnterpriseSidebar from "./EnterpriseSidebar";
import DashboardToolbar from "./DashboardToolbar";
import MobileBottomNavigation from "./MobileBottomNavigation";

interface RoleBasedDashboardLayoutProps {
  children: ReactNode;
  className?: string;
  activeTab?: string;
}



/**
 * Envelopa páginas do dashboard que estão "soltas" (como /dashboard/notifications),
 * injetando a sidebar e o header corretos de acordo com a Role do usuário.
 */
export default function RoleBasedDashboardLayout({ 
  children, 
  className,
  activeTab = 'notifications'
}: RoleBasedDashboardLayoutProps) {
  const { t } = useDashboardCopy();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { activeCompany } = useCompanyContext();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const companyId = activeCompany?.id ? String(activeCompany.id) : '';
  const { stats, featureAccess } = useCompanyDashboardData(companyId);

  const tabAccessEntries = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(DASHBOARD_TAB_FEATURE_KEYS).map(([tabId, featureKey]) => [
          tabId,
          getFeatureAccessEntry(featureAccess, featureKey),
        ])
      ),
    [featureAccess]
  );

  const visibleTabIds = useMemo(
    () =>
      getFlatNavigationByContext('operational')
        .map((item) => item.id)
        .filter(
          (tabId) =>
            ALWAYS_VISIBLE_TABS.has(tabId) || !isFeatureHiddenEntry(tabAccessEntries[tabId])
        ),
    [tabAccessEntries]
  );

  const lockedTabIds = useMemo(
    () =>
      new Set(
        Object.entries(tabAccessEntries)
          .filter(([, entry]) => isFeatureLockedEntry(entry))
          .map(([tabId]) => tabId)
      ),
    [tabAccessEntries]
  );

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          <p className="text-sm font-medium text-slate-500">{t("Carregando painel...")}</p>
        </div>
      </div>
    );
  }

  const isAdmin = (user?.role as string) === 'admin' || (user?.role as string) === 'super_admin';

  const handleTabChange = (rawTab: string) => {
    const resolved = resolveDashboardTab(rawTab);
    if (resolved.kind === 'route') {
      router.push(resolved.href);
    } else {
      router.push(`/dashboard?tab=${resolved.tab}`);
    }
  };

  return (
    <div className={cn("flex min-h-dvh", isAdmin ? "bg-[hsl(var(--clay-bg))]" : "dashboard-theme-shell bg-[hsl(var(--dashboard-surface))] text-[hsl(var(--dashboard-ink))]")}>
      {/* SIDEBAR DINÂMICA */}
      {isAdmin ? (
        <DashboardSidebar />
      ) : (
        <EnterpriseSidebar 
          activeTab={activeTab} 
          onTabChange={handleTabChange} 
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          pendingCount={stats?.pendingApprovals || 0}
          pendingReviewsCount={stats?.pendingReviewsCount || 0}
          visibleTabIds={visibleTabIds}
          lockedTabIds={lockedTabIds}
          onLockedTabClick={() => router.push('/dashboard?tab=product-pricing')}
        />
      )}
      
      {/* CONTEÚDO PRINCIPAL */}
      <div className={cn(
        "flex-1 flex flex-col min-w-0 transition-[padding] duration-200",
        !isAdmin && "md:pl-[var(--enterprise-sidebar-width,112px)]"
      )}>
        {isAdmin ? (
          <DashboardHeader />
        ) : (
          <div className="min-w-0 px-3 md:px-4 dashboard:px-6">
            <DashboardToolbar 
              company={activeCompany}
              onTabChange={handleTabChange}
              navigationOpen={isSidebarOpen}
              visibleTabIds={visibleTabIds}
              lockedTabIds={lockedTabIds}
              onLockedTabClick={() => router.push("/dashboard?tab=product-pricing")}
              onToggleNavigation={() => setIsSidebarOpen((prev) => !prev)}
            />
          </div>
        )}
        
        <main className={cn(
          "flex-1 min-w-0 overflow-auto",
          isAdmin ? "p-4 lg:p-8" : "p-3 md:p-4 dashboard:p-6 pb-[calc(var(--mobile-nav-height)+var(--safe-area-inset-bottom)+16px)] md:pb-4",
          className
        )}>
          {children}
        </main>
      </div>
      {!isAdmin && <MobileBottomNavigation activeTab={activeTab} onTabChange={handleTabChange} onOpenNavigation={() => setIsSidebarOpen(true)} pendingReviewsCount={stats?.pendingReviewsCount || 0} visibleTabIds={visibleTabIds} lockedTabIds={lockedTabIds} onLockedTabClick={() => router.push("/dashboard?tab=product-pricing")} />}
    </div>
  );
}

