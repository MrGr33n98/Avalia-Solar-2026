'use client';

import AuthModal from '@/app/(auth)/components/AuthModal';
import { Suspense } from 'react';
import { usePageTracking } from '@/hooks/usePageTracking';
import { useAuthCopy } from '@/components/i18n/useAuthCopy';

function LoginPageContent() {
  const { t } = useAuthCopy();
  // GTM Page Tracking
  usePageTracking({
    type: 'auth',
    title: t('Login - Avalia Solar'),
  });

  return <AuthModal initialTab="login" />;
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageContent />
    </Suspense>
  );
}
