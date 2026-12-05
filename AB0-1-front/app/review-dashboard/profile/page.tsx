'use client';

import React, { Suspense, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useDashboardCopy } from '@/components/i18n/useDashboardCopy';
import {
  UserProfileContent,
  UserProfileLoading,
} from '@/components/user-profile/UserProfilePageContent';

/**
 * Canonical reviewer profile.
 * The parent /review-dashboard layout owns the sidebar and mobile navigation.
 * UserProfileShell handles only content; Suspense isolates useSearchParams.
 */
export default function ReviewerProfilePage() {
  const { logout } = useAuth();
  const router = useRouter();
  const { t } = useDashboardCopy();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      router.push('/login');
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="space-y-4">
      <Suspense fallback={<UserProfileLoading />}>
        <UserProfileContent />
      </Suspense>
      <button
        type="button"
        onClick={() => void handleLogout()}
        disabled={loggingOut}
        data-testid="reviewer-profile-logout"
        className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-danger/25 bg-card px-4 text-sm font-medium text-danger hover:bg-danger/10 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
      >
        <LogOut className="h-5 w-5" aria-hidden="true" />
        {t('Sair')}
      </button>
    </div>
  );
}
