'use client';

import Link from 'next/link';
import Image from 'next/image';
import { CalendarDays, Pencil } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getFullImageUrl } from '@/utils/image';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return parts.length === 1
    ? parts[0].slice(0, 2).toUpperCase()
    : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function memberSince(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(date);
}

/**
 * Compact identity header for reviewer dashboard only.
 * No synthetic verification badge, reputation score or company affiliation.
 * Data comes from the existing authenticated user/reviewer profile context.
 */
export function ReviewerIdentityCard() {
  const { user, reviewerProfile } = useAuth();
  if (!user || (user.role !== 'review' && user.role !== 'admin')) return null;

  const name = user.name?.trim() || 'Nome não informado';
  const avatarUrl = user.avatar_url ? getFullImageUrl(user.avatar_url) : null;
  const profession = reviewerProfile?.profession?.trim();
  const company = reviewerProfile?.company_name?.trim();
  const membershipDate = memberSince(user.created_at);

  return (
    <section
      aria-label="Identidade do avaliador"
      className="mx-3 mb-3 flex items-center gap-3 rounded-xl border border-border/70 bg-card p-3"
      data-testid="reviewer-identity-card"
    >
      <Link
        href="/review-dashboard/profile"
        aria-label="Editar meus dados de perfil"
        className="group relative block h-10 w-10 shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-sm font-semibold text-primary">
          {avatarUrl ? (
            <Image
              src={avatarUrl}
              alt=""
              width={40}
              height={40}
              unoptimized
              className="h-10 w-10 object-cover"
            />
          ) : (
            initials(name)
          )}
        </span>
        <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-border bg-card text-muted-foreground group-hover:text-primary">
          <Pencil className="h-2.5 w-2.5" aria-hidden="true" />
        </span>
      </Link>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-foreground" title={name}>
          {name}
        </p>
        {profession && <p className="truncate text-xs text-muted-foreground">{profession}</p>}
        {company && <p className="truncate text-xs text-muted-foreground">{company}</p>}
        {membershipDate && (
          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
            <CalendarDays className="h-3 w-3 shrink-0" aria-hidden="true" />
            Membro desde {membershipDate}
          </p>
        )}
      </div>
    </section>
  );
}
