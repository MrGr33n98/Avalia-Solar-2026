'use client';

import React, { Suspense } from 'react';
import { ReviewerSidebar } from './ReviewerSidebar';
import { ReviewerMobileNav } from './ReviewerMobileNav';

/**
 * Shell do painel do avaliador: sidebar no desktop, barra inferior no mobile/PWA.
 * O onboarding vive na própria visão geral (próxima melhor ação + perfil completo).
 */
export function ReviewerDashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="review-dashboard-enterprise flex min-h-[calc(100dvh-var(--app-navbar-height))] w-full flex-col overflow-x-clip bg-background text-foreground lg:flex-row">
      {/* Sidebar desktop (useSearchParams exige Suspense no App Router) */}
      <Suspense fallback={null}>
        <ReviewerSidebar />
      </Suspense>

      <div className="flex min-w-0 w-full flex-1 flex-col overflow-x-clip bg-background">
        <main
          id="main-content"
          className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col overflow-x-clip px-3 pb-[calc(var(--reviewer-mobile-nav-height)+24px)] pt-3 min-[390px]:px-4 sm:px-5 sm:pt-5 lg:px-6 lg:pb-10 xl:px-8"
        >
          {children}
        </main>
      </div>

      {/* Bottom nav mobile */}
      <Suspense fallback={null}>
        <ReviewerMobileNav />
      </Suspense>
    </div>
  );
}
