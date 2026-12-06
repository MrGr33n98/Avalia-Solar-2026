'use client';

import { Company } from '@/lib/api';
import { CompanyVerifiedBadge } from '@/components/company/CompanyVerifiedBadge';

interface CompanyVerificationBadgeProps {
  company: Company;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export default function CompanyVerificationBadge({
  company,
  className,
  size = 'md',
}: CompanyVerificationBadgeProps) {
  // Commercial entitlement alone is not evidence of company verification.
  const isVerified = company?.verified === true ||
    company?.trust?.verification_status === 'verified';

  if (!isVerified) {
    return null;
  }

  return <CompanyVerifiedBadge className={className} size={size} />;
}
