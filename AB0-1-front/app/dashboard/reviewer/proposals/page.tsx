import { redirect } from 'next/navigation';
import { legacyProposalsDestination } from '@/lib/reviewer-legacy-routes';

/**
 * Rota legada: renderizava o workspace dentro do ReviewerShell antigo, com outra navegação.
 * Redireciona para o workspace canônico (Spec 034, G-NAV-02).
 */
export default function LegacyReviewerProposalsPage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  redirect(legacyProposalsDestination(searchParams));
}
