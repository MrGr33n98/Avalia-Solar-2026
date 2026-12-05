'use client';

import React, { Suspense } from 'react';
import {
  UserProfileContent,
  UserProfileLoading,
} from '@/components/user-profile/UserProfilePageContent';

/** Perfil canônico; o shell do painel mantém a navegação e o logout. */
export default function ReviewerProfilePage() {
  return (
    <Suspense fallback={<UserProfileLoading />}>
      <UserProfileContent />
    </Suspense>
  );
}
