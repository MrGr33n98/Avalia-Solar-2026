'use client';

import type { ReactNode } from 'react';
import {
  buildCompanyOutboundRedirectUrl,
  openTrackedOutboundUrl,
  type OutboundSourceContext,
} from '@/lib/seo/outbound-links';

interface OutboundWebsiteButtonProps {
  companyId: string | number;
  sourceContext?: OutboundSourceContext;
  className?: string;
  title?: string;
  ariaLabel?: string;
  onTrackClick?: () => void | Promise<void>;
  children: ReactNode;
}

/**
 * Dispara o redirecionamento rastreado de outbound (/api/v1/outbound/redirect)
 * via clique client-side em <button>, preservando 100% da atribuição as_click_id
 * sem expor <a href="/api/..."> bloqueados no robots.txt ao Googlebot.
 */
export default function OutboundWebsiteButton({
  companyId,
  sourceContext = 'profile',
  className,
  title,
  ariaLabel,
  onTrackClick,
  children,
}: OutboundWebsiteButtonProps) {
  const handleClick = () => {
    const redirectUrl = buildCompanyOutboundRedirectUrl(companyId, sourceContext);
    openTrackedOutboundUrl(redirectUrl);

    if (onTrackClick) {
      try {
        void Promise.resolve(onTrackClick()).catch(() => undefined);
      } catch {
        // Tracking não deve impedir a navegação externa
      }
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={className}
      title={title}
      aria-label={ariaLabel}
    >
      {children}
    </button>
  );
}
