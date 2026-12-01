type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Destino canônico da rota legada /dashboard/reviewer/proposals, preservando deep links
 * (proposal, view, section, compare...). Spec 034, G-NAV-02.
 */
export function legacyProposalsDestination(searchParams: SearchParams = {}): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (Array.isArray(value)) value.forEach((item) => query.append(key, item));
    else if (value !== undefined) query.set(key, value);
  }
  const search = query.toString();
  return `/review-dashboard/proposals${search ? `?${search}` : ''}`;
}
