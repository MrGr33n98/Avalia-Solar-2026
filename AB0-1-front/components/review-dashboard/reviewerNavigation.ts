import { BUYER_PROPOSALS_ENABLED, REVIEWS_ONLY_MVP } from '@/lib/mvp-reviews';
import {
  Home,
  User,
  Star,
  Heart,
  Settings as SettingsIcon,
  HelpCircle,
  Bell,
  Gift,
  Trophy,
  Zap,
  FileText,
  MessageSquare,
  type LucideIcon,
} from 'lucide-react';

export interface ReviewerNavItem {
  id: string;
  label: string;
  shortLabel?: string;
  href: string;
  icon: LucideIcon;
  matchPath: string | string[];
  section: 'main' | 'system';
  mobilePriority: number; // 1-5 = bottom nav, 6+ = drawer "Mais"
  analyticsKey: string;
  badge?: 'dot' | number;
}

const fullReviewerNavItems: ReviewerNavItem[] = [
  {
    id: 'dashboard',
    label: 'Meu painel',
    shortLabel: 'Painel',
    href: '/review-dashboard',
    icon: Home,
    matchPath: '/review-dashboard',
    section: 'main',
    mobilePriority: 1,
    analyticsKey: 'reviewer_nav_dashboard',
  },
  {
    id: 'profile',
    label: 'Meu perfil',
    href: '/review-dashboard/profile',
    icon: User,
    matchPath: '/review-dashboard/profile',
    section: 'main',
    mobilePriority: 3,
    analyticsKey: 'reviewer_nav_profile',
  },
  {
    id: 'reviews',
    label: 'Avaliações',
    shortLabel: 'Avaliações',
    href: '/review-dashboard/reviews',
    icon: Star,
    matchPath: '/review-dashboard/reviews',
    section: 'main',
    mobilePriority: 2,
    analyticsKey: 'reviewer_nav_reviews',
  },
  {
    id: 'favorites',
    label: 'Favoritos',
    href: '/review-dashboard/favorites',
    icon: Heart,
    matchPath: '/review-dashboard/favorites',
    section: 'main',
    mobilePriority: 6,
    analyticsKey: 'reviewer_nav_favorites',
  },
  {
    id: 'proposals',
    label: 'Minhas propostas',
    shortLabel: 'Propostas',
    href: '/review-dashboard/proposals',
    icon: FileText,
    matchPath: '/review-dashboard/proposals',
    section: 'main',
    mobilePriority: 3,
    analyticsKey: 'reviewer_nav_proposals',
  },
  {
    id: 'chat',
    label: 'Chat',
    shortLabel: 'Chat',
    href: '/chat',
    icon: MessageSquare,
    matchPath: ['/chat', '/review-dashboard/proposals?view=conversation'],
    section: 'main',
    mobilePriority: 4,
    analyticsKey: 'reviewer_nav_chat',
  },

  {
    id: 'solutions',
    label: 'Soluções que uso',
    href: '/review-dashboard/solutions',
    icon: Zap,
    matchPath: '/review-dashboard/solutions',
    section: 'main',
    mobilePriority: 7,
    analyticsKey: 'reviewer_nav_solutions',
  },
  {
    id: 'achievements',
    label: 'Conquistas',
    shortLabel: 'Conquistas',
    href: '/review-dashboard/achievements',
    icon: Trophy,
    matchPath: '/review-dashboard/achievements',
    section: 'main',
    // Keep the G2-style sidebar entry visible, without adding a fifth bottom-nav shortcut.
    mobilePriority: 6,
    analyticsKey: 'reviewer_nav_achievements',
  },
  {
    id: 'rewards',
    label: 'Recompensas',
    href: '/review-dashboard/rewards',
    icon: Gift,
    matchPath: '/review-dashboard/rewards',
    section: 'main',
    mobilePriority: 8,
    analyticsKey: 'reviewer_nav_rewards',
  },
  {
    id: 'notifications',
    label: 'Notificações',
    href: '/review-dashboard/notifications',
    icon: Bell,
    matchPath: '/review-dashboard/notifications',
    section: 'main',
    mobilePriority: 9,
    analyticsKey: 'reviewer_nav_notifications',
    badge: 'dot',
  },
  {
    id: 'settings',
    label: 'Configurações',
    href: '/review-dashboard/settings',
    icon: SettingsIcon,
    matchPath: '/review-dashboard/settings',
    section: 'system',
    mobilePriority: 10,
    analyticsKey: 'reviewer_nav_settings',
  },
  {
    id: 'help',
    label: 'Ajuda e suporte',
    href: '/review-dashboard/help',
    icon: HelpCircle,
    matchPath: '/review-dashboard/help',
    section: 'system',
    mobilePriority: 11,
    analyticsKey: 'reviewer_nav_help',
  },
];

/**
 * Reviews-only mode gates Creator/social/commercial flows, NOT the reviewer identity.
 * Routes included here already have owner-scoped API contracts.
 * Single source for desktop sidebar, mobile bar/drawer and reviewer avatar menu.
 */
// Achievements remains part of the core reviewer identity, even in reviews-only mode.
// Chat (conversas com empresas) fica na barra inferior do PWA mesmo sem a capability
// comercial: /chat atende o avaliador (role `review`) sem depender de Propostas.
const REVIEWER_MVP_ORDER = ['dashboard', 'reviews', 'favorites', 'chat', 'solutions', 'achievements', 'profile'];
// Capability comercial (Spec 034): Propostas e Chat entram sem reativar Creator/Social.
const BUYER_COMMERCE_MVP_ORDER = [
  'dashboard',
  'proposals',
  'chat',
  'reviews',
  'favorites',
  'solutions',
  'achievements',
  'profile',
];
const mvpOrder = BUYER_PROPOSALS_ENABLED ? BUYER_COMMERCE_MVP_ORDER : REVIEWER_MVP_ORDER;
const REVIEWER_MVP_IDS = new Set(mvpOrder);

export const reviewerNavItems: ReviewerNavItem[] = (REVIEWS_ONLY_MVP
  ? fullReviewerNavItems
      .filter(item => REVIEWER_MVP_IDS.has(item.id))
      .sort((a, b) => mvpOrder.indexOf(a.id) - mvpOrder.indexOf(b.id))
  : fullReviewerNavItems
).map(item => item.id === 'dashboard'
  ? { ...item, label: 'Visão geral', shortLabel: 'Início' }
  : item.id === 'reviews'
    ? { ...item, label: 'Minhas avaliações', shortLabel: 'Avaliações' }
    : item.id === 'solutions'
      ? { ...item, label: 'Produtos que uso' }
      : item.id === 'profile'
        ? {
            ...item,
            label: 'Detalhes do perfil',
            shortLabel: 'Perfil',
            // Com Propostas + Chat na barra inferior, Perfil vai para "Mais".
            mobilePriority: REVIEWS_ONLY_MVP && BUYER_PROPOSALS_ENABLED ? 6 : item.mobilePriority,
          }
        : item);

/** Items para o bottom nav mobile (mobilePriority 1-5 + "Mais") */
export const mobileBottomNavItems = reviewerNavItems.filter((item) => item.mobilePriority <= 5);

/** Items para o drawer "Mais" no mobile */
export const mobileDrawerItems = reviewerNavItems.filter((item) => item.mobilePriority > 5);

type SearchParamsLike = { get(name: string): string | null } | null | undefined;

const PROPOSALS_PATH = '/review-dashboard/proposals';

/**
 * Resolve o item ativo considerando pathname E query (Spec 034, G-NAV-03/04).
 * `pathname` nunca contém query; por isso a conversa da proposta é tratada aqui.
 */
export function resolveActiveNavId(
  pathname: string,
  searchParams?: SearchParamsLike,
  items: ReviewerNavItem[] = reviewerNavItems
): string | null {
  const ids = new Set(items.map((item) => item.id));
  const inProposals = pathname === PROPOSALS_PATH || pathname.startsWith(`${PROPOSALS_PATH}/`);
  if (inProposals) {
    // Sem a capability comercial, nenhuma aba representa Propostas (nem a conversa dela).
    if (!ids.has('proposals')) return null;
    if (searchParams?.get('view') === 'conversation' && ids.has('chat')) return 'chat';
    return 'proposals';
  }
  if (pathname === '/chat' || pathname.startsWith('/chat/')) return ids.has('chat') ? 'chat' : null;
  if (pathname === '/review-dashboard' || pathname === '/review-dashboard/') {
    return ids.has('dashboard') ? 'dashboard' : null;
  }

  let best: { id: string; length: number } | null = null;
  for (const item of items) {
    if (item.id === 'dashboard') continue;
    const paths = Array.isArray(item.matchPath) ? item.matchPath : [item.matchPath];
    for (const raw of paths) {
      const path = raw.split('?')[0];
      const matches = pathname === path || pathname.startsWith(`${path}/`);
      if (matches && (!best || path.length > best.length)) best = { id: item.id, length: path.length };
    }
  }
  return best?.id ?? null;
}

/** Verifica se um item está ativo; informe `searchParams` quando houver estado na query. */
export function isNavItemActive(
  pathname: string,
  item: ReviewerNavItem,
  searchParams?: SearchParamsLike
): boolean {
  return resolveActiveNavId(pathname, searchParams, fullReviewerNavItems) === item.id;
}

/** Destino do item considerando o contexto atual (Chat volta à conversa da proposta aberta). */
export function resolveNavHref(item: ReviewerNavItem, searchParams?: SearchParamsLike): string {
  const proposal = searchParams?.get('proposal');
  if (item.id === 'chat' && proposal && /^\d+$/.test(proposal)) {
    return `${PROPOSALS_PATH}?proposal=${proposal}&view=conversation`;
  }
  return item.href;
}

/** Mapa de redirects para rotas legadas */
export const legacyRedirects: Record<string, string> = {
  '/dashboard/reviewer': '/review-dashboard',
  '/dashboard/reviewer/reviews': '/review-dashboard/reviews',
  '/dashboard/reviewer/achievements': '/review-dashboard/achievements',
  '/dashboard/reviewer/profile': '/review-dashboard/profile',
  '/dashboard/reviewer/notifications': '/review-dashboard/notifications',
  '/review-dashboard/companies': '/companies',
  '/review-dashboard/green-score': '/review-dashboard',
  '/review-dashboard/journey': '/review-dashboard',
  '/dashboard/reviewer/proposals': '/review-dashboard/proposals',
};
