export type OutboundSourceContext = 'profile' | 'directory' | 'search' | 'other';

export const SPONSORED_LINK_REL = 'sponsored nofollow noopener noreferrer';

export function buildCompanyOutboundRedirectUrl(
  companyId: string | number,
  sourceContext: OutboundSourceContext = 'profile'
): string {
  const encodedId = encodeURIComponent(String(companyId));
  const encodedContext = encodeURIComponent(sourceContext);
  return `/api/v1/outbound/redirect?company_id=${encodedId}&source_context=${encodedContext}`;
}

export function openTrackedOutboundUrl(url: string): void {
  if (typeof window === 'undefined' || !url) return;
  window.open(url, '_blank', 'noopener,noreferrer');
}
